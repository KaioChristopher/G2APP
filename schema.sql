-- =====================================================================
-- G2APP — banco de dados (Supabase / PostgreSQL)
-- Execute este arquivo inteiro UMA vez em: Supabase > SQL Editor > New query > Run
-- É seguro rodar de novo: usa "if not exists" / "create or replace" sempre que possível.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABELAS
-- ---------------------------------------------------------------------

-- Um "casal" é o ambiente financeiro compartilhado. Todos os dados apontam para ele.
create table if not exists public.couples (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Nosso espaço',
  invite_code text not null unique,
  created_at  timestamptz not null default now()
);

-- Perfil de cada pessoa (1 linha por usuário do Supabase Auth).
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  couple_id    uuid references public.couples (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists profiles_couple_id_idx on public.profiles (couple_id);

create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references public.couples (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  kind       text not null check (kind in ('expense', 'income')),
  color      text not null default '#66716B' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  unique (couple_id, kind, name)
);
create index if not exists categories_couple_id_idx on public.categories (couple_id);

create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples (id) on delete cascade,
  type        text not null check (type in ('expense', 'income')),
  description text not null check (char_length(btrim(description)) between 1 and 120),
  amount      numeric(12, 2) not null check (amount > 0 and amount < 1000000000),
  date        date not null,
  category_id uuid references public.categories (id) on delete set null,
  notes       text check (notes is null or char_length(notes) <= 1000),
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- Quem fez a última alteração (usado nos avisos para o parceiro).
alter table public.transactions
  add column if not exists updated_by uuid references auth.users (id) on delete set null;

-- Forma de pagamento das despesas (cartão, pix/transferência, dinheiro). Opcional.
alter table public.transactions
  add column if not exists payment_method text
  check (payment_method in ('card', 'pix', 'cash'));

create index if not exists transactions_couple_date_idx on public.transactions (couple_id, date desc);
create index if not exists transactions_category_idx on public.transactions (category_id);

-- ---------------------------------------------------------------------
-- 2. FUNÇÕES AUXILIARES E GATILHOS
-- ---------------------------------------------------------------------

-- Retorna o casal da pessoa logada. Usada pelas políticas RLS.
-- SECURITY DEFINER evita recursão infinita de RLS ao consultar "profiles".
create or replace function public.current_couple_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select couple_id from public.profiles where id = auth.uid()
$$;

-- Cria o perfil automaticamente quando alguém se cadastra.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Protege campos que não podem mudar e mantém updated_at.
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

drop trigger if exists transactions_guard on public.transactions;
create trigger transactions_guard
  before insert or update on public.transactions
  for each row execute function public.transactions_guard();

-- Código de convite: 10 caracteres (sem 0/O/1/I para não confundir), gerado com fonte criptográfica.
create or replace function public.generate_invite_code()
returns text
language plpgsql
volatile
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 símbolos
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..10 loop
      code := code || substr(alphabet, (get_byte(uuid_send(gen_random_uuid()), 15) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.couples where invite_code = code);
  end loop;
  return code;
end;
$$;

-- Categorias iniciais de cada casal.
create or replace function public.seed_default_categories(p_couple uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.categories (couple_id, name, kind, color) values
    (p_couple, 'Alimentação',     'expense', '#D08A5B'),
    (p_couple, 'Mercado',         'expense', '#3F7D64'),
    (p_couple, 'Moradia',         'expense', '#17483A'),
    (p_couple, 'Água',            'expense', '#4F6D8F'),
    (p_couple, 'Energia',         'expense', '#C9A64B'),
    (p_couple, 'Internet',        'expense', '#7A8FB5'),
    (p_couple, 'Transporte',      'expense', '#66716B'),
    (p_couple, 'Combustível',     'expense', '#2E3B35'),
    (p_couple, 'Saúde',           'expense', '#B04A3C'),
    (p_couple, 'Farmácia',        'expense', '#B5748F'),
    (p_couple, 'Lazer',           'expense', '#8C6A94'),
    (p_couple, 'Assinaturas',     'expense', '#7FA894'),
    (p_couple, 'Compras',         'expense', '#A06C4A'),
    (p_couple, 'Cartão de crédito','expense','#44546A'),
    (p_couple, 'Outros',          'expense', '#98A29C'),
    (p_couple, 'Salário',         'income',  '#17483A'),
    (p_couple, 'Renda extra',     'income',  '#3F7D64'),
    (p_couple, 'Serviços',        'income',  '#7FA894'),
    (p_couple, 'Outros',          'income',  '#98A29C')
  on conflict do nothing;
$$;

-- ---------------------------------------------------------------------
-- 3. FUNÇÕES CHAMADAS PELO APLICATIVO (RPC)
--    Criar/entrar em um casal passa por aqui, nunca por escrita direta nas tabelas.
-- ---------------------------------------------------------------------

create or replace function public.create_couple(p_name text default 'Nosso espaço')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
begin
  if uid is null then
    raise exception 'Faça login para continuar.';
  end if;

  insert into public.profiles (id, display_name) values (uid, '') on conflict (id) do nothing;

  if exists (select 1 from public.profiles where id = uid and couple_id is not null) then
    raise exception 'Você já faz parte de um casal.';
  end if;

  insert into public.couples (name, invite_code)
  values (coalesce(nullif(btrim(p_name), ''), 'Nosso espaço'), public.generate_invite_code())
  returning id into cid;

  update public.profiles set couple_id = cid where id = uid;
  perform public.seed_default_categories(cid);
  return cid;
end;
$$;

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
  members int;
begin
  if uid is null then
    raise exception 'Faça login para continuar.';
  end if;

  insert into public.profiles (id, display_name) values (uid, '') on conflict (id) do nothing;

  if exists (select 1 from public.profiles where id = uid and couple_id is not null) then
    raise exception 'Você já faz parte de um casal.';
  end if;

  -- "for update" trava a linha: dois convites simultâneos não passam do limite.
  select id into cid from public.couples where invite_code = code for update;
  if cid is null then
    raise exception 'Código inválido. Confira e tente novamente.';
  end if;

  select count(*) into members from public.profiles where couple_id = cid;
  if members >= 2 then
    raise exception 'Este casal já está completo.';
  end if;

  update public.profiles set couple_id = cid where id = uid;
  return cid;
end;
$$;

create or replace function public.regenerate_invite_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid := public.current_couple_id();
  new_code text;
begin
  if cid is null then
    raise exception 'Você ainda não faz parte de um casal.';
  end if;
  new_code := public.generate_invite_code();
  update public.couples set invite_code = new_code where id = cid;
  return new_code;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. PERMISSÕES (GRANT / REVOKE) — "menor privilégio"
-- ---------------------------------------------------------------------

revoke all on public.couples, public.profiles, public.categories, public.transactions from anon, authenticated;

grant select on public.couples to authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;   -- ninguém troca o próprio casal por aqui
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;

revoke all on function public.current_couple_id()       from public, anon, authenticated;
revoke all on function public.generate_invite_code()    from public, anon, authenticated;
revoke all on function public.seed_default_categories(uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user()         from public, anon, authenticated;
revoke all on function public.create_couple(text)       from public, anon;
revoke all on function public.join_couple(text)         from public, anon;
revoke all on function public.regenerate_invite_code()  from public, anon;
grant execute on function public.create_couple(text)    to authenticated;
grant execute on function public.join_couple(text)      to authenticated;
grant execute on function public.regenerate_invite_code() to authenticated;
-- current_couple_id() é usada dentro das políticas RLS, por isso precisa ser executável pelo papel authenticated:
grant execute on function public.current_couple_id() to authenticated;

-- ---------------------------------------------------------------------
-- 5. RLS — Row Level Security
--    Só quem pertence ao casal enxerga e altera os dados dele. Nada é público.
-- ---------------------------------------------------------------------

alter table public.couples      enable row level security;
alter table public.profiles     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;

-- couples: só leitura, e apenas do próprio casal (criação/alteração só via funções acima)
drop policy if exists couples_select on public.couples;
create policy couples_select on public.couples
  for select to authenticated
  using (id = public.current_couple_id());

-- profiles: vê o próprio perfil e o do parceiro; altera só o próprio nome
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (couple_id is not null and couple_id = public.current_couple_id())
  );

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- categories
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories
  for select to authenticated
  using (couple_id = public.current_couple_id());

drop policy if exists categories_insert on public.categories;
create policy categories_insert on public.categories
  for insert to authenticated
  with check (couple_id = public.current_couple_id());

drop policy if exists categories_update on public.categories;
create policy categories_update on public.categories
  for update to authenticated
  using (couple_id = public.current_couple_id())
  with check (couple_id = public.current_couple_id());

drop policy if exists categories_delete on public.categories;
create policy categories_delete on public.categories
  for delete to authenticated
  using (couple_id = public.current_couple_id());

-- transactions
drop policy if exists transactions_select on public.transactions;
create policy transactions_select on public.transactions
  for select to authenticated
  using (couple_id = public.current_couple_id());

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
  );

drop policy if exists transactions_delete on public.transactions;
create policy transactions_delete on public.transactions
  for delete to authenticated
  using (couple_id = public.current_couple_id());

-- ---------------------------------------------------------------------
-- 6. TEMPO REAL (Supabase Realtime)
--    Inclui as tabelas na publicação "supabase_realtime".
--    O Realtime respeita o RLS: cada pessoa só recebe eventos do próprio casal.
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['transactions', 'categories', 'profiles', 'couples'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Ajuste para contas criadas ANTES de rodar este script (garante o perfil)
-- ---------------------------------------------------------------------
insert into public.profiles (id, display_name)
select u.id, coalesce(nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;
