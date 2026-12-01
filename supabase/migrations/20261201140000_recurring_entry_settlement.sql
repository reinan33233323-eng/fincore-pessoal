-- Ordinary entry edits are atomic. Write only fields changed in the form,
-- using the current database row as the base and checking for concurrent edits.
create or replace function public.edit_personal_entry_occurrences(selected_id uuid, patches jsonb)
returns setof public.entries
language plpgsql security invoker set search_path = '' as $$
declare
  selected_series uuid;
  item jsonb;
  edits jsonb;
  expected jsonb;
  original public.entries;
  edited public.entries;
  allowed constant text[] := array['kind','unit','account','category','description','beneficiary',
    'counterparty_id','pix','amount','date','status','recurrence','installments','notes','attachments',
    'juros','paid_date','discount','bank_id'];
begin
  select series_id into strict selected_series from public.entries
    where id=selected_id and credit_card_id is null;
  for item in select value from jsonb_array_elements(patches) order by value->>'id' loop
    edits := item->'changes';
    expected := item->'expected';
    if jsonb_typeof(edits) is distinct from 'object' or jsonb_typeof(expected) is distinct from 'object'
       or edits - allowed <> '{}'::jsonb
       or exists (select from jsonb_object_keys(edits) k where not expected ? k) then
      raise exception 'Campos de edição inválidos.';
    end if;
    select e.* into strict original from public.entries e
      where e.id=(item->>'id')::uuid and e.credit_card_id is null
        and (e.id=selected_id or e.series_id=selected_series) for update;
    if original.id <> selected_id and edits ?| array['status','paid_date','juros','discount'] then
      raise exception 'A baixa ou o estorno só pode alterar a ocorrência aberta.';
    end if;
    if exists (select from jsonb_each(expected) v where (to_jsonb(original)->v.key) is distinct from v.value) then
      raise exception 'Este lançamento mudou em outro dispositivo. Atualize a página e abra a edição novamente.';
    end if;
    edited := jsonb_populate_record(original, edits);
    update public.entries set
      (kind,unit,account,category,description,beneficiary,counterparty_id,pix,amount,date,status,
       recurrence,installments,notes,attachments,juros,paid_date,discount,bank_id) =
      (edited.kind,edited.unit,edited.account,edited.category,edited.description,edited.beneficiary,
       edited.counterparty_id,edited.pix,edited.amount,edited.date,edited.status,edited.recurrence,
       edited.installments,edited.notes,edited.attachments,edited.juros,edited.paid_date,edited.discount,edited.bank_id)
      where id=original.id returning * into strict edited;
    return next edited;
  end loop;
end;
$$;
revoke all on function public.edit_personal_entry_occurrences(uuid,jsonb) from public, anon;
grant execute on function public.edit_personal_entry_occurrences(uuid,jsonb) to authenticated;

-- An already-open mobile tab can still submit the old bulk upsert.
create or replace function public.guard_personal_bulk_settlement()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if current_user = 'authenticated' and exists (
    select from new_rows n join old_rows o using (id)
    where n.credit_card_id is null and n.series_id is not null
      and (n.status,n.paid_date) is distinct from (o.status,o.paid_date)
    group by n.series_id having count(*) > 1
  ) then
    raise exception 'A baixa ou o estorno vale para uma ocorrência. Atualize a página e tente novamente.';
  end if;
  return null;
end;
$$;
drop trigger if exists guard_personal_bulk_settlement on public.entries;
create trigger guard_personal_bulk_settlement after update on public.entries
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.guard_personal_bulk_settlement();
