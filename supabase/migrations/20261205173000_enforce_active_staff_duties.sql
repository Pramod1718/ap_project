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
