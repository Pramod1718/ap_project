-- These legacy RPCs are not called by the current application.
-- create_bill_for_cart remains callable by its SECURITY DEFINER checkout wrapper,
-- submit_cart_for_checkout(), which runs as the function owner.
REVOKE ALL ON FUNCTION public.add_cart_item(uuid, uuid, integer)
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.create_bill_for_cart(uuid)
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.get_counter_payment_queue()
  FROM PUBLIC, anon, authenticated;
