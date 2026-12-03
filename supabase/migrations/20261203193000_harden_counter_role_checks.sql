-- Ensure a missing profile cannot pass a NULL role check.
create or replace function public.mark_staff_task_delivered(p_task_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_user_id uuid:=auth.uid(); v_role text; v_task public.staff_tasks%rowtype; v_bill_status text;
begin
  if v_user_id is null then raise exception 'You must be logged in.'; end if;
  select p.role into v_role from public.profiles p where p.id=v_user_id;
  if v_role is null or v_role not in ('staff','admin') then raise exception 'Only staff or admins can complete delivery.'; end if;
  if v_role='admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then raise exception 'Admin MFA verification required.'; end if;
  select st.* into v_task from public.staff_tasks st where st.id=p_task_id for update;
  if not found then raise exception 'Product request not found.'; end if;
  if v_role='staff' and v_task.assigned_staff_id is distinct from v_user_id then raise exception 'This request is not assigned to you.'; end if;
  if v_task.status='delivered' then return jsonb_build_object('success',true,'already_delivered',true,'task_id',v_task.id); end if;
  if v_task.status<>'verified' then raise exception 'Only verified products can be marked as delivered.'; end if;
  select b.status into v_bill_status from public.cart_items ci join public.bills b on b.cart_id=ci.cart_id where ci.id=v_task.cart_item_id limit 1;
  if v_bill_status is distinct from 'paid' then raise exception 'Record the customer counter payment before marking products as delivered.'; end if;
  update public.staff_tasks set status='delivered',delivered_at=clock_timestamp() where id=p_task_id and status='verified';
  if not found then raise exception 'Delivery status could not be saved.'; end if;
  return jsonb_build_object('success',true,'already_delivered',false,'task_id',p_task_id);
end;
$function$;

create or replace function public.get_staff_counter_payment_queue()
returns table(bill_id uuid,bill_number bigint,customer_id uuid,cart_id uuid,total_amount numeric,currency text,item_count bigint,collection_counter text)
language plpgsql security definer set search_path=''
as $function$
declare v_user_id uuid:=auth.uid(); v_role text;
begin
  if v_user_id is null then raise exception 'You must be logged in.'; end if;
  select p.role into v_role from public.profiles p where p.id=v_user_id;
  if v_role is null or v_role not in ('staff','admin') then raise exception 'Staff access required.'; end if;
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
