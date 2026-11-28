-- Cart and customer order functions. Order creation runs in a single function call (one transaction).
set search_path = pn;

-- true when every file referenced in selections belongs to the customer
create or replace function files_owned(p_user_id bigint, p_selections jsonb) returns boolean language sql stable as $$
    select not exists (
        select 1 from jsonb_array_elements(coalesce(p_selections, '[]')) e
        where e->>'file_id' is not null
          and not exists (select 1 from uploaded_files f where f.file_id = (e->>'file_id')::bigint and f.customer_id = p_user_id))
$$;

create or replace function cart_id_for(p_user_id bigint) returns bigint language plpgsql as $$
declare v bigint;
begin
    select cart_id into v from carts where customer_id = p_user_id;
    if v is null then insert into carts (customer_id) values (p_user_id) returning cart_id into v; end if;
    return v;
end $$;

create or replace function fn_cart_get(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_cart bigint := cart_id_for(p_user_id); v_items jsonb := '[]'; v_sub numeric := 0; v_bad boolean := false;
    r record; c jsonb; v_line numeric; v_coupon text; cev jsonb; v_disc numeric := 0; v_cj jsonb := null;
begin
    for r in select ci.*, p.name, p.slug, p.unit_label, p.min_quantity, p.quantity_step,
                    (select image_url from product_images i where i.product_id = p.product_id order by is_primary desc, sort_order limit 1) as image_url
             from cart_items ci join products p on p.product_id = ci.product_id where ci.cart_id = v_cart order by ci.cart_item_id loop
        c := calc_price(r.product_id, r.quantity, r.selections);
        v_line := case when (c->>'valid')::boolean then (c->>'line_total')::numeric else 0 end;
        if not (c->>'valid')::boolean then v_bad := true; end if;
        v_sub := v_sub + v_line;
        v_items := v_items || jsonb_build_object('cart_item_id', r.cart_item_id, 'product_id', r.product_id, 'product_name', r.name, 'slug', r.slug,
            'image_url', coalesce((select ov.image_url from product_option_values ov where ov.image_url is not null and ov.value_id in (select (e->>'value_id')::bigint from jsonb_array_elements(r.selections) e where e->>'value_id' is not null) limit 1), r.image_url),
            'is_matrix', exists (select 1 from product_options po where po.product_id = r.product_id and po.input_type = 'matrix'), 'quantity', r.quantity, 'unit_label', r.unit_label, 'min_quantity', r.min_quantity, 'quantity_step', r.quantity_step, 'selections', r.selections,
            'unit_price', c->'unit_price', 'line_total', v_line, 'customizations', coalesce(c->'customizations', '[]'),
            'error', case when (c->>'valid')::boolean then null else c->>'error' end);
    end loop;
    select coupon_code into v_coupon from carts where cart_id = v_cart;
    if v_coupon is not null then
        cev := coupon_eval(p_user_id, v_coupon, v_sub);
        if (cev->>'valid')::boolean then v_disc := (cev->>'discount')::numeric; v_cj := jsonb_build_object('code', cev->>'code', 'discount', v_disc, 'description', cev->>'description');
        else v_cj := jsonb_build_object('code', v_coupon, 'discount', 0, 'error', cev->>'error'); end if;
    end if;
    return ok(jsonb_build_object('items', v_items, 'item_count', jsonb_array_length(v_items), 'has_errors', v_bad, 'totals', calc_totals(v_sub, v_disc), 'coupon', v_cj,
        'offers', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'description', description) order by coupon_id) from coupons
                            where is_active and (ends_at is null or ends_at > now()) and (starts_at is null or starts_at <= now()) and (usage_limit is null or used_count < usage_limit)), '[]')));
end $$;

