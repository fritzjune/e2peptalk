-- Variants, customers, order references, status history, notification logs and duplicate protection.
-- Run after 0003_sale_status.sql.

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null check (btrim(label) <> ''),
  price_centavos integer check (price_centavos > 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  sort_order integer not null default 0
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text not null,
  email text not null default '',
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.new_order_reference() returns text language sql volatile as $$
  select 'E2-' || to_char(now() at time zone 'Asia/Manila', 'YYMMDD') || '-'
    || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
$$;

alter table public.orders
  add column reference text not null unique default public.new_order_reference(),
  add column customer_id uuid references public.customers(id),
  add column idempotency_key uuid unique,
  add column payment_method text not null default 'manual',
  drop constraint orders_payment_status_check,
  drop constraint orders_fulfillment_status_check,
  add constraint orders_payment_status_check
    check (payment_status in ('unpaid','awaiting_verification','paid','failed','refunded')),
  add constraint orders_fulfillment_status_check
    check (fulfillment_status in ('pending','confirmed','processing','shipped','completed','cancelled'));

alter table public.order_items
  add column variant_id uuid references public.product_variants(id),
  add column variant_label text not null default '';

create table public.order_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null check (kind in ('created','status','payment','note')),
  old_value text not null default '',
  new_value text not null default '',
  note text not null default '',
  actor uuid,
  created_at timestamptz not null default now()
);

create table public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  channel text not null default 'telegram',
  event text not null,
  message text not null,
  status text not null check (status in ('sending','sent','failed','not_configured')),
  error text not null default '',
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- History is written by the database, so no code path can change a status silently.
create function public.log_order_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into order_history (order_id, kind, new_value, actor) values (new.id, 'created', new.fulfillment_status, auth.uid());
    return new;
  end if;
  if new.fulfillment_status <> old.fulfillment_status then
    insert into order_history (order_id, kind, old_value, new_value, actor)
    values (new.id, 'status', old.fulfillment_status, new.fulfillment_status, auth.uid());
  end if;
  if new.payment_status <> old.payment_status then
    insert into order_history (order_id, kind, old_value, new_value, actor)
    values (new.id, 'payment', old.payment_status, new.payment_status, auth.uid());
  end if;
  return new;
end $$;
create trigger orders_history after insert or update on public.orders
  for each row execute function public.log_order_change();

-- Cancelling returns stock to the variant or product it came from.
create or replace function public.restock_on_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_sign integer;
begin
  if new.fulfillment_status = 'cancelled' and old.fulfillment_status <> 'cancelled' then v_sign := 1;
  elsif old.fulfillment_status = 'cancelled' and new.fulfillment_status <> 'cancelled' then v_sign := -1;
  else return new; end if;
  update product_variants v set stock = v.stock + v_sign * i.quantity
  from order_items i where i.order_id = new.id and i.variant_id = v.id;
  update products p set stock = p.stock + v_sign * i.quantity
  from order_items i where i.order_id = new.id and i.variant_id is null and i.product_id = p.id;
  return new;
end $$;

drop function public.place_order(jsonb, jsonb, integer, uuid, boolean);

-- One transaction: re-checks eligibility, price and stock under row locks. The browser sends only ids and quantities.
create function public.place_order(
  p_customer jsonb, p_lines jsonb, p_shipping integer, p_user uuid, p_test boolean,
  p_key uuid default null, p_method text default 'manual'
) returns table (order_id uuid, token uuid, reference text, created boolean)
language plpgsql security definer set search_path = public as $$
declare
  v_line record;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_order public.orders%rowtype;
  v_customer uuid;
  v_price integer;
  v_stock integer;
  v_label text;
  v_subtotal integer := 0;
