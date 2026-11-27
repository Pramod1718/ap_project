-- Review before applying. This migration adds customer-owned notifications
-- and creates them from real collection_counter transitions on staff_tasks.

CREATE TABLE public.customer_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.staff_tasks (id) ON DELETE CASCADE,
  product_name text NOT NULL,
  counter text NOT NULL CHECK (counter IN ('Counter 1', 'Counter 2', 'Counter 3')),
  assigned_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  is_read boolean NOT NULL DEFAULT false
);

CREATE INDEX customer_notifications_customer_assigned_at_idx
  ON public.customer_notifications (customer_id, assigned_at DESC);

ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.customer_notifications TO authenticated;
GRANT UPDATE (is_read) ON TABLE public.customer_notifications TO authenticated;

CREATE POLICY customer_notifications_select_own
  ON public.customer_notifications
  FOR SELECT
  TO authenticated
  USING (customer_id = (SELECT auth.uid()));

CREATE POLICY customer_notifications_update_own
  ON public.customer_notifications
  FOR UPDATE
  TO authenticated
  USING (customer_id = (SELECT auth.uid()))
  WITH CHECK (customer_id = (SELECT auth.uid()));

-- Resolve existing single-column foreign keys instead of assuming their names.
-- Abort if the task/cart-item or cart-item/product relationship is ambiguous.
DO $migration$
DECLARE
  task_cart_joins text[];
  cart_product_joins text[];
  task_cart_join text;
  cart_product_join text;
