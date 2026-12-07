-- Security audit fixes applied to the active PocketMart Supabase project.

-- Keep this migration in source control so fresh environments receive the same protections.

CREATE OR REPLACE FUNCTION private.consume_api_rate_limit(p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_max_requests integer;
  v_window_seconds integer;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  case p_action
    when 'admin:products' then
      v_max_requests := 10;
      v_window_seconds := 60;
    when 'admin:mfa' then
      v_max_requests := 10;
      v_window_seconds := 300;
    when 'admin:staff' then
      v_max_requests := 20;
      v_window_seconds := 60;
    when 'admin:staff-duties' then
      v_max_requests := 30;
      v_window_seconds := 60;
    when 'payments:razorpay-order' then
      v_max_requests := 5;
      v_window_seconds := 60;
    when 'payments:razorpay-verify' then
      v_max_requests := 10;
      v_window_seconds := 300;
    when 'system:supabase-check' then
      v_max_requests := 20;
      v_window_seconds := 60;
    else
      raise exception 'Unknown rate limit action';
  end case;

  insert into private.api_rate_limits as limits
    (user_id, action, window_started_at, request_count)
  values
    (v_user_id, p_action, v_now, 1)
  on conflict (user_id, action)
  do update set
    window_started_at = case
      when limits.window_started_at <= v_now
        - pg_catalog.make_interval(secs => v_window_seconds)
      then v_now
      else limits.window_started_at
    end,
    request_count = case
      when limits.window_started_at <= v_now
        - pg_catalog.make_interval(secs => v_window_seconds)
      then 1
      else limits.request_count + 1
    end
  returning request_count into v_count;

  return v_count <= v_max_requests;
end;
$function$;


CREATE OR REPLACE FUNCTION public.assign_collection_counter(p_task_id uuid, p_counter text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_role text;
  v_cart_id uuid;
  v_customer_id uuid;
  v_existing_counter text;
begin
  if auth.uid() is null then raise exception 'You must be logged in'; end if;
  select p.role into v_role from public.profiles p where p.id=auth.uid();
  if v_role is null or v_role not in ('staff','admin') then raise exception 'Only staff or admin can assign counters'; end if;
  if v_role='admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then raise exception 'Admin MFA verification required'; end if;
  if p_counter is null or p_counter not in ('Counter 1','Counter 2','Counter 3') then raise exception 'Invalid collection counter'; end if;

  if v_role='staff' and not exists (
    select 1
    from public.staff_assignment_members m
    join public.staff_assignments a on a.id=m.assignment_id
    where m.staff_id=auth.uid()
      and a.duty='collection'
      and a.status='scheduled'
      and a.starts_at <= now()
      and a.ends_at > now()
  ) then
    raise exception 'An active collection duty assignment is required';
  end if;

  select ci.cart_id,st.customer_id into v_cart_id,v_customer_id
  from public.staff_tasks st
  join public.cart_items ci on ci.id=st.cart_item_id
  where st.id=p_task_id and st.status='accepted'
  for update of st;

  if not found or v_cart_id is null or v_customer_id is null then
    raise exception 'Selected request is unavailable or not accepted';
  end if;

  perform c.id from public.carts c where c.id=v_cart_id and c.status='active' for update;
  if not found then raise exception 'Cart not found or no longer active'; end if;

  perform st.id from public.staff_tasks st
  join public.cart_items ci on ci.id=st.cart_item_id
  where ci.cart_id=v_cart_id order by st.id for update of st;

  if not exists (
    select 1 from public.staff_tasks st
    join public.cart_items ci on ci.id=st.cart_item_id
    where ci.cart_id=v_cart_id
      and st.id=p_task_id
      and st.customer_id=v_customer_id
      and st.status='accepted'
  ) then
    raise exception 'Selected request is unavailable or not accepted';
  end if;

  if v_role='staff' and not exists (
    select 1 from public.staff_tasks st
    join public.cart_items ci on ci.id=st.cart_item_id
    where ci.cart_id=v_cart_id
      and st.assigned_staff_id=auth.uid()
      and st.status in ('accepted','verified')
  ) then
    raise exception 'You must accept a request in this cart before assigning its counter';
  end if;

  select st.collection_counter into v_existing_counter
  from public.staff_tasks st
  join public.cart_items ci on ci.id=st.cart_item_id
  where ci.cart_id=v_cart_id and st.collection_counter is not null
  limit 1;

  if v_existing_counter is not null then
    if v_existing_counter=p_counter then return p_task_id; end if;
    raise exception 'Counter already assigned: %',v_existing_counter;
  end if;

  update public.staff_tasks st
  set collection_counter=p_counter
  from public.cart_items ci
  where ci.id=st.cart_item_id
    and ci.cart_id=v_cart_id
    and st.collection_counter is null
    and st.status<>'cancelled';

  return p_task_id;
end;
$function$;


revoke all on function public.assign_collection_counter(uuid,text) from public, anon;
grant execute on function public.assign_collection_counter(uuid,text) to authenticated;

CREATE OR REPLACE FUNCTION public.get_staff_counter_dashboard()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'You must be logged in.'; end if;

  select p.role into v_role from public.profiles p where p.id=v_user_id;
  if v_role is null or v_role not in ('staff','admin') then raise exception 'Staff access required.'; end if;
  if v_role='admin' and (auth.jwt()->>'aal') is distinct from 'aal2' then
    raise exception 'Admin MFA verification required.';
  end if;

  if v_role='staff' and not exists (
    select 1
    from public.staff_assignment_members m
    join public.staff_assignments a on a.id=m.assignment_id
    where m.staff_id=v_user_id
      and a.duty='counter'
      and a.status='scheduled'
      and a.starts_at <= now()
      and a.ends_at > now()
  ) then
    raise exception 'An active counter duty assignment is required.';
  end if;

  select jsonb_build_object(
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', st.id,
        'customer_name', coalesce(customer.full_name,'Customer'),
        'status', st.status,
        'collection_counter', st.collection_counter,
        'requested_at', st.requested_at,
        'cart_items', jsonb_build_object(
          'cart_id', ci.cart_id,
          'quantity', ci.quantity,
          'price_at_addition', ci.price_at_addition,
          'products', jsonb_build_object('name',p.name,'barcode',p.barcode,'brand',p.brand)
        ),
        'bill_status', bill.status,
        'payment_status', payment.status
      ) order by st.requested_at desc)
      from public.staff_tasks st
      join public.cart_items ci on ci.id=st.cart_item_id
      join public.products p on p.id=ci.product_id
      left join public.profiles customer on customer.id=st.customer_id
      left join lateral (
        select b.status from public.bills b
        where b.cart_id=ci.cart_id
        order by b.created_at desc limit 1
      ) bill on true
      left join lateral (
        select pay.status
        from public.payments pay
        join public.bills b on b.id=pay.bill_id
        where b.cart_id=ci.cart_id
        order by pay.created_at desc limit 1
      ) payment on true
      where st.status in ('pending','accepted','verified')
         or (st.status='delivered' and st.requested_at >= now() - interval '24 hours')
    ),'[]'::jsonb),
    'payment_queue', coalesce((
      select jsonb_agg(jsonb_build_object(
        'bill_id',b.id,
        'bill_number',b.bill_number,
        'customer_id',b.customer_id,
        'customer_name',coalesce(customer.full_name,'Customer'),
        'cart_id',b.cart_id,
        'subtotal',b.subtotal,
        'gst_total',b.gst_total,
        'total_amount',b.total_amount,
        'currency',b.currency,
        'item_count',items.item_count,
        'collection_counter',items.collection_counter,
        'items',items.bill_items
      ) order by b.created_at asc)
      from public.bills b
      join public.carts c on c.id=b.cart_id
      left join public.profiles customer on customer.id=b.customer_id
      join lateral (
        select count(ci.id)::integer item_count,
          min(st.collection_counter) collection_counter,
          coalesce((
            select jsonb_agg(jsonb_build_object(
              'id',bi.id,'bill_id',bi.bill_id,'product_name',bi.product_name,
              'quantity',bi.quantity,'unit_price',bi.unit_price,
              'gst_rate',bi.gst_rate,'gst_amount',bi.gst_amount,'line_total',bi.line_total
            ) order by bi.id)
            from public.bill_items bi where bi.bill_id=b.id
          ),'[]'::jsonb) bill_items
        from public.cart_items ci
        join public.staff_tasks st on st.cart_item_id=ci.id
        where ci.cart_id=b.cart_id and st.status='verified'
      ) items on true
      where b.status='pending'
        and c.status='active'
        and items.item_count > 0
        and not exists (
          select 1
          from public.cart_items all_items
          left join public.staff_tasks all_tasks on all_tasks.cart_item_id=all_items.id
          where all_items.cart_id=b.cart_id
            and (all_tasks.id is null or all_tasks.status <> 'verified')
        )
    ),'[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$function$;


revoke all on function public.get_staff_counter_dashboard() from public, anon;
grant execute on function public.get_staff_counter_dashboard() to authenticated;

CREATE OR REPLACE FUNCTION public.submit_cart_for_checkout_idempotent(p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  authenticated_customer_id uuid := auth.uid();
  checkout_response jsonb;
  active_cart_id uuid;
begin
  if authenticated_customer_id is null then
    raise exception 'Authentication is required to submit a cart.';
  end if;
  if p_idempotency_key is null then
    raise exception 'An idempotency key is required.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(authenticated_customer_id::text,0));

  select request.response into checkout_response
  from public.checkout_idempotency request
  where request.customer_id=authenticated_customer_id
    and request.idempotency_key=p_idempotency_key;

  if checkout_response is not null then return checkout_response; end if;

  select c.id into active_cart_id
  from public.shopping_sessions s
  join public.carts c on c.shopping_session_id=s.id
  where s.customer_id=authenticated_customer_id
    and s.status='active'
    and c.status='active'
  order by s.started_at desc
  limit 1
  for update of c;

  if active_cart_id is not null then
    select request.response into checkout_response
    from public.checkout_idempotency request
    where request.customer_id=authenticated_customer_id
      and request.response ->> 'cart_id'=active_cart_id::text
    limit 1;
    if checkout_response is not null then return checkout_response; end if;
  end if;

  begin
    select to_jsonb(checkout_result) into checkout_response
    from public.submit_cart_for_checkout() checkout_result
    limit 1;

    if checkout_response is null then
      raise exception 'Cart submission did not return a bill.';
    end if;

    insert into public.checkout_idempotency(customer_id,idempotency_key,response)
    values(authenticated_customer_id,p_idempotency_key,checkout_response);

  exception
    when unique_violation then
      select request.response into checkout_response
      from public.checkout_idempotency request
      where request.customer_id=authenticated_customer_id
        and (
          request.idempotency_key=p_idempotency_key
          or (
            checkout_response ->> 'cart_id' is not null
            and request.response ->> 'cart_id'=checkout_response ->> 'cart_id'
          )
        )
      order by case when request.idempotency_key=p_idempotency_key then 0 else 1 end
      limit 1;

      if checkout_response is not null then return checkout_response; end if;
      raise;
  end;

  return checkout_response;
end;
$function$;


revoke all on function public.submit_cart_for_checkout_idempotent(uuid) from public, anon;
grant execute on function public.submit_cart_for_checkout_idempotent(uuid) to authenticated;
