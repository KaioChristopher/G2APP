-- =====================================================================
-- G2APP — atualização 3 (já inclui as atualizações 1 e 2)
-- Cole no Supabase > SQL Editor > New query > Run.
-- Pode rodar mais de uma vez. Nenhum dado existente é apagado.
-- Novidades: modo sozinho/casal, contas a pagar, cartões, economias (caixinhas),
-- orçamento por categoria.
-- =====================================================================

-- ---------- A) Campos das atualizações anteriores ----------
alter table public.transactions
  add column if not exists payment_method text
  check (payment_method in ('card', 'pix', 'cash'));

alter table public.transactions
  add column if not exists updated_by uuid references auth.users (id) on delete set null;

create or replace function public.transactions_guard()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    new.couple_id := old.couple_id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- B) Modo do espaço (sozinho ou casal) e privacidade das economias ----------
alter table public.couples
  add column if not exists mode text not null default 'couple'
  check (mode in ('solo', 'couple'));

alter table public.profiles
  add column if not exists share_savings boolean not null default false;

grant update (display_name, share_savings) on public.profiles to authenticated;

-- ---------- C) Orçamento mensal por categoria ----------
alter table public.categories
  add column if not exists monthly_budget numeric(12, 2)
  check (monthly_budget is null or monthly_budget > 0);

-- ---------- D) Cartões ----------
create table if not exists public.cards (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null references public.couples (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 40),
  credit_limit numeric(12, 2) check (credit_limit is null or credit_limit >= 0),
  closing_day  smallint check (closing_day between 1 and 31),
  due_day      smallint check (due_day between 1 and 31),
  color        text not null default '#4F6D8F' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_by   uuid references auth.users (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);
create index if not exists cards_couple_idx on public.cards (couple_id);

alter table public.transactions
  add column if not exists card_id uuid references public.cards (id) on delete set null;
create index if not exists transactions_card_idx on public.transactions (card_id);

-- ---------- E) Contas a pagar ----------
create table if not exists public.bills (
  id                  uuid primary key default gen_random_uuid(),
  couple_id           uuid not null references public.couples (id) on delete cascade,
  description         text not null check (char_length(btrim(description)) between 1 and 120),
  amount              numeric(12, 2) not null check (amount > 0 and amount < 1000000000),
  due_date            date not null,
  category_id         uuid references public.categories (id) on delete set null,
  recurrence          text not null default 'none' check (recurrence in ('none', 'monthly')),
  notes               text check (notes is null or char_length(notes) <= 1000),
  paid_at             date,
  paid_transaction_id uuid references public.transactions (id) on delete set null,
  created_by          uuid references auth.users (id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists bills_couple_due_idx on public.bills (couple_id, due_date);

create or replace function public.bills_guard()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    new.couple_id := old.couple_id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists bills_guard on public.bills;
create trigger bills_guard
  before insert or update on public.bills
  for each row execute function public.bills_guard();

-- ---------- F) Economias (caixinhas) ----------
create table if not exists public.savings_boxes (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references public.couples (id) on delete cascade,
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  target     numeric(12, 2) check (target is null or target > 0),
  color      text not null default '#3F7D64' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);
create index if not exists savings_boxes_couple_idx on public.savings_boxes (couple_id, owner_id);

create table if not exists public.savings_moves (
  id         uuid primary key default gen_random_uuid(),
  box_id     uuid not null references public.savings_boxes (id) on delete cascade,
  couple_id  uuid not null references public.couples (id) on delete cascade,
  owner_id   uuid not null references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('deposit', 'withdraw', 'yield')),
  amount     numeric(12, 2) not null check (amount > 0 and amount < 1000000000),
  date       date not null default current_date,
  note       text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists savings_moves_box_idx on public.savings_moves (box_id, date desc);

-- Preenche casal e dono a partir da caixinha e impede retirar mais do que o saldo.
create or replace function public.savings_moves_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.savings_boxes;
  bal numeric;
begin
  select * into b from public.savings_boxes where id = new.box_id for update;
  if not found then
    raise exception 'Caixinha não encontrada.';
  end if;
  new.couple_id := b.couple_id;
  new.owner_id := b.owner_id;
  if new.kind = 'withdraw' then
    select coalesce(sum(case kind when 'withdraw' then -amount else amount end), 0)
      into bal from public.savings_moves where box_id = new.box_id;
    if new.amount > bal then
      raise exception 'Saldo insuficiente na caixinha.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists savings_moves_guard on public.savings_moves;
create trigger savings_moves_guard
  before insert on public.savings_moves
  for each row execute function public.savings_moves_guard();

-- O parceiro só enxerga minhas economias se eu liguei o compartilhamento.
create or replace function public.partner_shares_savings(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_owner
      and p.share_savings
      and p.couple_id is not null
      and p.couple_id = public.current_couple_id()
  )
$$;

-- ---------- G) Permissões ----------
revoke all on public.cards, public.bills, public.savings_boxes, public.savings_moves from anon, authenticated;
grant select, insert, update, delete on public.cards, public.bills, public.savings_boxes to authenticated;
grant select, insert, delete on public.savings_moves to authenticated;

