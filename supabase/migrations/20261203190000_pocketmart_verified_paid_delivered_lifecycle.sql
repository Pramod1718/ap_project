-- PocketMart lifecycle: pending -> accepted -> verified -> paid -> delivered.
alter table public.staff_tasks drop constraint if exists staff_tasks_status_check;
alter table public.staff_tasks add constraint staff_tasks_status_check
  check (status in ('pending','accepted','verified','delivered','cancelled'));
alter table public.staff_tasks
  add column if not exists verified_at timestamptz,
  add column if not exists delivered_at timestamptz;
update public.staff_tasks set status='verified',
  verified_at=coalesce(verified_at,collected_at,now()) where status='collected';

create table if not exists public.customer_order_events (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.staff_tasks(id) on delete cascade,
  event_type text not null check (event_type in ('accepted','counter_assigned','verified','delivered')),
  product_name text not null, title text not null, message text not null,
  counter text, is_read boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists customer_order_events_customer_created_idx
  on public.customer_order_events(customer_id,created_at desc);
alter table public.customer_order_events enable row level security;
create policy customer_order_events_select_own on public.customer_order_events
  for select to authenticated using (customer_id=(select auth.uid()));
create policy customer_order_events_update_own on public.customer_order_events
  for update to authenticated using (customer_id=(select auth.uid()))
  with check (customer_id=(select auth.uid()));

create or replace function public.notify_customer_order_event()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_product_name text; v_event_type text; v_title text; v_message text;
begin
  select p.name into v_product_name from public.cart_items ci
  join public.products p on p.id=ci.product_id where ci.id=new.cart_item_id;
  v_product_name:=coalesce(v_product_name,'Your product');
  if tg_op='INSERT' then return new; end if;
  if old.status is distinct from new.status then
    if new.status='accepted' then
      v_event_type:='accepted'; v_title:='Request accepted';
      v_message:=format('%s has been accepted by store staff.',v_product_name);
    elsif new.status='verified' then
      v_event_type:='verified'; v_title:='Product verified';
      v_message:=format('%s has been scanned and verified. Complete your shopping and proceed to the counter for payment.',v_product_name);
    elsif new.status='delivered' then
      v_event_type:='delivered'; v_title:='Product delivered';
      v_message:=format('%s has been handed over. This product request is complete.',v_product_name);
    else return new;
    end if;
    insert into public.customer_order_events(customer_id,task_id,event_type,product_name,title,message,counter)
    values(new.customer_id,new.id,v_event_type,v_product_name,v_title,v_message,new.collection_counter);
  end if;
  if old.collection_counter is distinct from new.collection_counter and new.collection_counter is not null then
    insert into public.customer_order_events(customer_id,task_id,event_type,product_name,title,message,counter)
    values(new.customer_id,new.id,'counter_assigned',v_product_name,'Collection counter assigned',
      format('Please visit %s when you are ready to complete your shopping.',new.collection_counter),new.collection_counter);
  end if;
  return new;
end;
$function$;
drop trigger if exists trg_notify_customer_order_event on public.staff_tasks;
create trigger trg_notify_customer_order_event after update on public.staff_tasks
for each row execute function public.notify_customer_order_event();

-- Existing database function bodies are upgraded with guarded exact substitutions.
do $migration$ declare v_def text; begin
  select pg_get_functiondef('public.verify_staff_task_barcode(uuid,text)'::regprocedure) into v_def;
  if position('SET status = ''collected''' in v_def)>0 then
    v_def:=replace(v_def,'SET status = ''collected''','SET status = ''verified'', verified_at = clock_timestamp()');
    v_def:=replace(v_def,'''status'', ''collected''','''status'', ''verified''');
    v_def:=replace(v_def,'Product collected and stock updated.','Product verified and stock updated.');
    execute v_def;
  elsif position('SET status = ''verified''' in v_def)=0 then
    raise exception 'Unexpected verify_staff_task_barcode definition';
  end if;
end $migration$;

do $migration$ declare v_def text; begin
  select pg_get_functiondef('public.create_bill_for_cart(uuid)'::regprocedure) into v_def;
  if position('st.status NOT IN (''pending'', ''accepted'')' in v_def)>0 then
    v_def:=replace(v_def,'st.status NOT IN (''pending'', ''accepted'')','st.status <> ''verified''');
    v_def:=replace(v_def,'a valid individual collection request.','a valid individual request that has been scanned and verified.');
    execute v_def;
  elsif position('st.status <> ''verified''' in v_def)=0 then
    raise exception 'Unexpected create_bill_for_cart definition';
  end if;
end $migration$;

do $migration$ declare v_def text; begin
  select pg_get_functiondef('public.confirm_counter_payment(uuid,text,text)'::regprocedure) into v_def;
  if position('st.status = ''collected''' in v_def)>0 then
    v_def:=replace(v_def,'st.status = ''collected''','st.status = ''verified''');
    v_def:=replace(v_def,'Payment can only be confirmed after every product has been collected.','Payment can only be confirmed after every product has been verified and the customer has completed shopping.');
    execute v_def;
  elsif position('st.status = ''verified''' in v_def)=0 then
    raise exception 'Unexpected confirm_counter_payment definition';
  end if;
end $migration$;

create or replace function public.mark_staff_task_delivered(p_task_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_user_id uuid:=auth.uid(); v_role text; v_task public.staff_tasks%rowtype; v_bill_status text;
begin
  if v_user_id is null then raise exception 'You must be logged in.'; end if;
  select p.role into v_role from public.profiles p where p.id=v_user_id;
  if v_role not in ('staff','admin') then raise exception 'Only staff or admins can complete delivery.'; end if;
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
revoke all on function public.mark_staff_task_delivered(uuid) from public;
grant execute on function public.mark_staff_task_delivered(uuid) to authenticated;

do $publication$ begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='customer_order_events') then
    alter publication supabase_realtime add table public.customer_order_events;
  end if;
end $publication$;
