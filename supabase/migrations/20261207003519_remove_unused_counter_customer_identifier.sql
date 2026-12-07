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
$function$
;
revoke all on function public.get_staff_counter_dashboard() from public, anon;
grant execute on function public.get_staff_counter_dashboard() to authenticated;