revoke all on function public.partner_shares_savings(uuid) from public, anon;
grant execute on function public.partner_shares_savings(uuid) to authenticated;
revoke all on function public.savings_moves_guard() from public, anon, authenticated;
revoke all on function public.bills_guard() from public, anon, authenticated;

-- ---------- H) RLS ----------
alter table public.cards         enable row level security;
alter table public.bills         enable row level security;
alter table public.savings_boxes enable row level security;
alter table public.savings_moves enable row level security;

-- cartões: do espaço
drop policy if exists cards_select on public.cards;
create policy cards_select on public.cards for select to authenticated
  using (couple_id = public.current_couple_id());
drop policy if exists cards_insert on public.cards;
create policy cards_insert on public.cards for insert to authenticated
  with check (couple_id = public.current_couple_id());
drop policy if exists cards_update on public.cards;
create policy cards_update on public.cards for update to authenticated
  using (couple_id = public.current_couple_id())
  with check (couple_id = public.current_couple_id());
drop policy if exists cards_delete on public.cards;
create policy cards_delete on public.cards for delete to authenticated
  using (couple_id = public.current_couple_id());

-- contas a pagar: do espaço
drop policy if exists bills_select on public.bills;
create policy bills_select on public.bills for select to authenticated
  using (couple_id = public.current_couple_id());
drop policy if exists bills_insert on public.bills;
create policy bills_insert on public.bills for insert to authenticated
  with check (
    couple_id = public.current_couple_id()
    and (
      bills.category_id is null
      or exists (select 1 from public.categories c where c.id = bills.category_id and c.couple_id = bills.couple_id)
    )
  );
drop policy if exists bills_update on public.bills;
create policy bills_update on public.bills for update to authenticated
  using (couple_id = public.current_couple_id())
  with check (
    couple_id = public.current_couple_id()
    and (
      bills.category_id is null
      or exists (select 1 from public.categories c where c.id = bills.category_id and c.couple_id = bills.couple_id)
    )
  );
drop policy if exists bills_delete on public.bills;
create policy bills_delete on public.bills for delete to authenticated
  using (couple_id = public.current_couple_id());

-- economias: eu vejo as minhas; o parceiro só vê se eu compartilhar; só o dono altera
drop policy if exists savings_boxes_select on public.savings_boxes;
create policy savings_boxes_select on public.savings_boxes for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (couple_id = public.current_couple_id() and public.partner_shares_savings(owner_id))
  );
drop policy if exists savings_boxes_insert on public.savings_boxes;
create policy savings_boxes_insert on public.savings_boxes for insert to authenticated
  with check (owner_id = (select auth.uid()) and couple_id = public.current_couple_id());
drop policy if exists savings_boxes_update on public.savings_boxes;
create policy savings_boxes_update on public.savings_boxes for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and couple_id = public.current_couple_id());
drop policy if exists savings_boxes_delete on public.savings_boxes;
create policy savings_boxes_delete on public.savings_boxes for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists savings_moves_select on public.savings_moves;
create policy savings_moves_select on public.savings_moves for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (couple_id = public.current_couple_id() and public.partner_shares_savings(owner_id))
  );
drop policy if exists savings_moves_insert on public.savings_moves;
create policy savings_moves_insert on public.savings_moves for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists savings_moves_delete on public.savings_moves;
create policy savings_moves_delete on public.savings_moves for delete to authenticated
  using (owner_id = (select auth.uid()));

-- lançamentos: agora também validam o cartão
drop policy if exists transactions_insert on public.transactions;
create policy transactions_insert on public.transactions
  for insert to authenticated
  with check (
    couple_id = public.current_couple_id()
    and created_by = (select auth.uid())
    and (
      transactions.category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = transactions.category_id
          and c.couple_id = transactions.couple_id
          and c.kind = transactions.type
      )
    )
    and (
      transactions.card_id is null
      or exists (
        select 1 from public.cards k
        where k.id = transactions.card_id and k.couple_id = transactions.couple_id
      )
    )
  );

drop policy if exists transactions_update on public.transactions;
create policy transactions_update on public.transactions
  for update to authenticated
  using (couple_id = public.current_couple_id())
  with check (
    couple_id = public.current_couple_id()
    and (
      transactions.category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = transactions.category_id
          and c.couple_id = transactions.couple_id
          and c.kind = transactions.type
      )
    )
    and (
      transactions.card_id is null
      or exists (
        select 1 from public.cards k
        where k.id = transactions.card_id and k.couple_id = transactions.couple_id
      )
    )
  );

