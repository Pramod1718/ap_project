-- Allow an authorised counter staff member to complete every verified item
-- in a paid cart after the customer has received the products.
create or replace function public.mark_staff_task_delivered_at_counter(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_task public.staff_tasks%rowtype;
  v_cart_id uuid;
  v_bill_status text;
begin
  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_user_id;

  if v_role is null or v_role not in ('staff', 'admin') then
    raise exception 'Counter staff access required.';
  end if;

  if v_role = 'admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then
    raise exception 'Admin MFA verification required.';
  end if;

  select st.* into v_task
  from public.staff_tasks st
  where st.id = p_task_id
  for update;

  if not found then
    raise exception 'Customer product request not found.';
  end if;

  select ci.cart_id into v_cart_id
  from public.cart_items ci
  where ci.id = v_task.cart_item_id;

  if v_cart_id is null then
    raise exception 'The customer cart could not be found.';
  end if;

  if v_role = 'staff' and not exists (
    select 1
    from public.staff_tasks assigned
    join public.cart_items assigned_item on assigned_item.id = assigned.cart_item_id
    where assigned_item.cart_id = v_cart_id
      and assigned.assigned_staff_id = v_user_id
  ) then
    raise exception 'You must be assigned to this customer cart to confirm collection.';
  end if;

  if v_task.status = 'delivered' then
    return jsonb_build_object('success', true, 'already_delivered', true, 'task_id', v_task.id);
  end if;

  if v_task.status <> 'verified' then
    raise exception 'Only verified products can be marked as collected.';
  end if;

  select b.status into v_bill_status
  from public.bills b
  where b.cart_id = v_cart_id
  order by b.created_at desc
  limit 1;

  if v_bill_status is distinct from 'paid' then
    raise exception 'Record the customer payment before confirming collection.';
  end if;

  update public.staff_tasks
  set status = 'delivered', delivered_at = clock_timestamp()
  where id = p_task_id and status = 'verified';

  if not found then
    raise exception 'Collection status could not be saved.';
  end if;

  return jsonb_build_object('success', true, 'already_delivered', false, 'task_id', p_task_id);
end;
$function$;

revoke all on function public.mark_staff_task_delivered_at_counter(uuid) from public;
grant execute on function public.mark_staff_task_delivered_at_counter(uuid) to authenticated;
