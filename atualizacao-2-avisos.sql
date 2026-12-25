-- G2APP — atualização 2 (já inclui a atualização 1)
-- Cole no Supabase > SQL Editor > New query > Run. Pode rodar mais de uma vez; nenhum dado é apagado.

-- Atualização 1: forma de pagamento nas despesas
alter table public.transactions
  add column if not exists payment_method text
  check (payment_method in ('card', 'pix', 'cash'));

-- Atualização 2: guardar quem fez a última alteração (para avisar o parceiro)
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
