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
  if v_user_id is null then raise exception 'You must be logged in.'; end if;
  select p.role into v_role from public.profiles p where p.id = v_user_id;
  if v_role is null or v_role not in ('staff','admin') then raise exception 'Counter staff access required.'; end if;
  if v_role = 'admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then raise exception 'Admin MFA verification required.'; end if;
  if v_role = 'staff' and not exists (
    select 1 from public.staff_assignment_members m
    join public.staff_assignments a on a.id = m.assignment_id
    where m.staff_id = v_user_id and a.duty = 'counter'
      and a.status = 'scheduled' and a.starts_at <= now() and a.ends_at > now()
  ) then raise exception 'An active counter duty assignment is required.'; end if;

  select st.* into v_task from public.staff_tasks st where st.id = p_task_id for update;
  if not found then raise exception 'Customer product request not found.'; end if;
  select ci.cart_id into v_cart_id from public.cart_items ci where ci.id = v_task.cart_item_id;
  if v_cart_id is null then raise exception 'The customer cart could not be found.'; end if;
  if v_task.status = 'delivered' then
    return jsonb_build_object('success', true, 'already_delivered', true, 'task_id', v_task.id);
  end if;
  if v_task.status <> 'verified' then raise exception 'Only verified products can be marked as collected.'; end if;
  select b.status into v_bill_status from public.bills b where b.cart_id = v_cart_id order by b.created_at desc limit 1;
  if v_bill_status is distinct from 'paid'
     or not exists (
       select 1 from public.payments p
       join public.bills b on b.id = p.bill_id
       where b.cart_id = v_cart_id and p.status = 'success'
     ) then
    raise exception 'Record and verify the customer payment before confirming collection.';
  end if;
  update public.staff_tasks set status = 'delivered', delivered_at = clock_timestamp()
    where id = p_task_id and status = 'verified';
  if not found then raise exception 'Collection status could not be saved.'; end if;
  return jsonb_build_object('success', true, 'already_delivered', false, 'task_id', p_task_id);
end;
$function$;
revoke all on function public.mark_staff_task_delivered_at_counter(uuid) from public;
grant execute on function public.mark_staff_task_delivered_at_counter(uuid) to authenticated;
