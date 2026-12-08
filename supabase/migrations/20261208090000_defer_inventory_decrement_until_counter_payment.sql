-- Keep stock available until the customer successfully pays at the counter.
-- Barcode verification checks stock but does not decrement it. The counter
-- payment transaction decrements stock exactly once, atomically with payment.

do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('public.verify_staff_task_barcode(uuid,text)'::regprocedure)
    into v_def;

  v_old := $old$
  UPDATE public.inventory
  SET stock_quantity = stock_quantity - v_quantity,
      updated_at = clock_timestamp()
  WHERE id = v_inventory_id
    AND stock_quantity >= v_quantity;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insufficient stock. Collection cancelled.';
  END IF;
$old$;

  v_new := $new$
  IF NOT EXISTS (
    SELECT 1
    FROM public.inventory
    WHERE id = v_inventory_id
      AND stock_quantity >= v_quantity
  ) THEN
    RAISE EXCEPTION 'Insufficient stock. Please contact store staff.';
  END IF;
$new$;

  if position(v_old in v_def) = 0 then
    raise exception 'Expected inventory decrement block was not found in verify_staff_task_barcode.';
  end if;

  v_def := replace(v_def, v_old, v_new);
  v_def := replace(
    v_def,
    'Task could not be marked as collected.',
    'Task could not be marked as verified.'
  );
  v_def := replace(
    v_def,
    'Barcode matched. Product verified and stock updated. Payment is due at the collection counter.',
    'Barcode matched. Product verified. Stock will be updated after successful counter payment.'
  );

  execute v_def;
end
$migration$;

do $migration$
declare
  v_def text;
  v_anchor text;
  v_insert text;
begin
  select pg_get_functiondef('public.confirm_counter_payment(uuid,text,text)'::regprocedure)
    into v_def;

  v_anchor := $anchor$
  if exists (
    select 1 from public.payments pay
    where pay.bill_id = v_bill.id and pay.status = 'success'
  ) then
    raise exception 'A successful payment already exists for this bill.';
  end if;

  insert into public.payments (
$anchor$;

  v_insert := $replacement$
  if exists (
    select 1 from public.payments pay
    where pay.bill_id = v_bill.id and pay.status = 'success'
  ) then
    raise exception 'A successful payment already exists for this bill.';
  end if;

  select count(*)::integer
  into v_expected_inventory_rows
  from (
    select bi.product_id
    from public.bill_items bi
    where bi.bill_id = v_bill.id
    group by bi.product_id
  ) expected;

  if v_expected_inventory_rows = 0 then
    raise exception 'No bill items were found for inventory deduction.';
  end if;

  -- Lock inventory rows in a stable order to avoid concurrent payment races.
  perform i.id
  from public.inventory i
  join (
    select bi.product_id
    from public.bill_items bi
    where bi.bill_id = v_bill.id
    group by bi.product_id
  ) expected on expected.product_id = i.product_id
  order by i.product_id
  for update of i;

  update public.inventory i
  set stock_quantity = i.stock_quantity - requested.quantity,
      updated_at = clock_timestamp()
  from (
    select bi.product_id, sum(bi.quantity)::integer as quantity
    from public.bill_items bi
    where bi.bill_id = v_bill.id
    group by bi.product_id
  ) requested
  where i.product_id = requested.product_id
    and i.stock_quantity >= requested.quantity;

  get diagnostics v_updated_inventory_rows = row_count;

  if v_updated_inventory_rows <> v_expected_inventory_rows then
    raise exception 'Insufficient or missing inventory. Counter payment was not recorded.';
  end if;

  insert into public.payments (
$replacement$;

  if position(v_anchor in v_def) = 0 then
    raise exception 'Expected payment insertion point was not found in confirm_counter_payment.';
  end if;

  if position('v_expected_inventory_rows integer' in v_def) > 0 then
    raise exception 'Inventory payment guard variables already exist; inspect function before applying.';
  end if;

  v_def := replace(v_def, '  v_payment_id uuid;', E'  v_expected_inventory_rows integer := 0;\n  v_updated_inventory_rows integer := 0;\n  v_payment_id uuid;');
  v_def := replace(v_def, v_anchor, v_insert);

  execute v_def;
end
$migration$;