begin
  if p_key is not null then
    -- Serialises repeats of the same submission, so the second one finds the first.
    perform pg_advisory_xact_lock(hashtext(p_key::text));
    select * into v_order from orders o where o.idempotency_key = p_key;
    if found then return query select v_order.id, v_order.public_token, v_order.reference, false; return; end if;
  end if;
  if jsonb_array_length(p_lines) = 0 then raise exception 'EMPTY_CART'; end if;

  insert into customers as c (phone, name, email, user_id)
  values (p_customer->>'phone', p_customer->>'name', coalesce(p_customer->>'email', ''), p_user)
  on conflict (phone) do update set name = excluded.name,
    email = case when excluded.email = '' then c.email else excluded.email end,
    user_id = coalesce(excluded.user_id, c.user_id), updated_at = now()
  returning c.id into v_customer;

  insert into orders (user_id, customer_id, customer, subtotal_centavos, shipping_centavos, total_centavos, is_test, idempotency_key, payment_method)
  values (p_user, v_customer, p_customer, 0, p_shipping, p_shipping, p_test, p_key, p_method) returning * into v_order;

  for v_line in
    select (l->>'productId')::uuid as product_id, nullif(l->>'variantId', '')::uuid as variant_id,
           sum((l->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_lines) l group by 1, 2 order by 1, 2
  loop
    select * into v_product from products where id = v_line.product_id for update;
    if not found
      or v_product.status <> 'published'
      or v_product.sale_status <> 'approved'
      or not v_product.purchase_permitted
    then raise exception 'INELIGIBLE:%', v_line.product_id; end if;

    if v_line.variant_id is null then
      if exists (select 1 from product_variants pv where pv.product_id = v_product.id and pv.active)
      then raise exception 'INELIGIBLE:%', v_line.product_id; end if;
      v_price := v_product.price_centavos; v_stock := v_product.stock; v_label := '';
    else
      select * into v_variant from product_variants pv
      where pv.id = v_line.variant_id and pv.product_id = v_product.id and pv.active for update;
      if not found then raise exception 'INELIGIBLE:%', v_line.product_id; end if;
      v_price := v_variant.price_centavos; v_stock := v_variant.stock; v_label := v_variant.label;
    end if;

    if v_price is null then raise exception 'INELIGIBLE:%', v_line.product_id; end if;
    if v_line.quantity < 1 or v_line.quantity > v_stock then raise exception 'STOCK:%', v_line.product_id; end if;

    if v_line.variant_id is null then update products set stock = stock - v_line.quantity where id = v_product.id;
    else update product_variants set stock = stock - v_line.quantity where id = v_line.variant_id; end if;

    insert into order_items (order_id, product_id, variant_id, variant_label, name, unit_price_centavos, quantity)
    values (v_order.id, v_product.id, v_line.variant_id, v_label, v_product.display_name, v_price, v_line.quantity);
    v_subtotal := v_subtotal + v_price * v_line.quantity;
  end loop;

  update orders set subtotal_centavos = v_subtotal, total_centavos = v_subtotal + p_shipping where id = v_order.id;
  return query select v_order.id, v_order.public_token, v_order.reference, true;
end $$;

-- The only way an administrator changes an order.
create function public.admin_update_order(p_order uuid, p_status text default null, p_payment text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_old public.orders%rowtype; v_new public.orders%rowtype;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  select * into v_old from orders where id = p_order for update;
  if not found then raise exception 'UNKNOWN_ORDER'; end if;
  update orders set
    fulfillment_status = coalesce(nullif(p_status, ''), fulfillment_status),
    payment_status = coalesce(nullif(p_payment, ''), payment_status)
  where id = p_order returning * into v_new;
  if v_new.payment_status <> v_old.payment_status then
    insert into payment_events (provider, event_id, order_id, status, amount_centavos)
    values ('manual', gen_random_uuid()::text, p_order, v_new.payment_status, v_new.total_centavos);
  end if;
  if btrim(coalesce(p_note, '')) <> '' then
    insert into order_history (order_id, kind, note, actor) values (p_order, 'note', btrim(p_note), auth.uid());
  end if;
  return jsonb_build_object('status', v_new.fulfillment_status <> v_old.fulfillment_status,
                            'payment', v_new.payment_status <> v_old.payment_status);
end $$;

revoke all on function public.place_order(jsonb, jsonb, integer, uuid, boolean, uuid, text) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb, integer, uuid, boolean, uuid, text) to service_role;
revoke all on function public.admin_update_order(uuid, text, text, text) from public, anon;
grant execute on function public.admin_update_order(uuid, text, text, text) to authenticated;
revoke update (fulfillment_status) on public.orders from authenticated;

alter table public.product_variants enable row level security;
alter table public.customers enable row level security;
alter table public.order_history enable row level security;
alter table public.notification_logs enable row level security;

create policy public_variants on public.product_variants for select using (
  active and exists (select 1 from public.products p
    where p.id = product_id and p.status = 'published' and p.promotion_permitted and p.sale_status <> 'unavailable'));
create policy admin_variants on public.product_variants for all using (public.is_admin()) with check (public.is_admin());
create policy admin_customers on public.customers for select using (public.is_admin());
create policy admin_history on public.order_history for select using (public.is_admin());
create policy admin_notifications on public.notification_logs for select using (public.is_admin());

revoke all on public.product_variants, public.customers, public.order_history, public.notification_logs from anon, authenticated;
grant all on public.product_variants, public.customers, public.order_history, public.notification_logs to service_role;
grant select on public.product_variants to anon, authenticated;
grant insert, update, delete on public.product_variants to authenticated;
grant select on public.customers, public.order_history, public.notification_logs to authenticated;
