create or replace function public.enforce_staff_duty_for_task_updates()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role text;
  v_required_duty text;
begin
  if auth.uid() is null or new.status is not distinct from old.status then
    return new;
  end if;

  select p.role into v_role from public.profiles p where p.id = auth.uid();
  if v_role <> 'staff' then
    return new;
  end if;

  if new.status in ('accepted','verified') then
    v_required_duty := 'collection';
  elsif new.status = 'delivered' then
    v_required_duty := 'counter';
  else
    return new;
  end if;

  if not exists (
    select 1 from public.staff_assignment_members m
    join public.staff_assignments a on a.id = m.assignment_id
    where m.staff_id = auth.uid()
      and a.duty = v_required_duty
      and a.status = 'scheduled'
      and a.starts_at <= now()
      and a.ends_at > now()
  ) then
    raise exception 'Your active staff duty does not permit this task action.';
  end if;
  return new;
end;
$$;

drop trigger if exists staff_tasks_require_active_duty on public.staff_tasks;
create trigger staff_tasks_require_active_duty
before update of status on public.staff_tasks
for each row execute function public.enforce_staff_duty_for_task_updates();

create or replace function public.enforce_staff_duty_for_counter_payment()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role text;
begin
  if auth.uid() is null or new.status is not distinct from old.status or new.status <> 'paid' then
    return new;
  end if;
  select p.role into v_role from public.profiles p where p.id = auth.uid();
  if v_role <> 'staff' then
    return new;
  end if;
  if not exists (
    select 1 from public.staff_assignment_members m
    join public.staff_assignments a on a.id = m.assignment_id
    where m.staff_id = auth.uid()
      and a.duty = 'counter'
      and a.status = 'scheduled'
      and a.starts_at <= now()
      and a.ends_at > now()
  ) then
    raise exception 'Only staff with an active counter duty can record counter payment.';
  end if;
  return new;
end;
$$;

drop trigger if exists bills_require_counter_duty on public.bills;
create trigger bills_require_counter_duty
before update of status on public.bills
for each row execute function public.enforce_staff_duty_for_counter_payment();

