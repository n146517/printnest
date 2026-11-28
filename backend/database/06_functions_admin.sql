-- Admin functions. Authorization (Admin role) is enforced by the API layer; p_user_id is the admin id.
set search_path = pn;

create or replace function slugify(p text) returns text language sql immutable as $$
    select trim(both '-' from regexp_replace(lower(p), '[^a-z0-9]+', '-', 'g'))
$$;

create or replace function fn_admin_dashboard(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as $$
    select ok(jsonb_build_object(
        'total_customers', (select count(*) from customers),
        'total_products', (select count(*) from products where is_active),
        'total_categories', (select count(*) from categories),
        'total_orders', (select count(*) from orders),
        'pending_orders', (select count(*) from orders where status = 'Pending'),
        'processing_orders', (select count(*) from orders where status in ('Confirmed', 'Processing', 'Printing', 'Ready for Dispatch', 'Shipped')),
        'completed_orders', (select count(*) from orders where status = 'Delivered'),
        'cancelled_orders', (select count(*) from orders where status = 'Cancelled'),
        'total_revenue', (select coalesce(sum(total_amount), 0) from orders where status <> 'Cancelled'),
        'paid_revenue', (select coalesce(sum(total_amount), 0) from orders where payment_status = 'Paid'),
        'revenue_30_days', (select coalesce(sum(total_amount), 0) from orders where status <> 'Cancelled' and created_at > now() - interval '30 days'),
        'recent_orders', coalesce((select jsonb_agg(jsonb_build_object('order_id', o.order_id, 'order_number', o.order_number, 'customer_name', o.customer_name,
                'status', o.status, 'payment_status', o.payment_status, 'total_amount', o.total_amount, 'created_at', o.created_at) order by o.created_at desc)
            from (select * from orders order by created_at desc limit 8) o), '[]')))
$$;

-- ---------- categories ----------
create or replace function fn_admin_category_list(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as $$
    select ok(coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object('product_count', (select count(*) from products p where p.category_id = c.category_id and p.is_active))
        order by c.sort_order, c.name), '[]')) from categories c
$$;

