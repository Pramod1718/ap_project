-- Use narrowly scoped SECURITY DEFINER predicates for staff cart visibility.
-- This avoids recursive RLS evaluation between carts and cart_items while
-- enforcing the same assignment/department boundary as staff_tasks SELECT.

CREATE OR REPLACE FUNCTION public.can_staff_access_cart(p_cart_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    ) THEN (auth.jwt() ->> 'aal') = 'aal2'
      AND EXISTS (SELECT 1 FROM public.carts c WHERE c.id = p_cart_id)
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'staff'
    ) THEN EXISTS (
      SELECT 1
      FROM public.cart_items ci
      JOIN public.staff_tasks st ON st.cart_item_id = ci.id
      WHERE ci.cart_id = p_cart_id
        AND (
          st.assigned_staff_id = auth.uid()
          OR (
            st.status = 'pending'
            AND st.assigned_staff_id IS NULL
            AND EXISTS (
              SELECT 1
              FROM public.staff_departments sd
              WHERE sd.staff_id = auth.uid()
                AND sd.department_id = st.department_id
            )
          )
        )
    )
    ELSE false
  END;
$function$;

CREATE OR REPLACE FUNCTION public.can_staff_access_cart_item(p_cart_item_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    ) THEN (auth.jwt() ->> 'aal') = 'aal2'
      AND EXISTS (SELECT 1 FROM public.cart_items ci WHERE ci.id = p_cart_item_id)
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'staff'
    ) THEN EXISTS (
      SELECT 1
      FROM public.staff_tasks st
      WHERE st.cart_item_id = p_cart_item_id
        AND (
          st.assigned_staff_id = auth.uid()
          OR (
            st.status = 'pending'
            AND st.assigned_staff_id IS NULL
            AND EXISTS (
              SELECT 1
              FROM public.staff_departments sd
              WHERE sd.staff_id = auth.uid()
                AND sd.department_id = st.department_id
            )
          )
        )
    )
    ELSE false
  END;
$function$;

REVOKE ALL ON FUNCTION public.can_staff_access_cart(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_staff_access_cart_item(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_staff_access_cart(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_staff_access_cart_item(uuid) TO authenticated;

DROP POLICY IF EXISTS "Customers and authorized task staff can view cart items" ON public.cart_items;
CREATE POLICY "Customers and authorized task staff can view cart items"
  ON public.cart_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.carts c
      JOIN public.shopping_sessions s ON s.id = c.shopping_session_id
      WHERE c.id = cart_items.cart_id
        AND s.customer_id = (SELECT auth.uid())
    )
    OR public.can_staff_access_cart_item(cart_items.id)
  );

DROP POLICY IF EXISTS "Customers and authorized task staff can view carts" ON public.carts;
CREATE POLICY "Customers and authorized task staff can view carts"
  ON public.carts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.shopping_sessions s
      WHERE s.id = carts.shopping_session_id
        AND s.customer_id = (SELECT auth.uid())
    )
    OR public.can_staff_access_cart(carts.id)
  );