BEGIN
  SELECT array_agg(joins.join_expression)
  INTO task_cart_joins
  FROM (
    SELECT CASE
      WHEN constraint_row.conrelid = 'public.staff_tasks'::regclass
        THEN format('st.%I = ci.%I', local_attribute.attname, referenced_attribute.attname)
      ELSE format('st.%I = ci.%I', referenced_attribute.attname, local_attribute.attname)
    END AS join_expression
    FROM pg_catalog.pg_constraint AS constraint_row
    JOIN pg_catalog.pg_class AS local_table
      ON local_table.oid = constraint_row.conrelid
    JOIN pg_catalog.pg_namespace AS local_schema
      ON local_schema.oid = local_table.relnamespace
    JOIN pg_catalog.pg_class AS referenced_table
      ON referenced_table.oid = constraint_row.confrelid
    JOIN pg_catalog.pg_namespace AS referenced_schema
      ON referenced_schema.oid = referenced_table.relnamespace
    CROSS JOIN LATERAL unnest(constraint_row.conkey) WITH ORDINALITY
      AS local_key(attnum, ordinality)
    JOIN LATERAL unnest(constraint_row.confkey) WITH ORDINALITY
      AS referenced_key(attnum, ordinality)
      ON referenced_key.ordinality = local_key.ordinality
    JOIN pg_catalog.pg_attribute AS local_attribute
      ON local_attribute.attrelid = constraint_row.conrelid
      AND local_attribute.attnum = local_key.attnum
    JOIN pg_catalog.pg_attribute AS referenced_attribute
      ON referenced_attribute.attrelid = constraint_row.confrelid
      AND referenced_attribute.attnum = referenced_key.attnum
    WHERE constraint_row.contype = 'f'
      AND local_schema.nspname = 'public'
      AND referenced_schema.nspname = 'public'
      AND (
        (local_table.relname = 'staff_tasks' AND referenced_table.relname = 'cart_items')
        OR (local_table.relname = 'cart_items' AND referenced_table.relname = 'staff_tasks')
      )
    GROUP BY constraint_row.oid, constraint_row.conrelid,
      local_attribute.attname, referenced_attribute.attname
    HAVING count(*) = 1
  ) AS joins;

  SELECT array_agg(joins.join_expression)
  INTO cart_product_joins
  FROM (
    SELECT CASE
      WHEN constraint_row.conrelid = 'public.cart_items'::regclass
        THEN format('ci.%I = p.%I', local_attribute.attname, referenced_attribute.attname)
      ELSE format('ci.%I = p.%I', referenced_attribute.attname, local_attribute.attname)
    END AS join_expression
    FROM pg_catalog.pg_constraint AS constraint_row
    JOIN pg_catalog.pg_class AS local_table
      ON local_table.oid = constraint_row.conrelid
    JOIN pg_catalog.pg_namespace AS local_schema
      ON local_schema.oid = local_table.relnamespace
    JOIN pg_catalog.pg_class AS referenced_table
      ON referenced_table.oid = constraint_row.confrelid
    JOIN pg_catalog.pg_namespace AS referenced_schema
      ON referenced_schema.oid = referenced_table.relnamespace
    CROSS JOIN LATERAL unnest(constraint_row.conkey) WITH ORDINALITY
      AS local_key(attnum, ordinality)
    JOIN LATERAL unnest(constraint_row.confkey) WITH ORDINALITY
      AS referenced_key(attnum, ordinality)
      ON referenced_key.ordinality = local_key.ordinality
    JOIN pg_catalog.pg_attribute AS local_attribute
      ON local_attribute.attrelid = constraint_row.conrelid
      AND local_attribute.attnum = local_key.attnum
    JOIN pg_catalog.pg_attribute AS referenced_attribute
      ON referenced_attribute.attrelid = constraint_row.confrelid
      AND referenced_attribute.attnum = referenced_key.attnum
    WHERE constraint_row.contype = 'f'
      AND local_schema.nspname = 'public'
      AND referenced_schema.nspname = 'public'
      AND (
        (local_table.relname = 'cart_items' AND referenced_table.relname = 'products')
        OR (local_table.relname = 'products' AND referenced_table.relname = 'cart_items')
      )
    GROUP BY constraint_row.oid, constraint_row.conrelid,
      local_attribute.attname, referenced_attribute.attname
    HAVING count(*) = 1
  ) AS joins;

  IF coalesce(cardinality(task_cart_joins), 0) <> 1 THEN
    RAISE EXCEPTION
      'Expected one single-column foreign key between public.staff_tasks and public.cart_items; found %',
      coalesce(cardinality(task_cart_joins), 0);
  END IF;
  IF coalesce(cardinality(cart_product_joins), 0) <> 1 THEN
    RAISE EXCEPTION
      'Expected one single-column foreign key between public.cart_items and public.products; found %',
      coalesce(cardinality(cart_product_joins), 0);
  END IF;

  task_cart_join := task_cart_joins[1];
  cart_product_join := cart_product_joins[1];

  EXECUTE format($ddl$
    CREATE FUNCTION public.capture_customer_counter_notification()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog
    AS $function$
    DECLARE
      notification_customer_id uuid;
      notification_product_name text;
    BEGIN
      IF NEW.collection_counter NOT IN ('Counter 1', 'Counter 2', 'Counter 3') THEN
        RAISE EXCEPTION 'Invalid collection counter: %%', NEW.collection_counter;
      END IF;

      SELECT st.customer_id, p.name
      INTO notification_customer_id, notification_product_name
      FROM public.staff_tasks AS st
      JOIN public.cart_items AS ci ON %s
      JOIN public.products AS p ON %s
      WHERE st.id = NEW.id
      LIMIT 1;

      IF notification_customer_id IS NULL OR notification_product_name IS NULL THEN
        RAISE EXCEPTION 'Could not resolve the customer and product for staff task %%', NEW.id;
      END IF;

      INSERT INTO public.customer_notifications
        (customer_id, task_id, product_name, counter)
      VALUES
        (notification_customer_id, NEW.id, notification_product_name, NEW.collection_counter);

      RETURN NEW;
    END;
    $function$;
  $ddl$, task_cart_join, cart_product_join);
END;
$migration$;

REVOKE ALL ON FUNCTION public.capture_customer_counter_notification()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER staff_task_counter_notification
  AFTER UPDATE OF collection_counter ON public.staff_tasks
  FOR EACH ROW
  WHEN (
    OLD.collection_counter IS DISTINCT FROM NEW.collection_counter
    AND NEW.collection_counter IS NOT NULL
  )
  EXECUTE FUNCTION public.capture_customer_counter_notification();

DO $realtime$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_publication
    WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'customer_notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime
      ADD TABLE public.customer_notifications;
  END IF;
END;
$realtime$;
