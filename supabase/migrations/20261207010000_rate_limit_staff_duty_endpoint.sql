CREATE OR REPLACE FUNCTION private.consume_api_rate_limit(p_action text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_max_requests integer;
  v_window_seconds integer;
  v_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  CASE p_action
    WHEN 'admin:products' THEN
      v_max_requests := 10; v_window_seconds := 60;
    WHEN 'admin:mfa' THEN
      v_max_requests := 10; v_window_seconds := 300;
    WHEN 'admin:staff' THEN
      v_max_requests := 20; v_window_seconds := 60;
    WHEN 'admin:staff-duties' THEN
      v_max_requests := 30; v_window_seconds := 60;
    WHEN 'payments:razorpay-order' THEN
      v_max_requests := 5; v_window_seconds := 60;
    WHEN 'payments:razorpay-verify' THEN
      v_max_requests := 10; v_window_seconds := 300;
    WHEN 'system:supabase-check' THEN
      v_max_requests := 20; v_window_seconds := 60;
    WHEN 'staff:duty' THEN
      v_max_requests := 60; v_window_seconds := 60;
    ELSE
      RAISE EXCEPTION 'Unknown rate limit action';
  END CASE;

  INSERT INTO private.api_rate_limits AS limits
    (user_id, action, window_started_at, request_count)
  VALUES (v_user_id, p_action, v_now, 1)
  ON CONFLICT (user_id, action)
  DO UPDATE SET
    window_started_at = CASE
      WHEN limits.window_started_at <= v_now - pg_catalog.make_interval(secs => v_window_seconds)
      THEN v_now ELSE limits.window_started_at END,
    request_count = CASE
      WHEN limits.window_started_at <= v_now - pg_catalog.make_interval(secs => v_window_seconds)
      THEN 1 ELSE limits.request_count + 1 END
  RETURNING request_count INTO v_count;

  RETURN v_count <= v_max_requests;
END;
$function$;
