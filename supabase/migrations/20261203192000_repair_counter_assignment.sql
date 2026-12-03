-- Allow a counter to be assigned after an individual task is accepted.
-- This avoids blocking the first accepted product while other cart items are pending.
create or replace function public.assign_collection_counter(p_task_id uuid,p_counter text)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_role text; v_cart_id uuid; v_customer_id uuid; v_existing_counter text;
begin
  if auth.uid() is null then raise exception 'You must be logged in'; end if;
  select p.role into v_role from public.profiles p where p.id=auth.uid();
  if v_role is null or v_role not in ('staff','admin') then raise exception 'Only staff or admin can assign counters'; end if;
  if v_role='admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then raise exception 'Admin MFA verification required'; end if;
  if p_counter is null or p_counter not in ('Counter 1','Counter 2','Counter 3') then raise exception 'Invalid collection counter'; end if;
  select ci.cart_id,st.customer_id into v_cart_id,v_customer_id
  from public.staff_tasks st join public.cart_items ci on ci.id=st.cart_item_id
  where st.id=p_task_id and st.status='accepted' for update of st;
  if not found or v_cart_id is null or v_customer_id is null then raise exception 'Selected request is unavailable or not accepted'; end if;
  perform c.id from public.carts c where c.id=v_cart_id and c.status='active' for update;
  if not found then raise exception 'Cart not found or no longer active'; end if;
  perform st.id from public.staff_tasks st join public.cart_items ci on ci.id=st.cart_item_id
  where ci.cart_id=v_cart_id order by st.id for update of st;
  if not exists(select 1 from public.staff_tasks st join public.cart_items ci on ci.id=st.cart_item_id
    where ci.cart_id=v_cart_id and st.id=p_task_id and st.customer_id=v_customer_id and st.status='accepted') then
    raise exception 'Selected request is unavailable or not accepted';
  end if;
  if v_role='staff' and not exists(select 1 from public.staff_tasks st join public.cart_items ci on ci.id=st.cart_item_id
    where ci.cart_id=v_cart_id and st.assigned_staff_id=auth.uid() and st.status in ('accepted','verified')) then
    raise exception 'You must accept a request in this cart before assigning its counter';
  end if;
  select st.collection_counter into v_existing_counter from public.staff_tasks st
  join public.cart_items ci on ci.id=st.cart_item_id where ci.cart_id=v_cart_id and st.collection_counter is not null limit 1;
  if v_existing_counter is not null then
    if v_existing_counter=p_counter then return p_task_id; end if;
    raise exception 'Counter already assigned: %',v_existing_counter;
  end if;
  update public.staff_tasks st set collection_counter=p_counter from public.cart_items ci
  where ci.id=st.cart_item_id and ci.cart_id=v_cart_id and st.collection_counter is null and st.status<>'cancelled';
  return p_task_id;
end;
$function$;
