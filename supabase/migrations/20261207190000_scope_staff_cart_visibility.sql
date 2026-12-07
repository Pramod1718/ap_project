-- Restrict customer cart visibility to the owner and staff with an authorized task.
-- The staff_tasks SELECT policy is the authority for staff assignment/department
-- visibility and requires AAL2 for administrators.

DROP POLICY IF EXISTS "Customers can view their own cart items" ON public.cart_items;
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
    OR EXISTS (
      SELECT 1
      FROM public.staff_tasks st
      WHERE st.cart_item_id = cart_items.id
    )
  );

DROP POLICY IF EXISTS "Customers can view their own carts" ON public.carts;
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
    OR EXISTS (
      SELECT 1
      FROM public.cart_items ci
      JOIN public.staff_tasks st ON st.cart_item_id = ci.id
      WHERE ci.cart_id = carts.id
    )
  );

DROP POLICY IF EXISTS "Customers can view their own sessions" ON public.shopping_sessions;
CREATE POLICY "Customers and MFA admins can view shopping sessions"
  ON public.shopping_sessions
  FOR SELECT
  TO authenticated
  USING (
    customer_id = (SELECT auth.uid())
    OR (
      (SELECT auth.jwt() ->> 'aal') = 'aal2'
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
      )
    )
  );
