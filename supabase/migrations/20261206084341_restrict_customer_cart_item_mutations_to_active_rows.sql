drop policy if exists "Customers can remove from their cart" on public.shopping_cart_items;
create policy "Customers can remove active items from their cart"
  on public.shopping_cart_items
  for delete
  to authenticated
  using (
    status = 'active'
    and exists (
      select 1
      from public.shopping_sessions s
      where s.id = shopping_cart_items.shopping_session_id
        and s.customer_id = auth.uid()
        and s.status = 'active'
    )
  );

drop policy if exists "Customers can update their cart" on public.shopping_cart_items;
create policy "Customers can update active items in their cart"
  on public.shopping_cart_items
  for update
  to authenticated
  using (
    status = 'active'
    and exists (
      select 1
      from public.shopping_sessions s
      where s.id = shopping_cart_items.shopping_session_id
        and s.customer_id = auth.uid()
        and s.status = 'active'
    )
  )
  with check (
    status = 'active'
    and exists (
      select 1
      from public.shopping_sessions s
      where s.id = shopping_cart_items.shopping_session_id
        and s.customer_id = auth.uid()
        and s.status = 'active'
    )
  );
