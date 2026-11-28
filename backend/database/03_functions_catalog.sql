-- Pricing, catalog, settings, customer profile and addresses.
set search_path = pn;

create or replace function setting(p_key text, p_default text default '') returns text language sql stable as
$$ select coalesce((select setting_value from website_settings where setting_key = p_key), p_default) $$;

-- Core price calculation used by quote, cart and checkout. Returns {valid, error, quantity, unit_price, line_total, customizations}.
-- Products with a "matrix" option (sizes per group, e.g. Men/Women) take their quantity from the grid total.
create or replace function calc_price(p_product_id bigint, p_qty int, p_selections jsonb) returns jsonb language plpgsql stable as $$
declare
    p products%rowtype; o record; pv product_option_values%rowtype; mo record;
    sel jsonb; v_unit numeric(12,2); v_flat numeric(12,2) := 0; v_per numeric(12,2) := 0;
    v_cust jsonb := '[]'::jsonb; v_label text; v_file bigint; v_adj numeric(12,2); v_mode text; v_fname text;
    v_qty int := p_qty; n_all int; n_ok int; v_colour text;
begin
    select * into p from products where product_id = p_product_id and is_active;
    if not found then return jsonb_build_object('valid', false, 'error', 'Product not found.'); end if;
    if not p.is_available then return jsonb_build_object('valid', false, 'error', p.name || ' is currently unavailable.'); end if;

    select option_id, groups into mo from product_options where product_id = p.product_id and input_type = 'matrix' limit 1;
    if mo.option_id is not null then
        select e into sel from jsonb_array_elements(coalesce(p_selections, '[]'::jsonb)) e where (e->>'option_id')::bigint = mo.option_id limit 1;
        select count(*), coalesce(sum((q.e->>'qty')::int), 0) into n_all, v_qty
        from jsonb_array_elements(coalesce(sel->'quantities', '[]'::jsonb)) q(e) where (q.e->>'qty')::int > 0;
        select count(*) into n_ok from jsonb_array_elements(coalesce(sel->'quantities', '[]'::jsonb)) q(e)
        join product_option_values x on x.value_id = (q.e->>'value_id')::bigint and x.option_id = mo.option_id and x.is_active
        where (q.e->>'qty')::int > 0 and (q.e->>'group') in (select jsonb_array_elements_text(mo.groups));
        select x.label into v_colour from product_options co join product_option_values x on x.option_id = co.option_id
        join jsonb_array_elements(coalesce(p_selections, '[]'::jsonb)) s(e) on (s.e->>'option_id')::bigint = co.option_id and (s.e->>'value_id')::bigint = x.value_id
        where co.product_id = p.product_id and co.code = 'colour' limit 1;
        if v_colour is not null and exists (select 1 from jsonb_array_elements(coalesce(sel->'quantities', '[]'::jsonb)) q(e)
            join product_option_values x on x.value_id = (q.e->>'value_id')::bigint and x.option_id = mo.option_id
            where (q.e->>'qty')::int > 0 and x.unavailable_colours ? v_colour) then
            return jsonb_build_object('valid', false, 'error', 'Some selected sizes are not available in ' || v_colour || '.');
        end if;
        if n_ok <> n_all or exists (select 1 from jsonb_array_elements(coalesce(sel->'quantities', '[]'::jsonb)) q(e) where (q.e->>'qty')::int < 0) then
            return jsonb_build_object('valid', false, 'error', 'Invalid size selection.');
        end if;
    end if;

    if v_qty is null or v_qty < p.min_quantity then
        return jsonb_build_object('valid', false, 'error', 'Minimum order quantity is ' || p.min_quantity || ' ' || p.unit_label || '.');
    end if;
    if mo.option_id is null and (v_qty - p.min_quantity) % p.quantity_step <> 0 then
        return jsonb_build_object('valid', false, 'error', 'Quantity must increase in steps of ' || p.quantity_step || '.');
    end if;
    select coalesce((select unit_price from product_price_tiers t where t.product_id = p.product_id and t.min_qty <= v_qty order by t.min_qty desc limit 1), p.base_price)
    into v_unit;

    for o in select * from product_options where product_id = p.product_id order by sort_order, option_id loop
        sel := (select e from jsonb_array_elements(coalesce(p_selections, '[]'::jsonb)) e where (e->>'option_id')::bigint = o.option_id limit 1);
        v_label := null; v_file := null; v_adj := 0; v_mode := null;
        if o.input_type = 'matrix' then
            select string_agg(x.grp || ': ' || x.items, ' | ' order by x.gi), coalesce(sum(x.adj), 0) into v_label, v_adj
            from (select t.grp, t.gi, string_agg(t.lbl || ' x ' || t.q, ', ' order by t.so, t.vid) items, sum(t.adj) adj
                  from (select q.e->>'group' as grp,
                               (select g.ord from jsonb_array_elements_text(o.groups) with ordinality g(val, ord) where g.val = q.e->>'group') as gi,
                               x2.label as lbl, (q.e->>'qty')::int as q, x2.sort_order as so, x2.value_id as vid,
                               case when x2.price_mode = 'flat' then x2.price_adjust else x2.price_adjust * (q.e->>'qty')::int end as adj
                        from jsonb_array_elements(coalesce(sel->'quantities', '[]'::jsonb)) q(e)
                        join product_option_values x2 on x2.value_id = (q.e->>'value_id')::bigint and x2.option_id = o.option_id
                        where (q.e->>'qty')::int > 0) t
                  group by t.grp, t.gi) x;
            v_flat := v_flat + coalesce(v_adj, 0);
            v_cust := v_cust || jsonb_build_object('option_id', o.option_id, 'option_name', o.name, 'input_type', 'matrix', 'value_id', null,
                      'value_label', v_label, 'price_adjust', coalesce(v_adj, 0), 'price_mode', 'flat', 'file_id', null);
            continue;
        elsif o.input_type = 'select' then
            if sel is null or sel->>'value_id' is null then
                if o.is_required then return jsonb_build_object('valid', false, 'error', 'Please select ' || o.name || '.'); end if;
                continue;
            end if;
            select * into pv from product_option_values where value_id = (sel->>'value_id')::bigint and option_id = o.option_id and is_active;
            if not found then return jsonb_build_object('valid', false, 'error', 'Invalid choice for ' || o.name || '.'); end if;
            v_label := pv.label; v_adj := pv.price_adjust; v_mode := pv.price_mode;
        elsif o.input_type = 'file' then
            if sel is null or sel->>'file_id' is null then
                if o.is_required then return jsonb_build_object('valid', false, 'error', 'Please upload ' || o.name || '.'); end if;
                continue;
            end if;
            v_file := (sel->>'file_id')::bigint;
            select original_name into v_fname from uploaded_files where file_id = v_file;
            if v_fname is null then return jsonb_build_object('valid', false, 'error', 'Uploaded file not found.'); end if;
            v_label := v_fname;
        else
            if sel is null or coalesce(trim(sel->>'text'), '') = '' then
                if o.is_required then return jsonb_build_object('valid', false, 'error', 'Please enter ' || o.name || '.'); end if;
                continue;
            end if;
            v_label := left(trim(sel->>'text'), 500);
        end if;
        if v_mode = 'flat' then v_flat := v_flat + v_adj; elsif v_mode = 'per_unit' then v_per := v_per + v_adj; end if;
        v_cust := v_cust || jsonb_build_object('option_id', o.option_id, 'option_name', o.name, 'input_type', o.input_type,
                  'value_id', case when o.input_type = 'select' then pv.value_id end, 'value_label', v_label,
                  'price_adjust', v_adj, 'price_mode', v_mode, 'file_id', v_file);
    end loop;
    return jsonb_build_object('valid', true, 'quantity', v_qty,
        'unit_price', round(((v_unit + v_per) * v_qty + v_flat) / v_qty, 2),
        'line_total', round((v_unit + v_per) * v_qty + v_flat, 2), 'customizations', v_cust);
