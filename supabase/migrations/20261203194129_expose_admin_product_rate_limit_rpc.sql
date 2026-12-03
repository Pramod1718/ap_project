CREATE OR REPLACE FUNCTION public.consume_admin_product_rate_limit()
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_role text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT p.role
  INTO v_role
  FROM public.profiles p
  WHERE p.id = v_user_id;

  IF v_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  IF (auth.jwt() ->> 'aal') IS DISTINCT FROM 'aal2' THEN
    RAISE EXCEPTION 'Admin MFA verification required';
  END IF;

  RETURN private.consume_api_rate_limit('admin:products');
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_admin_product_rate_limit() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_admin_product_rate_limit() TO authenticated;
