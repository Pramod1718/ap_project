-- Merge overlapping SELECT policies without changing their access predicates.
drop policy if exists "Staff can view cart items" on public.cart_items;
alter policy "Customers can view their own cart items" on public.cart_items
using (
  exists (
    select 1 from public.carts c
    join public.shopping_sessions s on s.id = c.shopping_session_id
    where c.id = cart_items.cart_id and s.customer_id = (select auth.uid())
  ) or (select public.is_staff_or_admin())
);

drop policy if exists "Staff can view carts" on public.carts;
alter policy "Customers can view their own carts" on public.carts
using (
  exists (
    select 1 from public.shopping_sessions s
    where s.id = carts.shopping_session_id and s.customer_id = (select auth.uid())
  ) or (select public.is_staff_or_admin())
);

drop policy if exists "Staff can view customer profiles" on public.profiles;
alter policy "Users can view their own profile" on public.profiles
using (id = (select auth.uid()) or (select public.is_staff_or_admin()));

drop policy if exists "Staff can view shopping sessions" on public.shopping_sessions;
alter policy "Customers can view their own sessions" on public.shopping_sessions
using (customer_id = (select auth.uid()) or (select public.is_staff_or_admin()));

drop policy if exists "Admins can read all duty members" on public.staff_assignment_members;
alter policy "Staff can read own duty assignments" on public.staff_assignment_members
using (
  staff_id = (select auth.uid())
  or (
    (select auth.jwt() ->> 'aal') = 'aal2'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
);

drop policy if exists "Staff can view department tasks and assigned tasks" on public.staff_tasks;
alter policy "Customers can view their own tasks" on public.staff_tasks
using (
  customer_id = (select auth.uid())
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (
        (p.role = 'admin' and (select auth.jwt() ->> 'aal') = 'aal2')
        or (
          p.role = 'staff'
          and (
            staff_tasks.assigned_staff_id = (select auth.uid())
            or (
              staff_tasks.status = 'pending'
              and staff_tasks.assigned_staff_id is null
              and exists (
                select 1 from public.staff_departments sd
                where sd.staff_id = (select auth.uid())
                  and sd.department_id = staff_tasks.department_id
              )
            )
          )
        )
      )
  )
);