-- ---------- I) Funções chamadas pelo app ----------

-- Criar espaço: agora com modo (sozinho ou casal)
drop function if exists public.create_couple(text);
create or replace function public.create_couple(p_name text default null, p_mode text default 'couple')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  nm text;
begin
  if uid is null then
    raise exception 'Faça login para continuar.';
  end if;
  if p_mode not in ('solo', 'couple') then
    raise exception 'Modo inválido.';
  end if;

  insert into public.profiles (id, display_name) values (uid, '') on conflict (id) do nothing;

  if exists (select 1 from public.profiles where id = uid and couple_id is not null) then
    raise exception 'Você já faz parte de um espaço.';
  end if;

  nm := coalesce(nullif(btrim(p_name), ''), case when p_mode = 'solo' then 'Meu espaço' else 'Nosso espaço' end);

  insert into public.couples (name, invite_code, mode)
  values (nm, public.generate_invite_code(), p_mode)
  returning id into cid;

  update public.profiles set couple_id = cid where id = uid;
  perform public.seed_default_categories(cid);
  return cid;
end;
$$;

-- Entrar com código: espaços individuais não aceitam convite
create or replace function public.join_couple(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  cid uuid;
  cmode text;
  members int;
begin
  if uid is null then
    raise exception 'Faça login para continuar.';
  end if;

  insert into public.profiles (id, display_name) values (uid, '') on conflict (id) do nothing;

  if exists (select 1 from public.profiles where id = uid and couple_id is not null) then
    raise exception 'Você já faz parte de um espaço.';
  end if;

  select id, mode into cid, cmode from public.couples where invite_code = code for update;
  if cid is null then
    raise exception 'Código inválido. Confira e tente novamente.';
  end if;
  if cmode = 'solo' then
    raise exception 'Este espaço é individual e não aceita convites.';
  end if;

  select count(*) into members from public.profiles where couple_id = cid;
  if members >= 2 then
    raise exception 'Este espaço já está completo.';
  end if;

  update public.profiles set couple_id = cid where id = uid;
  return cid;
end;
$$;

-- Passar de sozinho para casal (e voltar, se o par ainda não entrou)
create or replace function public.set_space_mode(p_mode text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid := public.current_couple_id();
  members int;
begin
  if cid is null then
    raise exception 'Você ainda não faz parte de um espaço.';
  end if;
  if p_mode not in ('solo', 'couple') then
    raise exception 'Modo inválido.';
  end if;
  if p_mode = 'solo' then
    select count(*) into members from public.profiles where couple_id = cid;
    if members > 1 then
      raise exception 'Seu par já está neste espaço, então não dá para passar para o modo individual.';
    end if;
  end if;
  update public.couples set mode = p_mode where id = cid;
  return p_mode;
end;
$$;

-- Pagar uma conta: lança a despesa, marca como paga e cria a próxima se for mensal.
-- Roda com as permissões de quem chama (o RLS continua valendo).
create or replace function public.pay_bill(
  p_bill uuid,
  p_paid_on date default current_date,
  p_amount numeric default null,
  p_method text default null,
  p_card uuid default null
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  b public.bills;
  tx uuid;
begin
  select * into b from public.bills where id = p_bill for update;
  if not found then
    raise exception 'Conta não encontrada.';
  end if;
  if b.paid_at is not null then
    raise exception 'Esta conta já foi paga.';
  end if;

  insert into public.transactions
    (couple_id, type, description, amount, date, category_id, payment_method, card_id, notes, created_by)
  values
    (b.couple_id, 'expense', b.description, coalesce(p_amount, b.amount), p_paid_on, b.category_id,
     p_method, case when p_method = 'card' then p_card else null end, b.notes, auth.uid())
  returning id into tx;

  update public.bills set paid_at = p_paid_on, paid_transaction_id = tx where id = b.id;

  if b.recurrence = 'monthly' then
    insert into public.bills (couple_id, description, amount, due_date, category_id, recurrence, notes)
    values (b.couple_id, b.description, b.amount, (b.due_date + interval '1 month')::date, b.category_id, 'monthly', b.notes);
  end if;

  return tx;
end;
$$;

revoke all on function public.create_couple(text, text) from public, anon;
revoke all on function public.join_couple(text) from public, anon;
revoke all on function public.set_space_mode(text) from public, anon;
revoke all on function public.pay_bill(uuid, date, numeric, text, uuid) from public, anon;
grant execute on function public.create_couple(text, text) to authenticated;
grant execute on function public.join_couple(text) to authenticated;
grant execute on function public.set_space_mode(text) to authenticated;
grant execute on function public.pay_bill(uuid, date, numeric, text, uuid) to authenticated;

-- ---------- J) Tempo real nas tabelas novas ----------
do $$
declare
  t text;
begin
  foreach t in array array['cards', 'bills', 'savings_boxes', 'savings_moves'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
