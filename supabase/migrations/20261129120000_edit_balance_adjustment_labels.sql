begin;

alter table public.bank_balance_adjustments
  add column if not exists description text,
  add column if not exists category_id uuid references public.categories(id) on delete set null;

create or replace function public.edit_balance_adjustment_labels(
  adjustment_id uuid, new_description text, new_category_id uuid
) returns public.bank_balance_adjustments
language plpgsql security definer set search_path = '' as $$
declare
  adjustment public.bank_balance_adjustments;
begin
  if public.is_master() is not true then
    raise exception 'Somente o Master pode editar um ajuste.' using errcode = '42501';
  end if;
  if new_description is null or length(trim(new_description)) not between 1 and 160 then
    raise exception 'Informe um nome de até 160 caracteres.';
  end if;
  select * into strict adjustment from public.bank_balance_adjustments where id = adjustment_id for update;
  if new_category_id is not null and not exists (
    select 1 from public.categories where id = new_category_id
      and kind::text = case when adjustment.amount > 0 then 'receita' else 'despesa' end
  ) then
    raise exception 'Escolha uma categoria do mesmo tipo do ajuste.';
  end if;
  update public.bank_balance_adjustments set description = trim(new_description), category_id = new_category_id
    where id = adjustment_id returning * into adjustment;
  return adjustment;
end;
$$;
revoke all on function public.edit_balance_adjustment_labels(uuid,text,uuid) from public, anon;
grant execute on function public.edit_balance_adjustment_labels(uuid,text,uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
