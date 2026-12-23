-- FinCore Pessoal: a conferência das compras do cartão passa a ser salva no
-- banco (antes ficava só no navegador e não aparecia no app nem em outro
-- aparelho). Não altera status, baixa nem valores do lançamento.
alter table public.entries add column if not exists card_checked boolean not null default false;
notify pgrst, 'reload schema';
