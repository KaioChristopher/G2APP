-- G2APP — atualização: forma de pagamento nas despesas
-- Cole no Supabase > SQL Editor > New query > Run. Pode rodar mais de uma vez.
alter table public.transactions
  add column if not exists payment_method text
  check (payment_method in ('card', 'pix', 'cash'));
