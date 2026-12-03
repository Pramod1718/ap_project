-- This function is invoked by a database trigger, not directly through the Data API.
-- Trigger execution does not require callers to hold EXECUTE on the trigger function.
REVOKE EXECUTE ON FUNCTION public.notify_customer_order_event() FROM PUBLIC, anon, authenticated;
