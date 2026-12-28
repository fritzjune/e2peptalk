-- Product category, the four sale statuses, and the facts needed to show a product is what it claims to be.
-- Run after 0001, 0002 and seed.sql. Every existing product starts as 'pending', so nothing becomes purchasable.

alter table public.products
  add column sale_status text not null default 'pending'
    check (sale_status in ('approved','pending','restricted','unavailable')),
  add column product_class text not null default 'unclassified'
    check (product_class in ('unclassified','cosmetic','supplement','merchandise','prescription','injectable','research')),
  add column net_content text not null default '',
  add column packaging text not null default '',
  add column manufacturer text not null default '',
  add column fda_reference text not null default '',
  add column intended_use text not null default '',
  add column ingredient_highlights text not null default '',
  add column warnings text not null default '';

-- 'approved' is impossible without the evidence. Mirrors missingRequirements() in src/lib/eligibility.ts.
alter table public.products add constraint approval_requires_evidence check (
  sale_status <> 'approved' or (
    identity_verified and documentation_verified and regulatory_verified and promotion_permitted
    and product_class in ('cosmetic','supplement','merchandise')
    and btrim(manufacturer) <> '' and btrim(net_content) <> ''
    and (product_class = 'merchandise' or btrim(fda_reference) <> '')
  )
);

-- Tirzepatide is a prescription medicine and retatrutide is investigational.
update public.products set sale_status = 'restricted', product_class = 'prescription' where slug in ('tirza','tz-30','tz-60','semaglutide-15mg');
update public.products set sale_status = 'restricted', product_class = 'research' where slug = 'rete';

drop policy public_products on public.products;
create policy public_products on public.products for select
  using (status = 'published' and promotion_permitted and sale_status <> 'unavailable');

-- Same function as 0001, now also requiring sale_status = 'approved'.
create or replace function public.place_order(
  p_customer jsonb, p_lines jsonb, p_shipping integer, p_user uuid, p_test boolean
) returns table (order_id uuid, token uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_line record;
  v_product public.products%rowtype;
  v_order public.orders%rowtype;
  v_subtotal integer := 0;
begin
  if jsonb_array_length(p_lines) = 0 then raise exception 'EMPTY_CART'; end if;

  insert into orders (user_id, customer, subtotal_centavos, shipping_centavos, total_centavos, is_test)
  values (p_user, p_customer, 0, p_shipping, p_shipping, p_test) returning * into v_order;

  for v_line in
    select (l->>'productId')::uuid as product_id, sum((l->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_lines) l group by 1 order by 1
  loop
    select * into v_product from products where id = v_line.product_id for update;
    -- approval_requires_evidence guarantees the verification flags whenever sale_status is 'approved'.
    if not found
      or v_product.status <> 'published'
      or v_product.sale_status <> 'approved'
      or not v_product.purchase_permitted
      or v_product.price_centavos is null
    then raise exception 'INELIGIBLE:%', v_line.product_id; end if;
    if v_line.quantity < 1 or v_line.quantity > v_product.stock
    then raise exception 'STOCK:%', v_line.product_id; end if;

    update products set stock = stock - v_line.quantity where id = v_product.id;
    insert into order_items (order_id, product_id, name, unit_price_centavos, quantity)
    values (v_order.id, v_product.id, v_product.display_name, v_product.price_centavos, v_line.quantity);
    v_subtotal := v_subtotal + v_product.price_centavos * v_line.quantity;
  end loop;

  update orders set subtotal_centavos = v_subtotal, total_centavos = v_subtotal + p_shipping
  where id = v_order.id;
  return query select v_order.id, v_order.public_token;
end $$;