-- payload: product_id, quantity, selections[]
create or replace function fn_cart_add(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare c jsonb;
begin
    c := calc_price((p_payload->>'product_id')::bigint, (p_payload->>'quantity')::int, p_payload->'selections');
    if not (c->>'valid')::boolean then return err(3, c->>'error'); end if;
    if not files_owned(p_user_id, p_payload->'selections') then return err(3, 'Invalid artwork file.'); end if;
    insert into cart_items (cart_id, product_id, quantity, selections)
    values (cart_id_for(p_user_id), (p_payload->>'product_id')::bigint, (c->>'quantity')::int, coalesce(p_payload->'selections', '[]'));
    update carts set updated_at = now() where customer_id = p_user_id;
    return fn_cart_get(p_user_id, null);
end $$;

-- payload: cart_item_id, quantity
create or replace function fn_cart_update(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare ci cart_items%rowtype; c jsonb;
begin
    select i.* into ci from cart_items i join carts k on k.cart_id = i.cart_id
    where i.cart_item_id = (p_payload->>'cart_item_id')::bigint and k.customer_id = p_user_id;
    if not found then return err(4, 'Cart item not found.'); end if;
    if exists (select 1 from product_options where product_id = ci.product_id and input_type = 'matrix') then
        return err(3, 'To change sizes, remove this item and add it again.');
    end if;
    c := calc_price(ci.product_id, (p_payload->>'quantity')::int, ci.selections);
    if not (c->>'valid')::boolean then return err(3, c->>'error'); end if;
    update cart_items set quantity = (p_payload->>'quantity')::int, updated_at = now() where cart_item_id = ci.cart_item_id;
    return fn_cart_get(p_user_id, null);
end $$;

create or replace function fn_cart_remove(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    delete from cart_items i using carts k
    where k.cart_id = i.cart_id and k.customer_id = p_user_id and i.cart_item_id = (p_payload->>'cart_item_id')::bigint;
    if not found then return err(4, 'Cart item not found.'); end if;
    return fn_cart_get(p_user_id, null);
end $$;

create or replace function fn_cart_clear(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    delete from cart_items where cart_id = (select cart_id from carts where customer_id = p_user_id);
    update carts set coupon_code = null where customer_id = p_user_id;
    return fn_cart_get(p_user_id, null);
end $$;

-- Shared order JSON builder. p_admin includes admin notes and customer ids.
create or replace function order_json(p_order_id bigint, p_admin boolean) returns jsonb language sql stable as $$
    select (to_jsonb(o) - case when p_admin then '' else 'admin_notes' end) || jsonb_build_object(
        'items', coalesce((select jsonb_agg(jsonb_build_object('order_item_id', i.order_item_id, 'product_id', i.product_id, 'product_name', i.product_name,
                'quantity', i.quantity, 'unit_price', i.unit_price, 'line_total', i.line_total,
                'customizations', coalesce((select jsonb_agg(jsonb_build_object('option_name', z.option_name, 'value_label', z.value_label,
                        'price_adjust', z.price_adjust, 'price_mode', z.price_mode, 'file_id', z.file_id) order by z.customization_id)
                    from order_item_customizations z where z.order_item_id = i.order_item_id), '[]')) order by i.order_item_id)
            from order_items i where i.order_id = o.order_id), '[]'),
        'history', coalesce((select jsonb_agg(jsonb_build_object('status', h.status, 'note', h.note, 'changed_by_type', h.changed_by_type, 'changed_at', h.changed_at) order by h.changed_at, h.history_id)
            from order_status_history h where h.order_id = o.order_id), '[]'),
        'payments', coalesce((select jsonb_agg(jsonb_build_object('payment_id', y.payment_id, 'method', y.method, 'amount', y.amount, 'status', y.status, 'reference', y.reference, 'created_at', y.created_at) order by y.payment_id)
            from payments y where y.order_id = o.order_id), '[]'))
    from orders o where o.order_id = p_order_id
$$;

-- payload: shipping_address{}, billing_address{}? (defaults to shipping), payment_method, customer_note
create or replace function fn_order_create(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare
    cust customers%rowtype; v_cart bigint; r record; c jsonb; v_sub numeric := 0; t jsonb; v_oid bigint; v_item bigint; z jsonb;
    v_ship jsonb := p_payload->'shipping_address'; v_bill jsonb := coalesce(p_payload->'billing_address', p_payload->'shipping_address');
    v_method text := coalesce(p_payload->>'payment_method', 'COD'); v_lines jsonb := '[]'; v_count int := 0; v_coupon text; cev jsonb; v_disc numeric := 0;
begin
    select * into cust from customers where customer_id = p_user_id for update;   -- serialises concurrent checkouts per customer
    if not found or not cust.is_active then return err(6, 'Account not available.'); end if;
    if v_ship is null then return err(3, 'Delivery address is required.'); end if;
    if v_method not in ('COD', 'UPI', 'Bank Transfer', 'Online') then return err(3, 'Invalid payment method.'); end if;
    select cart_id into v_cart from carts where customer_id = p_user_id;
    for r in select * from cart_items where cart_id = v_cart order by cart_item_id loop
        c := calc_price(r.product_id, r.quantity, r.selections);
        if not (c->>'valid')::boolean then return err(3, c->>'error'); end if;
        if not files_owned(p_user_id, r.selections) then return err(3, 'Invalid artwork file in cart.'); end if;
        v_sub := v_sub + (c->>'line_total')::numeric;
        v_lines := v_lines || jsonb_build_object('product_id', r.product_id, 'quantity', r.quantity, 'calc', c);
        v_count := v_count + 1;
    end loop;
    if v_count = 0 then return err(3, 'Your cart is empty.'); end if;
    select coupon_code into v_coupon from carts where cart_id = v_cart;
    if v_coupon is not null then
        cev := coupon_eval(p_user_id, v_coupon, v_sub);
        if (cev->>'valid')::boolean then v_disc := (cev->>'discount')::numeric; update coupons set used_count = used_count + 1 where upper(code) = upper(v_coupon); else v_coupon := null; end if;
    end if;
    t := calc_totals(v_sub, v_disc);

    insert into orders (order_number, customer_id, customer_name, customer_mobile, customer_email, payment_method, subtotal, tax_percent,
        tax_amount, delivery_charge, discount_amount, coupon_code, total_amount, shipping_address, billing_address, customer_note)
    values ('PN' || to_char(now(), 'YYMMDD') || lpad(nextval('order_no_seq')::text, 5, '0'), p_user_id,
        coalesce(cust.full_name, v_ship->>'full_name'), coalesce(cust.mobile, v_ship->>'mobile'), cust.email, v_method, v_sub,
        (t->>'tax_percent')::numeric, (t->>'tax_amount')::numeric, (t->>'delivery_charge')::numeric, v_disc, case when v_disc > 0 then v_coupon end, (t->>'total_amount')::numeric,
        v_ship, v_bill, nullif(trim(p_payload->>'customer_note'), ''))
    returning order_id into v_oid;

    for z in select * from jsonb_array_elements(v_lines) loop
        insert into order_items (order_id, product_id, product_name, quantity, unit_price, line_total)
        values (v_oid, (z->>'product_id')::bigint, (select name from products where product_id = (z->>'product_id')::bigint),
                (z->>'quantity')::int, (z->'calc'->>'unit_price')::numeric, (z->'calc'->>'line_total')::numeric)
        returning order_item_id into v_item;
        insert into order_item_customizations (order_item_id, option_name, value_label, price_adjust, price_mode, file_id)
        select v_item, e->>'option_name', e->>'value_label', (e->>'price_adjust')::numeric, e->>'price_mode', (e->>'file_id')::bigint
        from jsonb_array_elements(z->'calc'->'customizations') e;
        update uploaded_files set order_item_id = v_item
        where file_id in (select (e->>'file_id')::bigint from jsonb_array_elements(z->'calc'->'customizations') e where e->>'file_id' is not null);
        update products set popularity = popularity + 1 where product_id = (z->>'product_id')::bigint;
    end loop;

    insert into payments (order_id, method, amount, status) values (v_oid, v_method, (t->>'total_amount')::numeric, 'Pending');
    insert into order_status_history (order_id, status, note, changed_by_type) values (v_oid, 'Pending', 'Order placed by customer', 'Customer');
    delete from cart_items where cart_id = v_cart;
    update carts set coupon_code = null where cart_id = v_cart;
    return ok(order_json(v_oid, false));
end $$;

-- payload: page, page_size
create or replace function fn_order_list(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_page int := greatest(coalesce((p_payload->>'page')::int, 1), 1); v_size int := least(greatest(coalesce((p_payload->>'page_size')::int, 10), 1), 50);
begin
    return ok(jsonb_build_object('page', v_page, 'page_size', v_size,
        'total_count', (select count(*) from orders where customer_id = p_user_id),
        'items', coalesce((select jsonb_agg(jsonb_build_object('order_id', o.order_id, 'order_number', o.order_number, 'status', o.status,
                'payment_status', o.payment_status, 'total_amount', o.total_amount, 'created_at', o.created_at,
                'item_count', (select count(*) from order_items i where i.order_id = o.order_id),
                'summary', (select string_agg(i.product_name || ' x ' || i.quantity, ', ' order by i.order_item_id) from order_items i where i.order_id = o.order_id)) order by o.created_at desc)
            from (select * from orders where customer_id = p_user_id order by created_at desc offset (v_page - 1) * v_size limit v_size) o), '[]')));
end $$;

-- payload: order_id
create or replace function fn_order_get(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_id bigint;
begin
    select order_id into v_id from orders where order_id = (p_payload->>'order_id')::bigint and customer_id = p_user_id;
    if v_id is null then return err(4, 'Order not found.'); end if;
    return ok(order_json(v_id, false));
end $$;

-- payload: order_id. Lightweight tracking: status timeline only.
create or replace function fn_order_track(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare o orders%rowtype;
begin
    select * into o from orders where order_id = (p_payload->>'order_id')::bigint and customer_id = p_user_id;
    if not found then return err(4, 'Order not found.'); end if;
    return ok(jsonb_build_object('order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status,
        'history', coalesce((select jsonb_agg(jsonb_build_object('status', h.status, 'note', h.note, 'changed_at', h.changed_at) order by h.changed_at, h.history_id)
            from order_status_history h where h.order_id = o.order_id), '[]')));
end $$;

-- Prices a list of items without an account (guest cart). payload: items[{product_id, quantity, selections[]}]
create or replace function fn_cart_quote(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare it jsonb; c jsonb; p products%rowtype; v_items jsonb := '[]'; v_sub numeric := 0; v_bad boolean := false; v_line numeric; n int := 0; v_ok boolean;
begin
    for it in select * from jsonb_array_elements(coalesce(p_payload->'items', '[]')) loop
        n := n + 1;
        select * into p from products where product_id = (it->>'product_id')::bigint and is_active;
        if not found then
            v_bad := true;
            v_items := v_items || jsonb_build_object('cart_item_id', n, 'product_id', (it->>'product_id')::bigint, 'product_name', 'Unavailable product', 'slug', '', 'quantity', coalesce((it->>'quantity')::int, 0),
                'unit_label', 'pcs', 'min_quantity', 1, 'quantity_step', 1, 'is_matrix', false, 'unit_price', 0, 'line_total', 0, 'customizations', '[]'::jsonb, 'error', 'This product is no longer available.');
            continue;
        end if;
        c := calc_price(p.product_id, (it->>'quantity')::int, it->'selections');
        v_ok := (c->>'valid')::boolean; v_line := case when v_ok then (c->>'line_total')::numeric else 0 end;
        if not v_ok then v_bad := true; end if;
        v_sub := v_sub + v_line;
        v_items := v_items || jsonb_build_object('cart_item_id', n, 'product_id', p.product_id, 'product_name', p.name, 'slug', p.slug,
            'image_url', coalesce((select ov.image_url from product_option_values ov where ov.image_url is not null and ov.value_id in (select (x->>'value_id')::bigint from jsonb_array_elements(coalesce(it->'selections', '[]')) x where x->>'value_id' is not null) limit 1),
                                  (select i.image_url from product_images i where i.product_id = p.product_id order by is_primary desc, sort_order limit 1)),
            'quantity', coalesce((c->>'quantity')::int, (it->>'quantity')::int), 'unit_label', p.unit_label, 'min_quantity', p.min_quantity, 'quantity_step', p.quantity_step,
            'is_matrix', exists (select 1 from product_options po where po.product_id = p.product_id and po.input_type = 'matrix'),
            'unit_price', c->'unit_price', 'line_total', v_line, 'customizations', coalesce(c->'customizations', '[]'::jsonb), 'error', case when v_ok then null else c->>'error' end);
    end loop;
    return ok(jsonb_build_object('items', v_items, 'item_count', jsonb_array_length(v_items), 'has_errors', v_bad, 'totals', calc_totals(v_sub, 0), 'coupon', null, 'offers', '[]'::jsonb));
end $$;
