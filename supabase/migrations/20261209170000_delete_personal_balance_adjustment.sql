begin;

create or replace function public.delete_personal_balance_adjustment(adjustment_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_master() is not true then
    raise exception 'Somente o Master pode excluir ajustes de saldo.' using errcode = '42501';
  end if;

  -- Serialize with set_personal_bank_balance, which locks the same bank first.
  perform 1 from public.banks b
    join public.bank_balance_adjustments a on a.bank_id = b.id
    where a.id = adjustment_id for update of b;
  delete from public.bank_balance_adjustments where id = adjustment_id;
end;
$$;
revoke all on function public.delete_personal_balance_adjustment(uuid) from public, anon;
grant execute on function public.delete_personal_balance_adjustment(uuid) to authenticated;
notify pgrst, 'reload schema';

commit;
