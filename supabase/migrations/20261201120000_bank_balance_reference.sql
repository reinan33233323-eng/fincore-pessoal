-- A reference contributes to the bank balance from its date without being a transaction.
-- Keeping the same row also keeps set_personal_bank_balance's reconciliation atomic.
alter table public.bank_balance_adjustments
  add column if not exists balance_reference boolean not null default false;
notify pgrst, 'reload schema';
