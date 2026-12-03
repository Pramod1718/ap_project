-- Staff-only queue for counter payment, with assignment checks.
do $migration$
declare v_def text;
v_anchor text:='  IF v_bill.status = ''paid'' THEN';
v_guard text:=E'  IF v_role = ''staff'' AND NOT EXISTS (\n    SELECT 1 FROM public.staff_tasks st\n    JOIN public.cart_items ci ON ci.id = st.cart_item_id\n    WHERE ci.cart_id = v_bill.cart_id AND st.assigned_staff_id = v_user_id\n  ) THEN\n    RAISE EXCEPTION ''You must be assigned to a product in this cart to record its counter payment.'';\n  END IF;\n\n';
begin
  select pg_get_functiondef('public.confirm_counter_payment(uuid,text,text)'::regprocedure) into v_def;
  if position(v_guard in v_def)=0 then
    if position(v_anchor in v_def)=0 then raise exception 'Payment authorization insertion point not found'; end if;
    v_def:=replace(v_def,v_anchor,v_guard||v_anchor);
    execute v_def;
  end if;
end;
$migration$;

create or replace function public.get_staff_counter_payment_queue()
returns table(bill_id uuid,bill_number bigint,customer_id uuid,cart_id uuid,total_amount numeric,currency text,item_count bigint,collection_counter text)
language plpgsql security definer set search_path=''
as $function$
declare v_user_id uuid:=auth.uid(); v_role text;
begin
  if v_user_id is null then raise exception 'You must be logged in.'; end if;
  select p.role into v_role from public.profiles p where p.id=v_user_id;
  if v_role not in ('staff','admin') then raise exception 'Staff access required.'; end if;
  if v_role='admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then raise exception 'Admin MFA verification required.'; end if;
  return query
  select b.id,b.bill_number,b.customer_id,b.cart_id,b.total_amount,b.currency,count(ci.id)::bigint,min(st.collection_counter)
  from public.bills b join public.carts c on c.id=b.cart_id
  join public.cart_items ci on ci.cart_id=c.id join public.staff_tasks st on st.cart_item_id=ci.id
  where b.status='pending' and st.status='verified'
    and (v_role='admin' or exists(select 1 from public.staff_tasks assigned join public.cart_items ai on ai.id=assigned.cart_item_id where ai.cart_id=b.cart_id and assigned.assigned_staff_id=v_user_id))
    and not exists(select 1 from public.cart_items all_items left join public.staff_tasks all_tasks on all_tasks.cart_item_id=all_items.id where all_items.cart_id=b.cart_id and (all_tasks.id is null or all_tasks.status<>'verified'))
  group by b.id,b.bill_number,b.customer_id,b.cart_id,b.total_amount,b.currency
  order by b.created_at asc;
end;
$function$;
revoke all on function public.get_staff_counter_payment_queue() from public;
grant execute on function public.get_staff_counter_payment_queue() to authenticated;