-- Wrap auth lookups in scalar SELECTs so PostgreSQL can evaluate them once per statement.
alter policy "Customers can add items to their own carts" on public.cart_items
with check (exists (
  select 1 from public.carts c
  join public.shopping_sessions s on s.id = c.shopping_session_id
  where c.id = cart_items.cart_id
    and s.customer_id = (select auth.uid()) and s.status = 'active'
));
alter policy "Customers can remove items from their own carts" on public.cart_items
using (exists (
  select 1 from public.carts c
  join public.shopping_sessions s on s.id = c.shopping_session_id
  where c.id = cart_items.cart_id
    and s.customer_id = (select auth.uid()) and s.status = 'active'
));
alter policy "Customers can update their own cart items" on public.cart_items
using (exists (
  select 1 from public.carts c
  join public.shopping_sessions s on s.id = c.shopping_session_id
  where c.id = cart_items.cart_id
    and s.customer_id = (select auth.uid()) and s.status = 'active'
))
with check (exists (
  select 1 from public.carts c
  join public.shopping_sessions s on s.id = c.shopping_session_id
  where c.id = cart_items.cart_id
    and s.customer_id = (select auth.uid()) and s.status = 'active'
));
alter policy "Customers can add to their cart" on public.shopping_cart_items
with check (exists (
  select 1 from public.shopping_sessions s
  where s.id = shopping_cart_items.shopping_session_id
    and s.customer_id = (select auth.uid()) and s.status = 'active'
));
alter policy "Customers can remove active items from their cart" on public.shopping_cart_items
using (
  status = 'active' and exists (
    select 1 from public.shopping_sessions s
    where s.id = shopping_cart_items.shopping_session_id
      and s.customer_id = (select auth.uid()) and s.status = 'active'
  )
);
alter policy "Customers can update active items in their cart" on public.shopping_cart_items
using (
  status = 'active' and exists (
    select 1 from public.shopping_sessions s
    where s.id = shopping_cart_items.shopping_session_id
      and s.customer_id = (select auth.uid()) and s.status = 'active'
  )
)
with check (
  status = 'active' and exists (
    select 1 from public.shopping_sessions s
    where s.id = shopping_cart_items.shopping_session_id
      and s.customer_id = (select auth.uid()) and s.status = 'active'
  )
);
alter policy "Customers can view their cart" on public.shopping_cart_items
using (exists (
  select 1 from public.shopping_sessions s
  where s.id = shopping_cart_items.shopping_session_id
    and s.customer_id = (select auth.uid())
));
alter policy "Customers can create their own carts" on public.carts
with check (exists (
  select 1 from public.shopping_sessions s
  where s.id = carts.shopping_session_id
    and s.customer_id = (select auth.uid()) and s.status = 'active'
));
alter policy "Customers can create their own sessions" on public.shopping_sessions
with check (customer_id = (select auth.uid()));
alter policy "Customers can request their own department tasks" on public.staff_tasks
with check (
  customer_id = (select auth.uid()) and status = 'pending'
  and assigned_staff_id is null and department_id is not null
  and exists (
    select 1 from public.cart_items ci
    join public.carts c on c.id = ci.cart_id
    join public.shopping_sessions s on s.id = c.shopping_session_id
    join public.inventory i on i.product_id = ci.product_id
    where ci.id = staff_tasks.cart_item_id
      and s.customer_id = (select auth.uid())
      and s.status = 'active' and c.status = 'active'
      and i.department_id = staff_tasks.department_id
  )
);
alter policy "Admins can delete GST rates" on public.gst_rates
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (select 1 from public.profiles
    where profiles.id = (select auth.uid()) and profiles.role = 'admin')
);
alter policy "Admins can insert GST rates" on public.gst_rates
with check (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (select 1 from public.profiles
    where profiles.id = (select auth.uid()) and profiles.role = 'admin')
);
alter policy "Admins can update GST rates" on public.gst_rates
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (select 1 from public.profiles
    where profiles.id = (select auth.uid()) and profiles.role = 'admin')
)
with check (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (select 1 from public.profiles
    where profiles.id = (select auth.uid()) and profiles.role = 'admin')
);
alter policy "Users can create customer profiles" on public.profiles
with check (id = (select auth.uid()) and role = 'customer');
alter policy "Customers can view their own bills" on public.bills
using (
  customer_id = (select auth.uid())
  or (
    (select auth.jwt() ->> 'aal') = 'aal2'
    and exists (select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  )
);
alter policy "Customers can view their own bill items" on public.bill_items
using (exists (
  select 1 from public.bills b where b.id = bill_items.bill_id
  and (
    b.customer_id = (select auth.uid())
    or (
      (select auth.jwt() ->> 'aal') = 'aal2'
      and exists (select 1 from public.profiles
        where profiles.id = (select auth.uid()) and profiles.role = 'admin')
    )
  )
));
alter policy "Customers can view their own payments" on public.payments
using (exists (
  select 1 from public.bills b where b.id = payments.bill_id
  and (
    b.customer_id = (select auth.uid())
    or (
      (select auth.jwt() ->> 'aal') = 'aal2'
      and exists (select 1 from public.profiles
        where profiles.id = (select auth.uid()) and profiles.role = 'admin')
    )
  )
));
alter policy "Admins can read duty history" on public.staff_assignment_history
using (
  exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin')
  and (select auth.jwt() ->> 'aal') = 'aal2'
);
alter policy "Admins can read duty assignments" on public.staff_assignments
using (
  exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin')
  and (select auth.jwt() ->> 'aal') = 'aal2'
);
alter policy "Staff can view their own departments" on public.staff_departments
using (
  staff_id = (select auth.uid())
  or (
    (select auth.jwt() ->> 'aal') = 'aal2'
    and exists (select 1 from public.profiles
      where profiles.id = (select auth.uid()) and profiles.role = 'admin')
  )
);
