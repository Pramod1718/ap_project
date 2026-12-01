CREATE TABLE public.checkout_idempotency (
  customer_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  idempotency_key uuid NOT NULL,
  response jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (customer_id, idempotency_key)
);

ALTER TABLE public.checkout_idempotency ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.checkout_idempotency FROM PUBLIC, anon;
GRANT SELECT, INSERT ON TABLE public.checkout_idempotency TO authenticated;

CREATE POLICY checkout_idempotency_select_own
  ON public.checkout_idempotency
  FOR SELECT
  TO authenticated
  USING (customer_id = (SELECT auth.uid()));

CREATE POLICY checkout_idempotency_insert_own
  ON public.checkout_idempotency
  FOR INSERT
  TO authenticated
  WITH CHECK (customer_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.submit_cart_for_checkout_idempotent(
  p_idempotency_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  authenticated_customer_id uuid := auth.uid();
  checkout_response jsonb;
BEGIN
  IF authenticated_customer_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to submit a cart.';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'An idempotency key is required.';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(authenticated_customer_id::text, 0)
  );

  SELECT request.response
  INTO checkout_response
  FROM public.checkout_idempotency AS request
  WHERE request.customer_id = authenticated_customer_id
    AND request.idempotency_key = p_idempotency_key;

  IF checkout_response IS NOT NULL THEN
    RETURN checkout_response;
  END IF;

  BEGIN
    SELECT to_jsonb(checkout_result)
    INTO checkout_response
    FROM public.submit_cart_for_checkout() AS checkout_result
    LIMIT 1;

    IF checkout_response IS NULL THEN
      RAISE EXCEPTION 'Cart submission did not return a bill.';
    END IF;

    INSERT INTO public.checkout_idempotency (
      customer_id,
      idempotency_key,
      response
    )
    VALUES (
      authenticated_customer_id,
      p_idempotency_key,
      checkout_response
    );
  EXCEPTION
    WHEN unique_violation THEN
      SELECT request.response
      INTO checkout_response
      FROM public.checkout_idempotency AS request
      WHERE request.customer_id = authenticated_customer_id
        AND request.idempotency_key = p_idempotency_key;

      IF checkout_response IS NOT NULL THEN
        RETURN checkout_response;
      END IF;

      RAISE;
  END;

  RETURN checkout_response;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_cart_for_checkout_idempotent(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_cart_for_checkout_idempotent(uuid)
  TO authenticated;

CREATE UNIQUE INDEX checkout_idempotency_one_result_per_cart
  ON public.checkout_idempotency (
    customer_id,
    (response ->> 'cart_id')
  )
  WHERE response ? 'cart_id';

CREATE UNIQUE INDEX payments_one_pending_razorpay_order_per_bill
  ON public.payments (bill_id)
  WHERE provider = 'razorpay'
    AND payment_channel = 'online'
    AND status = 'pending';