end $$;
-- Prices are GST-inclusive. tax_amount is the GST contained in (subtotal - discount); total = subtotal - discount + delivery.
create or replace function calc_totals(p_subtotal numeric, p_discount numeric default 0) returns jsonb language plpgsql stable as $$
declare v_tax numeric := setting('tax_percent', '18')::numeric; v_net numeric := greatest(p_subtotal - coalesce(p_discount, 0), 0); v_del numeric;
begin
    v_del := case when v_net = 0 or v_net >= setting('free_delivery_threshold', '1000')::numeric then 0 else setting('delivery_charge', '60')::numeric end;
    return jsonb_build_object('subtotal', p_subtotal, 'discount', coalesce(p_discount, 0), 'tax_percent', v_tax,
        'tax_amount', round(v_net * v_tax / (100 + v_tax), 2), 'delivery_charge', v_del, 'total_amount', v_net + v_del);
end $$;

create or replace function product_stats(p_pid bigint) returns jsonb language sql stable as $$
    select jsonb_build_object(
        'rating_avg', (select round(avg(rating)::numeric, 1) from product_reviews r where r.product_id = p_pid and r.is_approved),
        'rating_count', (select count(*) from product_reviews r where r.product_id = p_pid and r.is_approved),
        'delivered_orders', (select count(distinct o.order_id) from order_items i join orders o on o.order_id = i.order_id where i.product_id = p_pid and o.status = 'Delivered'))
