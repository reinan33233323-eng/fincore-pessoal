-- Tags belong to each entry, with the same visibility as the entry itself.
alter table public.entries add column if not exists tags text[] not null default '{}';

-- Keep field-level conflict checks and settlement restrictions on series edits.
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
    'counterparty_id','pix','amount','date','status','recurrence','installments','notes','tags','attachments',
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
       recurrence,installments,notes,tags,attachments,juros,paid_date,discount,bank_id) =
      (edited.kind,edited.unit,edited.account,edited.category,edited.description,edited.beneficiary,
       edited.counterparty_id,edited.pix,edited.amount,edited.date,edited.status,edited.recurrence,
       edited.installments,edited.notes,edited.tags,edited.attachments,edited.juros,edited.paid_date,edited.discount,edited.bank_id)
      where id=original.id returning * into strict edited;
    return next edited;
  end loop;
end;
$$;
revoke all on function public.edit_personal_entry_occurrences(uuid,jsonb) from public, anon;
grant execute on function public.edit_personal_entry_occurrences(uuid,jsonb) to authenticated;

create or replace function public.save_personal_card_purchases(purchases jsonb)
returns void language plpgsql security definer set search_path=public as $$
declare item jsonb; card uuid;
begin
 if not public.is_master() then raise exception 'Acesso restrito ao Master'; end if;
 if jsonb_typeof(purchases)<>'array' or jsonb_array_length(purchases)=0 then raise exception 'Nenhum lançamento informado'; end if;
 for card in select distinct (value->>'credit_card_id')::uuid from jsonb_array_elements(purchases) order by 1 loop
  perform 1 from public.credit_cards where id=card for update;
  if not found then raise exception 'Cartão não encontrado'; end if;
 end loop;
 for item in select value from jsonb_array_elements(purchases) loop
  if exists(select 1 from public.entries where id=(item->>'id')::uuid and (status='realizado' or credit_card_id is distinct from (item->>'credit_card_id')::uuid)) then
   raise exception 'Lançamento já pago ou pertencente a outra operação. Atualize os dados.';
  end if;
 end loop;
 insert into public.entries(id,series_id,kind,unit,account,category,description,beneficiary,counterparty_id,pix,amount,date,status,recurrence,installments,installment,notes,tags,attachments,juros,discount,bank_id,paid_date,credit_card_id,invoice_month,purchase_date,card_installment_offset)
 select (r->>'id')::uuid,(r->>'series_id')::uuid,'despesa',r->>'unit',coalesce(r->>'account',''),r->>'category',r->>'description',coalesce(r->>'beneficiary',''),(r->>'counterparty_id')::uuid,coalesce(r->>'pix',''),(r->>'amount')::numeric,(r->>'date')::date,'previsto',coalesce(r->>'recurrence','nenhuma'),1,r->>'installment',coalesce(r->>'notes',''),
  array(select jsonb_array_elements_text(r->'tags')),
  coalesce(array(select jsonb_array_elements_text(r->'attachments')),'{}'::text[]),0,0,null,null,(r->>'credit_card_id')::uuid,r->>'invoice_month',(r->>'purchase_date')::date,coalesce((r->>'card_installment_offset')::integer,0)
 from jsonb_array_elements(purchases) r
 on conflict(id) do update set unit=excluded.unit,account=excluded.account,category=excluded.category,description=excluded.description,beneficiary=excluded.beneficiary,counterparty_id=excluded.counterparty_id,pix=excluded.pix,amount=excluded.amount,date=excluded.date,recurrence=excluded.recurrence,installment=excluded.installment,notes=excluded.notes,
  -- Older clients omit tags. Only an explicit empty array clears them.
  tags=case when exists (
    select 1 from jsonb_array_elements(purchases) r
    where (r->>'id')::uuid=excluded.id and r ? 'tags'
  ) then excluded.tags else entries.tags end,
  attachments=excluded.attachments,invoice_month=excluded.invoice_month,purchase_date=excluded.purchase_date,card_installment_offset=excluded.card_installment_offset;
end $$;
revoke all on function public.save_personal_card_purchases(jsonb) from public,anon;
grant execute on function public.save_personal_card_purchases(jsonb) to authenticated;

notify pgrst, 'reload schema';
