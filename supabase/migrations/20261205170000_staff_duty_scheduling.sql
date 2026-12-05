create table if not exists public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  duty text not null check (duty in ('collection','counter')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  constraint staff_assignments_valid_window check (ends_at > starts_at)
);

create table if not exists public.staff_assignment_members (
  assignment_id uuid not null references public.staff_assignments(id) on delete cascade,
  staff_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (assignment_id, staff_id)
);

create index if not exists staff_assignments_window_idx on public.staff_assignments (starts_at, ends_at) where status = 'scheduled';
create index if not exists staff_assignment_members_staff_idx on public.staff_assignment_members (staff_id);

create table if not exists public.staff_assignment_history (
  id bigint generated always as identity primary key,
  assignment_id uuid,
  staff_id uuid not null references public.profiles(id) on delete restrict,
  previous_duty text,
  new_duty text,
  action text not null check (action in ('created','cancelled')),
  changed_by uuid not null references auth.users(id),
  changed_at timestamptz not null default now(),
  starts_at timestamptz,
  ends_at timestamptz
);

alter table public.staff_assignments enable row level security;
alter table public.staff_assignment_members enable row level security;
alter table public.staff_assignment_history enable row level security;
-- Explicit Data API privileges; RLS remains the row-level boundary.
grant select on public.staff_assignments to authenticated;
grant select on public.staff_assignment_members to authenticated;
grant select on public.staff_assignment_history to authenticated;


drop policy if exists "Staff can read own duty assignments" on public.staff_assignment_members;
create policy "Staff can read own duty assignments" on public.staff_assignment_members
for select to authenticated using (staff_id = (select auth.uid()));

drop policy if exists "Admins can read duty assignments" on public.staff_assignments;
create policy "Admins can read duty assignments" on public.staff_assignments
for select to authenticated using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  and (auth.jwt()->>'aal') = 'aal2'
);

drop policy if exists "Admins can read all duty members" on public.staff_assignment_members;
create policy "Admins can read all duty members" on public.staff_assignment_members
for select to authenticated using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  and (auth.jwt()->>'aal') = 'aal2'
);

drop policy if exists "Admins can read duty history" on public.staff_assignment_history;
create policy "Admins can read duty history" on public.staff_assignment_history
for select to authenticated using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
  and (auth.jwt()->>'aal') = 'aal2'
);

create or replace function public.get_my_active_staff_duty()
returns table (duty text, assignment_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.duty, a.id, a.starts_at, a.ends_at
  from public.staff_assignment_members m
  join public.staff_assignments a on a.id = m.assignment_id
  where m.staff_id = auth.uid()
    and a.status = 'scheduled'
    and a.starts_at <= now()
    and a.ends_at > now()
  order by a.starts_at desc
  limit 1
$$;

revoke all on function public.get_my_active_staff_duty() from public;
grant execute on function public.get_my_active_staff_duty() to authenticated;

create or replace function public.prevent_staff_duty_overlap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Serialize concurrent assignments for the same staff member so two
  -- simultaneous admin requests cannot create overlapping shifts.
  perform pg_advisory_xact_lock(hashtextextended(new.staff_id::text, 0));

  if exists (
    select 1
    from public.staff_assignment_members existing_member
    join public.staff_assignments existing_assignment on existing_assignment.id = existing_member.assignment_id
    where existing_member.staff_id = new.staff_id
      and existing_member.assignment_id <> new.assignment_id
      and existing_assignment.status = 'scheduled'
      and tstzrange(existing_assignment.starts_at, existing_assignment.ends_at, '[)')
          && tstzrange(
            (select starts_at from public.staff_assignments where id = new.assignment_id),
            (select ends_at from public.staff_assignments where id = new.assignment_id),
            '[)'
          )
  ) then
    raise exception 'This staff member already has an overlapping duty assignment.';
  end if;
  return new;
end;
$$;

drop trigger if exists staff_assignment_no_overlap on public.staff_assignment_members;
create trigger staff_assignment_no_overlap
before insert or update on public.staff_assignment_members
for each row execute function public.prevent_staff_duty_overlap();