$$;
create or replace function product_card(p products, c_name text) returns jsonb language sql stable as $$
    select jsonb_build_object('product_id', p.product_id, 'name', p.name, 'slug', p.slug, 'short_description', p.short_description,
        'category_id', p.category_id, 'category_name', c_name, 'base_price', p.base_price, 'compare_price', p.compare_price, 'starting_compare', round(p.compare_price * p.min_quantity, 2), 'min_quantity', p.min_quantity,
        'unit_label', p.unit_label, 'starting_price', round(p.base_price * p.min_quantity, 2), 'is_available', p.is_available,
        'is_featured', p.is_featured, 'popularity', p.popularity, 'rating_avg', (select round(avg(r.rating)::numeric, 1) from product_reviews r where r.product_id = p.product_id and r.is_approved), 'rating_count', (select count(*) from product_reviews r where r.product_id = p.product_id and r.is_approved),
        'image_url', (select image_url from product_images i where i.product_id = p.product_id order by is_primary desc, sort_order, image_id limit 1))
$$;

create or replace function public_settings() returns jsonb language sql stable as $$
    select coalesce(jsonb_object_agg(setting_key, setting_value), '{}'::jsonb) from website_settings
$$;

create or replace function fn_settings_public(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as
$$ select ok(public_settings()) $$;

create or replace function fn_categories_list(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as $$
    select ok(coalesce(jsonb_agg(jsonb_build_object('category_id', c.category_id, 'name', c.name, 'slug', c.slug,
        'description', c.description, 'image_url', c.image_url, 'show_in_menu', c.show_in_menu,
        'product_count', (select count(*) from products p where p.category_id = c.category_id and p.is_active)) order by c.sort_order, c.name), '[]'::jsonb))
    from categories c where c.is_active
$$;

create or replace function fn_catalog_home(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare r jsonb;
begin
    select jsonb_build_object(
      'hero_banners', coalesce((select jsonb_agg(to_jsonb(b) order by b.sort_order, b.banner_id) from website_banners b where b.is_active and b.position = 'hero'), '[]'),
      'promo_banners', coalesce((select jsonb_agg(to_jsonb(b) order by b.sort_order, b.banner_id) from website_banners b where b.is_active and b.position = 'promo'), '[]'),
      'categories', fn_categories_list(0, '{}')->'data',
      'featured', coalesce((select jsonb_agg(product_card(p, c.name)) from (select * from products where is_active and is_featured order by popularity desc limit 8) p join categories c on c.category_id = p.category_id and c.is_active), '[]'),
      'popular', coalesce((select jsonb_agg(product_card(p, c.name)) from (select * from products where is_active order by popularity desc limit 8) p join categories c on c.category_id = p.category_id and c.is_active), '[]'),
      'latest', coalesce((select jsonb_agg(product_card(p, c.name)) from (select * from products where is_active order by created_at desc, product_id desc limit 8) p join categories c on c.category_id = p.category_id and c.is_active), '[]'),
      'testimonials', coalesce((select jsonb_agg(x) from (select jsonb_build_object('reviewer_name', rv.reviewer_name, 'rating', rv.rating, 'comment', rv.comment, 'image_url', rv.image_url, 'product_name', pr.name, 'slug', pr.slug, 'is_verified', rv.is_verified) x from product_reviews rv join products pr on pr.product_id = rv.product_id where rv.is_approved and rv.comment is not null order by rv.rating desc, rv.created_at desc limit 6) q), '[]'),
      'stats', jsonb_build_object('delivered_orders', (select count(*) from orders where status = 'Delivered'), 'customers', (select count(*) from customers), 'products', (select count(*) from products where is_active), 'rating_avg', (select round(avg(rating)::numeric, 1) from product_reviews where is_approved), 'reviews', (select count(*) from product_reviews where is_approved)),
      'settings', public_settings()) into r;
    return ok(r);
end $$;