-- payload: category_id?, name, description, image_url, sort_order, is_active
create or replace function fn_admin_category_save(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint := (p_payload->>'category_id')::bigint; v_name text := trim(p_payload->>'name'); v_slug text; v_base text; n int := 1; r categories%rowtype;
begin
    if exists (select 1 from categories where lower(name) = lower(v_name) and category_id is distinct from v_id) then
        return err(7, 'A category with this name already exists.');
    end if;
    if v_id is null then
        v_base := slugify(v_name); v_slug := v_base;
        while exists (select 1 from categories where slug = v_slug) loop n := n + 1; v_slug := v_base || '-' || n; end loop;
        insert into categories (name, slug, description, image_url, sort_order, is_active, show_in_menu)
        values (v_name, v_slug, nullif(trim(p_payload->>'description'), ''), nullif(p_payload->>'image_url', ''),
                coalesce((p_payload->>'sort_order')::int, 0), coalesce((p_payload->>'is_active')::boolean, true), coalesce((p_payload->>'show_in_menu')::boolean, false)) returning * into r;
    else
        update categories set name = v_name, description = nullif(trim(p_payload->>'description'), ''), image_url = nullif(p_payload->>'image_url', ''),
            sort_order = coalesce((p_payload->>'sort_order')::int, sort_order), is_active = coalesce((p_payload->>'is_active')::boolean, is_active), show_in_menu = coalesce((p_payload->>'show_in_menu')::boolean, show_in_menu), updated_at = now()
        where category_id = v_id returning * into r;
        if not found then return err(4, 'Category not found.'); end if;
    end if;
    return ok(to_jsonb(r));
end $$;

create or replace function fn_admin_category_delete(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    if exists (select 1 from products where category_id = (p_payload->>'category_id')::bigint) then
        return err(3, 'This category has products. Move or delete the products first, or disable the category instead.');
    end if;
    delete from categories where category_id = (p_payload->>'category_id')::bigint;
    if not found then return err(4, 'Category not found.'); end if;
    return ok(null);
end $$;

-- ---------- products ----------
-- payload: q?, category_id?, page, page_size
create or replace function fn_admin_product_list(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_page int := greatest(coalesce((p_payload->>'page')::int, 1), 1); v_size int := least(greatest(coalesce((p_payload->>'page_size')::int, 20), 1), 100);
    v_q text := lower(nullif(trim(p_payload->>'q'), '')); v_cat bigint := (p_payload->>'category_id')::bigint;
begin
    return ok(jsonb_build_object('page', v_page, 'page_size', v_size,
        'total_count', (select count(*) from products p where p.is_active and (v_cat is null or p.category_id = v_cat) and (v_q is null or position(v_q in lower(p.name)) > 0)),
        'items', coalesce((select jsonb_agg(product_card(x, (select name from categories where category_id = x.category_id)) order by x.created_at desc, x.product_id desc)
            from (select * from products p where p.is_active and (v_cat is null or p.category_id = v_cat) and (v_q is null or position(v_q in lower(p.name)) > 0)
                  order by p.created_at desc, p.product_id desc offset (v_page - 1) * v_size limit v_size) x), '[]')));
end $$;

-- payload: product_id?, category_id, name, short_description, description, base_price, min_quantity, quantity_step, unit_label,
--          is_available, is_featured, images[{image_url,is_primary}], price_tiers[{min_qty,unit_price}],
--          options[{code,name,input_type,is_required,sort_order,values[{value_id?,label,price_adjust,price_mode,is_default,is_active}]}]
create or replace function fn_admin_product_save(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint := (p_payload->>'product_id')::bigint; v_name text := trim(p_payload->>'name'); v_slug text; v_base text; n int := 1;
    o jsonb; v jsonb; v_oid bigint; v_codes text[] := '{}'; v_vids bigint[]; v_vid bigint; i int := 0; j int;
begin
    if not exists (select 1 from categories where category_id = (p_payload->>'category_id')::bigint) then return err(3, 'Invalid category.'); end if;
    if v_id is null then
        v_base := slugify(v_name); v_slug := v_base;
        while exists (select 1 from products where slug = v_slug) loop n := n + 1; v_slug := v_base || '-' || n; end loop;
        insert into products (category_id, name, slug, short_description, description, base_price, compare_price, min_quantity, quantity_step, unit_label, is_available, is_featured)
        values ((p_payload->>'category_id')::bigint, v_name, v_slug, nullif(trim(p_payload->>'short_description'), ''), nullif(trim(p_payload->>'description'), ''),
            (p_payload->>'base_price')::numeric, (p_payload->>'compare_price')::numeric, coalesce((p_payload->>'min_quantity')::int, 1), coalesce((p_payload->>'quantity_step')::int, 1),
            coalesce(nullif(trim(p_payload->>'unit_label'), ''), 'pcs'), coalesce((p_payload->>'is_available')::boolean, true), coalesce((p_payload->>'is_featured')::boolean, false))
        returning product_id into v_id;
    else
        update products set category_id = (p_payload->>'category_id')::bigint, name = v_name, short_description = nullif(trim(p_payload->>'short_description'), ''),
            description = nullif(trim(p_payload->>'description'), ''), base_price = (p_payload->>'base_price')::numeric, compare_price = (p_payload->>'compare_price')::numeric,
            min_quantity = coalesce((p_payload->>'min_quantity')::int, 1), quantity_step = coalesce((p_payload->>'quantity_step')::int, 1),
            unit_label = coalesce(nullif(trim(p_payload->>'unit_label'), ''), 'pcs'), is_available = coalesce((p_payload->>'is_available')::boolean, true),
            is_featured = coalesce((p_payload->>'is_featured')::boolean, false), updated_at = now()
        where product_id = v_id and is_active;
        if not found then return err(4, 'Product not found.'); end if;
    end if;

    delete from product_images where product_id = v_id;
    insert into product_images (product_id, image_url, sort_order, is_primary)
    select v_id, e->>'image_url', (ord - 1)::int, coalesce((e->>'is_primary')::boolean, ord = 1)
    from jsonb_array_elements(coalesce(p_payload->'images', '[]')) with ordinality as t(e, ord) where coalesce(e->>'image_url', '') <> '';

    delete from product_price_tiers where product_id = v_id;
    insert into product_price_tiers (product_id, min_qty, unit_price)
    select v_id, (e->>'min_qty')::int, (e->>'unit_price')::numeric from jsonb_array_elements(coalesce(p_payload->'price_tiers', '[]')) e;

    for o in select * from jsonb_array_elements(coalesce(p_payload->'options', '[]')) loop
        i := i + 1;
        v_codes := v_codes || (o->>'code');
        insert into product_options (product_id, code, name, input_type, is_required, sort_order, groups)
        values (v_id, o->>'code', trim(o->>'name'), o->>'input_type', coalesce((o->>'is_required')::boolean, false), i, coalesce(o->'groups', '[]'::jsonb))
        on conflict (product_id, code) do update set name = excluded.name, input_type = excluded.input_type, is_required = excluded.is_required, sort_order = excluded.sort_order, groups = excluded.groups
        returning option_id into v_oid;
        v_vids := '{}'; j := 0;
        for v in select * from jsonb_array_elements(coalesce(o->'values', '[]')) loop
            j := j + 1;
            v_vid := (v->>'value_id')::bigint;
            if v_vid is not null and exists (select 1 from product_option_values where value_id = v_vid and option_id = v_oid) then
                update product_option_values set label = trim(v->>'label'), price_adjust = coalesce((v->>'price_adjust')::numeric, 0),
                    price_mode = coalesce(v->>'price_mode', 'per_unit'), is_default = coalesce((v->>'is_default')::boolean, false),
                    is_active = coalesce((v->>'is_active')::boolean, true), sort_order = j,
                    color_hex = nullif(v->>'color_hex', ''), image_url = nullif(v->>'image_url', ''),
                    unavailable_colours = coalesce(v->'unavailable_colours', '[]'::jsonb) where value_id = v_vid;
            else
                insert into product_option_values (option_id, label, price_adjust, price_mode, is_default, is_active, sort_order, color_hex, image_url, unavailable_colours)
                values (v_oid, trim(v->>'label'), coalesce((v->>'price_adjust')::numeric, 0), coalesce(v->>'price_mode', 'per_unit'),
                        coalesce((v->>'is_default')::boolean, false), coalesce((v->>'is_active')::boolean, true), j, nullif(v->>'color_hex', ''), nullif(v->>'image_url', ''), coalesce(v->'unavailable_colours', '[]'::jsonb)) returning value_id into v_vid;
            end if;
            v_vids := v_vids || v_vid;
        end loop;
        delete from product_option_values where option_id = v_oid and not (value_id = any (v_vids));
    end loop;
    delete from product_options where product_id = v_id and not (code = any (v_codes));
    return fn_product_get(p_user_id, jsonb_build_object('product_id', v_id, 'admin', true));
end $$;

-- Delete when never ordered, otherwise archive (hidden from site and admin lists, kept for order history).
create or replace function fn_admin_product_delete(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint := (p_payload->>'product_id')::bigint;
begin
    if not exists (select 1 from products where product_id = v_id and is_active) then return err(4, 'Product not found.'); end if;
    delete from cart_items where product_id = v_id;
    if exists (select 1 from order_items where product_id = v_id) then
        update products set is_active = false, is_available = false, is_featured = false, updated_at = now() where product_id = v_id;
        return ok(jsonb_build_object('archived', true));
    end if;
    delete from products where product_id = v_id;
    return ok(jsonb_build_object('archived', false));
end $$;

-- payload: product_id, base_price?, is_featured?, is_available?
create or replace function fn_admin_product_quick(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    update products set base_price = coalesce((p_payload->>'base_price')::numeric, base_price), compare_price = case when p_payload ? 'compare_price' then (p_payload->>'compare_price')::numeric else compare_price end,
        is_featured = coalesce((p_payload->>'is_featured')::boolean, is_featured),
        is_available = coalesce((p_payload->>'is_available')::boolean, is_available), updated_at = now()
    where product_id = (p_payload->>'product_id')::bigint and is_active;
    if not found then return err(4, 'Product not found.'); end if;
    return ok(null);
end $$;

-- ---------- customers ----------
create or replace function fn_admin_customer_list(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_page int := greatest(coalesce((p_payload->>'page')::int, 1), 1); v_size int := least(greatest(coalesce((p_payload->>'page_size')::int, 20), 1), 100);
    v_q text := lower(nullif(trim(p_payload->>'q'), ''));
begin
    return ok(jsonb_build_object('page', v_page, 'page_size', v_size,
        'total_count', (select count(*) from customers c where v_q is null or position(v_q in lower(coalesce(c.full_name, '') || ' ' || coalesce(c.email, '') || ' ' || coalesce(c.mobile, ''))) > 0),
        'items', coalesce((select jsonb_agg(jsonb_build_object('customer_id', x.customer_id, 'full_name', x.full_name, 'email', x.email, 'mobile', x.mobile,
                'is_active', x.is_active, 'created_at', x.created_at,
                'order_count', (select count(*) from orders o where o.customer_id = x.customer_id),
                'total_spent', (select coalesce(sum(total_amount), 0) from orders o where o.customer_id = x.customer_id and o.status <> 'Cancelled')) order by x.created_at desc, x.customer_id desc)
            from (select * from customers c where v_q is null or position(v_q in lower(coalesce(c.full_name, '') || ' ' || coalesce(c.email, '') || ' ' || coalesce(c.mobile, ''))) > 0
                  order by c.created_at desc, c.customer_id desc offset (v_page - 1) * v_size limit v_size) x), '[]')));
end $$;

create or replace function fn_admin_customer_get(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare c customers%rowtype;
begin
    select * into c from customers where customer_id = (p_payload->>'customer_id')::bigint;
    if not found then return err(4, 'Customer not found.'); end if;
    return ok(to_jsonb(c) || jsonb_build_object(
        'addresses', (fn_address_list(c.customer_id, null))->'data',
        'orders', coalesce((select jsonb_agg(jsonb_build_object('order_id', o.order_id, 'order_number', o.order_number, 'status', o.status,
                'payment_status', o.payment_status, 'total_amount', o.total_amount, 'created_at', o.created_at) order by o.created_at desc)
            from orders o where o.customer_id = c.customer_id), '[]')));
end $$;

create or replace function fn_admin_customer_status(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    update customers set is_active = (p_payload->>'is_active')::boolean, updated_at = now() where customer_id = (p_payload->>'customer_id')::bigint;
    if not found then return err(4, 'Customer not found.'); end if;
    return ok(null);
end $$;

-- ---------- orders ----------
-- payload: q?, status?, payment_status?, from_date?, to_date?, page, page_size
create or replace function fn_admin_order_list(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_page int := greatest(coalesce((p_payload->>'page')::int, 1), 1); v_size int := least(greatest(coalesce((p_payload->>'page_size')::int, 20), 1), 100);
    v_q text := lower(nullif(trim(p_payload->>'q'), '')); v_st text := nullif(p_payload->>'status', ''); v_ps text := nullif(p_payload->>'payment_status', '');
    v_from date := (nullif(p_payload->>'from_date', ''))::date; v_to date := (nullif(p_payload->>'to_date', ''))::date;
begin
    return ok(jsonb_build_object('page', v_page, 'page_size', v_size,
        'total_count', (select count(*) from orders o where (v_st is null or o.status = v_st) and (v_ps is null or o.payment_status = v_ps)
            and (v_from is null or o.created_at >= v_from) and (v_to is null or o.created_at < v_to + 1)
            and (v_q is null or position(v_q in lower(o.order_number || ' ' || o.customer_name || ' ' || coalesce(o.customer_mobile, '') || ' ' || coalesce(o.customer_email, ''))) > 0)),
        'items', coalesce((select jsonb_agg(jsonb_build_object('order_id', x.order_id, 'order_number', x.order_number, 'customer_name', x.customer_name,
                'customer_mobile', x.customer_mobile, 'status', x.status, 'payment_status', x.payment_status, 'payment_method', x.payment_method,
                'total_amount', x.total_amount, 'created_at', x.created_at) order by x.created_at desc, x.order_id desc)
            from (select * from orders o where (v_st is null or o.status = v_st) and (v_ps is null or o.payment_status = v_ps)
                and (v_from is null or o.created_at >= v_from) and (v_to is null or o.created_at < v_to + 1)
                and (v_q is null or position(v_q in lower(o.order_number || ' ' || o.customer_name || ' ' || coalesce(o.customer_mobile, '') || ' ' || coalesce(o.customer_email, ''))) > 0)
                order by o.created_at desc, o.order_id desc offset (v_page - 1) * v_size limit v_size) x), '[]')));
end $$;

create or replace function fn_admin_order_get(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_id bigint := (p_payload->>'order_id')::bigint;
begin
    if not exists (select 1 from orders where order_id = v_id) then return err(4, 'Order not found.'); end if;
    return ok(order_json(v_id, true) || jsonb_build_object('files', coalesce((
        select jsonb_agg(jsonb_build_object('file_id', f.file_id, 'original_name', f.original_name, 'content_type', f.content_type, 'size_bytes', f.size_bytes, 'order_item_id', f.order_item_id))
        from uploaded_files f join order_items i on i.order_item_id = f.order_item_id where i.order_id = v_id), '[]')));
end $$;

-- payload: order_id, status, note?
create or replace function fn_admin_order_status(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare o orders%rowtype; v_new text := p_payload->>'status';
begin
    if v_new not in ('Pending','Confirmed','Processing','Printing','Ready for Dispatch','Shipped','Delivered','Cancelled') then return err(3, 'Invalid status.'); end if;
    select * into o from orders where order_id = (p_payload->>'order_id')::bigint for update;
    if not found then return err(4, 'Order not found.'); end if;
    if o.status = v_new then return err(3, 'Order is already ' || v_new || '.'); end if;
    if o.status in ('Delivered', 'Cancelled') then return err(3, 'A ' || o.status || ' order cannot be changed.'); end if;
    update orders set status = v_new, updated_at = now() where order_id = o.order_id;
    insert into order_status_history (order_id, status, note, changed_by_type) values (o.order_id, v_new, nullif(trim(p_payload->>'note'), ''), 'Admin');
    return ok(order_json(o.order_id, true));
end $$;

-- payload: order_id, payment_status, reference?
create or replace function fn_admin_order_payment(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint := (p_payload->>'order_id')::bigint; v_new text := p_payload->>'payment_status';
begin
    if v_new not in ('Pending','Paid','Failed','Refunded') then return err(3, 'Invalid payment status.'); end if;
    update orders set payment_status = v_new, updated_at = now() where order_id = v_id;
    if not found then return err(4, 'Order not found.'); end if;
    update payments set status = v_new, reference = coalesce(nullif(trim(p_payload->>'reference'), ''), reference), updated_at = now()
    where payment_id = (select max(payment_id) from payments where order_id = v_id);
    return ok(order_json(v_id, true));
end $$;

-- payload: order_id, note. Appends a timestamped internal note.
create or replace function fn_admin_order_note(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint := (p_payload->>'order_id')::bigint;
begin
    update orders set admin_notes = coalesce(admin_notes || E'\n', '') || to_char(now() at time zone 'Asia/Kolkata', 'DD Mon YYYY HH24:MI') || ': ' || trim(p_payload->>'note'),
        updated_at = now() where order_id = v_id;
    if not found then return err(4, 'Order not found.'); end if;
    return ok(order_json(v_id, true));
end $$;

-- ---------- website content ----------
create or replace function fn_admin_banner_list(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as $$
    select ok(coalesce(jsonb_agg(to_jsonb(b) order by b.position, b.sort_order, b.banner_id), '[]')) from website_banners b
$$;

create or replace function fn_admin_banner_save(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint := (p_payload->>'banner_id')::bigint;
begin
    if v_id is null then
        insert into website_banners (title, subtitle, image_url, link_url, button_text, position, sort_order, is_active)
        values (trim(p_payload->>'title'), nullif(trim(p_payload->>'subtitle'), ''), nullif(p_payload->>'image_url', ''), nullif(p_payload->>'link_url', ''),
            nullif(trim(p_payload->>'button_text'), ''), coalesce(p_payload->>'position', 'hero'), coalesce((p_payload->>'sort_order')::int, 0), coalesce((p_payload->>'is_active')::boolean, true));
    else
        update website_banners set title = trim(p_payload->>'title'), subtitle = nullif(trim(p_payload->>'subtitle'), ''), image_url = nullif(p_payload->>'image_url', ''),
            link_url = nullif(p_payload->>'link_url', ''), button_text = nullif(trim(p_payload->>'button_text'), ''), position = coalesce(p_payload->>'position', position),
            sort_order = coalesce((p_payload->>'sort_order')::int, sort_order), is_active = coalesce((p_payload->>'is_active')::boolean, is_active), updated_at = now()
        where banner_id = v_id;
        if not found then return err(4, 'Banner not found.'); end if;
    end if;
    return fn_admin_banner_list(p_user_id, null);
end $$;

create or replace function fn_admin_banner_delete(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    delete from website_banners where banner_id = (p_payload->>'banner_id')::bigint;
    if not found then return err(4, 'Banner not found.'); end if;
    return fn_admin_banner_list(p_user_id, null);
end $$;

-- payload: settings { key: value }. Only known keys are accepted.
create or replace function fn_admin_settings_update(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare k text; v text;
begin
    for k, v in select * from jsonb_each_text(coalesce(p_payload->'settings', '{}')) loop
        if k not in ('site_name','tagline','contact_phone','contact_email','contact_address','whatsapp','promo_text','about_text','tax_percent','delivery_charge','free_delivery_threshold','upi_id') then
            return err(3, 'Unknown setting: ' || k);
        end if;
        if k in ('tax_percent','delivery_charge','free_delivery_threshold') and (v !~ '^[0-9]+(\.[0-9]+)?$') then
            return err(3, k || ' must be a non-negative number.');
        end if;
        insert into website_settings (setting_key, setting_value) values (k, v)
        on conflict (setting_key) do update set setting_value = excluded.setting_value, updated_at = now();
    end loop;
    return ok(public_settings());
end $$;