create or replace function public.mark_staff_task_delivered(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_task public.staff_tasks%rowtype;
  v_bill_id uuid;
  v_bill_status text;
begin
  if v_user_id is null then raise exception 'You must be logged in.'; end if;
  select p.role into v_role from public.profiles p where p.id = v_user_id;
  if v_role is null or v_role not in ('staff','admin') then
    raise exception 'Only staff or admins can complete delivery.';
  end if;
  if v_role = 'admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then
    raise exception 'Admin MFA verification required.';
  end if;
  if v_role = 'staff' and not exists (
    select 1 from public.staff_assignment_members m
    join public.staff_assignments a on a.id = m.assignment_id
    where m.staff_id = v_user_id and a.duty = 'counter'
      and a.status = 'scheduled' and a.starts_at <= now() and a.ends_at > now()
  ) then
    raise exception 'An active counter duty assignment is required.';
  end if;

  select st.* into v_task from public.staff_tasks st where st.id = p_task_id for update;
  if not found then raise exception 'Product request not found.'; end if;
  if v_task.status = 'delivered' then
    return jsonb_build_object('success',true,'already_delivered',true,'task_id',v_task.id);
  end if;
  if v_task.status <> 'verified' then
    raise exception 'Only verified products can be marked as delivered.';
  end if;

  select b.id, b.status into v_bill_id, v_bill_status
  from public.cart_items ci
  join public.bills b on b.cart_id = ci.cart_id
  where ci.id = v_task.cart_item_id
  order by b.created_at desc
  limit 1;

  if v_bill_id is null or v_bill_status is distinct from 'paid'
     or not exists (
       select 1 from public.payments p
       where p.bill_id = v_bill_id and p.status = 'success'
     ) then
    raise exception 'Record and verify the customer payment before marking products as delivered.';
  end if;

  update public.staff_tasks
  set status = 'delivered', delivered_at = clock_timestamp()
  where id = p_task_id and status = 'verified';
  if not found then raise exception 'Delivery status could not be saved.'; end if;

  return jsonb_build_object('success',true,'already_delivered',false,'task_id',p_task_id);
end;
$function$;

revoke all on function public.mark_staff_task_delivered(uuid) from public;
grant execute on function public.mark_staff_task_delivered(uuid) to authenticated;

-- Counter payment confirmation supports any staff member with an active
-- counter duty, rather than requiring that person to have collected a product.
create or replace function public.confirm_counter_payment(
  p_bill_id uuid,
  p_payment_method text default 'cash',
  p_counter_reference text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_bill public.bills%rowtype;
  v_session_id uuid;
  v_task_count integer;
  v_collected_count integer;
  v_item_count integer;
  v_existing_payment public.payments%rowtype;
  v_payment_id uuid;
begin
  if v_user_id is null then raise exception 'You must be logged in.'; end if;
  select p.role into v_role from public.profiles p where p.id = v_user_id;
  if v_role is null or v_role not in ('staff','admin') then
    raise exception 'Only staff or admins can confirm counter payments.';
  end if;
  if v_role = 'admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then
    raise exception 'Admin MFA verification required.';
  end if;
  if v_role = 'staff' and not exists (
    select 1 from public.staff_assignment_members m
    join public.staff_assignments a on a.id = m.assignment_id
    where m.staff_id = v_user_id and a.duty = 'counter'
      and a.status = 'scheduled' and a.starts_at <= now() and a.ends_at > now()
  ) then
    raise exception 'An active counter duty assignment is required.';
  end if;
  if p_payment_method is null or p_payment_method not in ('cash','upi') then
    raise exception 'Choose cash or UPI for counter payment.';
  end if;

  select b.* into v_bill from public.bills b where b.id = p_bill_id for update;
  if not found then raise exception 'Bill not found.'; end if;

  if v_bill.status = 'paid' then
    select pay.* into v_existing_payment from public.payments pay
    where pay.bill_id = v_bill.id and pay.status = 'success' limit 1;
    if found and v_existing_payment.payment_channel = 'counter' then
      return jsonb_build_object('success',true,'already_processed',true,
        'bill_id',v_bill.id,'payment_id',v_existing_payment.id);
    end if;
    raise exception 'This bill has already been paid through another payment method.';
  end if;
  if v_bill.status <> 'pending' then raise exception 'This bill is not awaiting payment.'; end if;
  if v_bill.total_amount <= 0 then
    raise exception 'A zero-value bill cannot be recorded as a counter payment.';
  end if;

  select c.shopping_session_id into v_session_id
  from public.carts c
  where c.id = v_bill.cart_id and c.status = 'active'
  for update;
  if not found then raise exception 'The bill cart is not active.'; end if;

  select count(*)::integer into v_item_count
  from public.cart_items ci where ci.cart_id = v_bill.cart_id;
  select count(*)::integer,
         count(*) filter (where st.status = 'verified')::integer
  into v_task_count, v_collected_count
  from public.cart_items ci
  join public.staff_tasks st on st.cart_item_id = ci.id
  where ci.cart_id = v_bill.cart_id and st.status <> 'cancelled';

  if v_item_count = 0 or v_task_count = 0 then
    raise exception 'No bill items or collection tasks were found.';
  end if;
  if exists (
    select 1 from public.cart_items ci
    where ci.cart_id = v_bill.cart_id
      and not exists (
        select 1 from public.staff_tasks st
        where st.cart_item_id = ci.id and st.status <> 'cancelled'
      )
  ) then
    raise exception 'Every bill item must have a collection task before payment.';
  end if;
  if v_task_count <> v_collected_count then
    raise exception 'Payment can only be confirmed after every product has been verified.';
  end if;
  if exists (
    select 1 from public.payments pay
    where pay.bill_id = v_bill.id and pay.status = 'success'
  ) then
    raise exception 'A successful payment already exists for this bill.';
  end if;

  insert into public.payments (
    bill_id, amount, currency, payment_method, payment_channel,
    provider, status, paid_at, confirmed_by, confirmed_at, counter_reference
  ) values (
    v_bill.id, v_bill.total_amount, v_bill.currency, p_payment_method,
    'counter', 'in_store', 'success', clock_timestamp(), v_user_id,
    clock_timestamp(), nullif(btrim(p_counter_reference), '')
  ) returning id into v_payment_id;

  update public.bills set status = 'paid'
  where id = v_bill.id and status = 'pending';
  if not found then raise exception 'Bill status changed before payment could be confirmed.'; end if;

  update public.carts set status = 'completed'
  where id = v_bill.cart_id and status = 'active';
  update public.shopping_sessions
  set status = 'completed', ended_at = coalesce(ended_at, clock_timestamp())
  where id = v_session_id and status = 'active';

  return jsonb_build_object('success',true,'already_processed',false,
    'bill_id',v_bill.id,'bill_number',v_bill.bill_number,
    'payment_id',v_payment_id,'payment_method',p_payment_method,
    'amount',v_bill.total_amount,'currency',v_bill.currency);
end;
$function$;

revoke all on function public.confirm_counter_payment(uuid,text,text) from public;
grant execute on function public.confirm_counter_payment(uuid,text,text) to authenticated;
