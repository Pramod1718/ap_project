alter table public.staff_assignment_history
  drop constraint if exists staff_assignment_history_action_check;

alter table public.staff_assignment_history
  add constraint staff_assignment_history_action_check
  check (action in ('created', 'edited', 'cancelled'));
