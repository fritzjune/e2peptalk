-- E2 Peptalk schema. Run once in the Supabase SQL editor (or `supabase db push`).

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name text not null,
  ingredient_identity text not null default '',
  category text not null default 'Collection',
  short_description text not null default '',
  description text not null default '',
  specifications text not null default '',
  price_centavos integer check (price_centavos > 0),
  stock integer not null default 0 check (stock >= 0),
  featured boolean not null default false,
  sort_order integer not null default 0,
  art_key text not null default 'tirza',
  image_url text,
  gallery text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  identity_verified boolean not null default false,
  documentation_verified boolean not null default false,
  regulatory_verified boolean not null default false,
  promotion_permitted boolean not null default false,
  purchase_permitted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Purchasing cannot be switched on while any verification is missing.
  constraint purchase_requires_verification check (
    not purchase_permitted
    or (identity_verified and documentation_verified and regulatory_verified and promotion_permitted)
  )
);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

create table public.product_documents (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  kind text not null check (kind in ('guide','coa','manufacturer','other')),
  title text not null,
  path text not null,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  public_token uuid not null unique default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  customer jsonb not null,
  subtotal_centavos integer not null check (subtotal_centavos >= 0),
  shipping_centavos integer not null check (shipping_centavos >= 0),
  total_centavos integer not null check (total_centavos >= 0),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','failed','refunded')),
  fulfillment_status text not null default 'pending'
    check (fulfillment_status in ('pending','processing','shipped','completed','cancelled')),
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  name text not null,
  unit_price_centavos integer not null,
  quantity integer not null check (quantity > 0)
);

create table public.payment_events (
  provider text not null,
  event_id text not null,
  order_id uuid not null references public.orders(id),
  status text not null,
  amount_centavos integer not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);

create table public.site_content (
  id text primary key,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- Creates an order atomically. Re-checks eligibility and price under row locks;
-- nothing sent by the browser is trusted except product ids and quantities.
create function public.place_order(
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
    if not found
      or v_product.status <> 'published'
      or not (v_product.identity_verified and v_product.documentation_verified
              and v_product.regulatory_verified and v_product.promotion_permitted
              and v_product.purchase_permitted)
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

-- Cancelling returns reserved stock; reopening takes it again (and fails if none is left).
create function public.restock_on_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_sign integer;
begin
  if new.fulfillment_status = 'cancelled' and old.fulfillment_status <> 'cancelled' then v_sign := 1;
  elsif old.fulfillment_status = 'cancelled' and new.fulfillment_status <> 'cancelled' then v_sign := -1;
  else return new; end if;
  update products p set stock = p.stock + v_sign * i.quantity
  from order_items i where i.order_id = new.id and i.product_id = p.id;
  return new;
end $$;
create trigger orders_restock after update of fulfillment_status on public.orders
  for each row execute function public.restock_on_cancel();

-- The only way payment_status changes: a signature-verified webhook. Idempotent.
create function public.apply_payment_event(
  p_provider text, p_event text, p_order uuid, p_status text, p_amount integer
) returns text
language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype;
begin
  select * into v_order from orders where id = p_order for update;
  if not found then return 'unknown_order'; end if;
  if p_status = 'paid' and p_amount <> v_order.total_centavos then return 'amount_mismatch'; end if;

  insert into payment_events (provider, event_id, order_id, status, amount_centavos)
  values (p_provider, p_event, p_order, p_status, p_amount) on conflict do nothing;
  if not found then return 'duplicate'; end if;

  -- A late "failed" must not undo a completed payment.
  if v_order.payment_status = 'paid' and p_status <> 'refunded' then return 'ignored'; end if;
  update orders set payment_status = p_status where id = p_order;
  return 'applied';
end $$;

revoke all on function public.place_order(jsonb, jsonb, integer, uuid, boolean) from public, anon, authenticated;
revoke all on function public.apply_payment_event(text, text, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb, integer, uuid, boolean) to service_role;
grant execute on function public.apply_payment_event(text, text, uuid, text, integer) to service_role;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_documents enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_events enable row level security;
alter table public.site_content enable row level security;

create policy own_profile on public.profiles for select using (id = auth.uid() or public.is_admin());

create policy public_products on public.products for select
  using (status = 'published' and promotion_permitted);
create policy admin_products on public.products for all
  using (public.is_admin()) with check (public.is_admin());

create policy public_documents on public.product_documents for select using (
  reviewed and exists (select 1 from public.products p
    where p.id = product_id and p.status = 'published' and p.promotion_permitted));
create policy admin_documents on public.product_documents for all
  using (public.is_admin()) with check (public.is_admin());

create policy own_orders on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy admin_fulfillment on public.orders for update
  using (public.is_admin()) with check (public.is_admin());
create policy own_items on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy admin_events on public.payment_events for select using (public.is_admin());

create policy public_content on public.site_content for select using (true);
create policy admin_content on public.site_content for all
  using (public.is_admin()) with check (public.is_admin());

-- Permissions are set here, not left to the project's "grant API access automatically" option.
-- Even admins cannot hand-edit money or payment status.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select on public.products, public.product_documents, public.site_content to anon, authenticated;
grant insert, update, delete on public.products, public.product_documents, public.site_content to authenticated;
grant select on public.profiles, public.orders, public.order_items, public.payment_events to authenticated;
grant update (fulfillment_status) on public.orders to authenticated;
