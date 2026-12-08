-- Keep verified-but-unpaid collection requests reserved until counter payment.
do $migration$
declare
  v_def text;
  v_old text := 'AND st.status IN (''pending'', ''accepted'', ''collected'');';
  v_new text := 'AND st.status IN (''pending'', ''accepted'', ''verified'');';
begin
  select pg_get_functiondef('public.request_shopping_cart_item(uuid)'::regprocedure)
    into v_def;
  if position(v_old in v_def) = 0 then
    raise exception 'Expected reservation status filter was not found in request_shopping_cart_item.';
  end if;
  v_def := replace(v_def, v_old, v_new);
  execute v_def;

  select pg_get_functiondef('public.set_shopping_cart_item_quantity(uuid,uuid,integer)'::regprocedure)
    into v_def;
  if position(v_old in v_def) = 0 then
    raise exception 'Expected reservation status filter was not found in set_shopping_cart_item_quantity.';
  end if;
  v_def := replace(v_def, v_old, v_new);
  execute v_def;
end
$migration$;