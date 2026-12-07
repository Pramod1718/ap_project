-- Staff may read only the profile of a customer whose collection task
-- they are assigned to or may accept from their own department.
CREATE OR REPLACE FUNCTION public.can_staff_view_customer_profile(p_customer_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL OR p_customer_id IS NULL THEN false
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    ) THEN (auth.jwt() ->> 'aal') = 'aal2'
    WHEN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'staff'
    ) THEN EXISTS (
      SELECT 1
      FROM public.staff_tasks st
      WHERE st.customer_id = p_customer_id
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

REVOKE ALL ON FUNCTION public.can_staff_view_customer_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_staff_view_customer_profile(uuid) TO authenticated;

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users and authorized staff can view profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR public.can_staff_view_customer_profile(id)
  );
