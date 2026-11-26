-- Coupons (cart/checkout + admin) and product reviews (public, customer, admin).
set search_path = pn;

-- Validates a coupon for a subtotal (GST-inclusive goods total). Returns {valid, error | code, discount, description}.
create or replace function coupon_eval(p_user_id bigint, p_code text, p_subtotal numeric) returns jsonb language plpgsql stable as $$
declare c coupons%rowtype; d numeric;
begin
    select * into c from coupons where upper(code) = upper(trim(p_code)) and is_active;
    if not found then return jsonb_build_object('valid', false, 'error', 'Invalid coupon code.'); end if;
    if (c.starts_at is not null and c.starts_at > now()) or (c.ends_at is not null and c.ends_at < now()) then
        return jsonb_build_object('valid', false, 'error', 'This coupon has expired.'); end if;
    if c.usage_limit is not null and c.used_count >= c.usage_limit then return jsonb_build_object('valid', false, 'error', 'This coupon is fully redeemed.'); end if;
    if c.first_order_only and exists (select 1 from orders where customer_id = p_user_id and status <> 'Cancelled') then
        return jsonb_build_object('valid', false, 'error', 'This coupon is valid on your first order only.'); end if;
    if p_subtotal < c.min_order then
        return jsonb_build_object('valid', false, 'error', 'Add items worth Rs.' || round(c.min_order - p_subtotal) || ' more to use this coupon.'); end if;
    d := case when c.discount_type = 'percent' then round(p_subtotal * c.discount_value / 100, 2) else c.discount_value end;
    if c.max_discount is not null then d := least(d, c.max_discount); end if;
    d := least(d, p_subtotal);
    return jsonb_build_object('valid', true, 'code', c.code, 'discount', d, 'description', c.description);
end $$;

create or replace function fn_cart_apply_coupon(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_sub numeric; e jsonb;
begin
    v_sub := (fn_cart_get(p_user_id, null)->'data'->'totals'->>'subtotal')::numeric;
    e := coupon_eval(p_user_id, p_payload->>'code', coalesce(v_sub, 0));
    if not (e->>'valid')::boolean then return err(3, e->>'error'); end if;
    update carts set coupon_code = e->>'code', updated_at = now() where customer_id = p_user_id;
    return fn_cart_get(p_user_id, null);
end $$;

create or replace function fn_cart_remove_coupon(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    update carts set coupon_code = null where customer_id = p_user_id;
    return fn_cart_get(p_user_id, null);
end $$;

-- ---------- reviews ----------
-- payload: product_id, page, page_size. Approved reviews only.
create or replace function fn_reviews_list(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_pid bigint := (p_payload->>'product_id')::bigint; v_page int := greatest(coalesce((p_payload->>'page')::int, 1), 1); v_size int := least(greatest(coalesce((p_payload->>'page_size')::int, 10), 1), 50);
begin
    return ok(jsonb_build_object('page', v_page, 'page_size', v_size,
        'summary', jsonb_build_object('avg', (select round(avg(rating)::numeric, 1) from product_reviews where product_id = v_pid and is_approved),
            'count', (select count(*) from product_reviews where product_id = v_pid and is_approved),
            'dist', (select coalesce(jsonb_object_agg(s::text, (select count(*) from product_reviews where product_id = v_pid and is_approved and rating = s)), '{}') from generate_series(1, 5) s)),
        'total_count', (select count(*) from product_reviews where product_id = v_pid and is_approved),
        'items', coalesce((select jsonb_agg(jsonb_build_object('review_id', x.review_id, 'reviewer_name', x.reviewer_name, 'rating', x.rating, 'comment', x.comment,
                'image_url', x.image_url, 'is_verified', x.is_verified, 'created_at', x.created_at) order by x.created_at desc)
            from (select * from product_reviews where product_id = v_pid and is_approved order by (image_url is not null) desc, created_at desc offset (v_page - 1) * v_size limit v_size) x), '[]')));
end $$;

-- payload: product_id. Whether the logged-in customer received this product (can review) and their existing review.
create or replace function fn_review_eligibility(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_pid bigint := (p_payload->>'product_id')::bigint; v_can boolean; r product_reviews%rowtype;
begin
    v_can := exists (select 1 from order_items i join orders o on o.order_id = i.order_id where i.product_id = v_pid and o.customer_id = p_user_id and o.status = 'Delivered');
    select * into r from product_reviews where product_id = v_pid and customer_id = p_user_id;
    return ok(jsonb_build_object('can_review', v_can, 'review', case when r.review_id is null then null else jsonb_build_object('rating', r.rating, 'comment', r.comment, 'image_url', r.image_url) end));
end $$;

-- payload: product_id, rating, comment, image_url
create or replace function fn_review_save(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_pid bigint := (p_payload->>'product_id')::bigint; c customers%rowtype; v_name text;
begin
    select * into c from customers where customer_id = p_user_id;
    if not exists (select 1 from order_items i join orders o on o.order_id = i.order_id where i.product_id = v_pid and o.customer_id = p_user_id and o.status = 'Delivered') then
        return err(6, 'Only customers who have received this product can review it.');
    end if;
    v_name := coalesce(nullif(split_part(trim(c.full_name), ' ', 1) || ' ' || left(nullif(split_part(trim(c.full_name), ' ', 2), ''), 1) || '.', ' .'), 'Customer');
    insert into product_reviews (product_id, customer_id, reviewer_name, rating, comment, image_url, is_verified)
    values (v_pid, p_user_id, v_name, (p_payload->>'rating')::int, nullif(trim(p_payload->>'comment'), ''), nullif(p_payload->>'image_url', ''), true)
    on conflict (product_id, customer_id) where customer_id is not null
    do update set rating = excluded.rating, comment = excluded.comment, image_url = excluded.image_url, updated_at = now(), is_approved = true;
    return fn_reviews_list(p_user_id, jsonb_build_object('product_id', v_pid));
end $$;

-- ---------- admin: reviews ----------
-- payload: q?, status? (approved|hidden), page, page_size
create or replace function fn_admin_review_list(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare v_page int := greatest(coalesce((p_payload->>'page')::int, 1), 1); v_size int := least(greatest(coalesce((p_payload->>'page_size')::int, 20), 1), 100);
    v_q text := lower(nullif(trim(p_payload->>'q'), '')); v_st text := nullif(p_payload->>'status', '');
begin
    return ok(jsonb_build_object('page', v_page, 'page_size', v_size,
        'total_count', (select count(*) from product_reviews r join products p on p.product_id = r.product_id where (v_st is null or (v_st = 'approved') = r.is_approved) and (v_q is null or position(v_q in lower(p.name || ' ' || r.reviewer_name || ' ' || coalesce(r.comment, ''))) > 0)),
        'items', coalesce((select jsonb_agg(jsonb_build_object('review_id', x.review_id, 'product_name', x.name, 'reviewer_name', x.reviewer_name, 'rating', x.rating, 'comment', x.comment, 'image_url', x.image_url,
                'is_verified', x.is_verified, 'is_approved', x.is_approved, 'created_at', x.created_at) order by x.created_at desc)
            from (select r.*, p.name from product_reviews r join products p on p.product_id = r.product_id
                  where (v_st is null or (v_st = 'approved') = r.is_approved) and (v_q is null or position(v_q in lower(p.name || ' ' || r.reviewer_name || ' ' || coalesce(r.comment, ''))) > 0)
                  order by r.created_at desc offset (v_page - 1) * v_size limit v_size) x), '[]')));
end $$;

create or replace function fn_admin_review_status(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    update product_reviews set is_approved = (p_payload->>'is_approved')::boolean, updated_at = now() where review_id = (p_payload->>'review_id')::bigint;
    if not found then return err(4, 'Review not found.'); end if; return ok(null);
end $$;

create or replace function fn_admin_review_delete(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    delete from product_reviews where review_id = (p_payload->>'review_id')::bigint;
    if not found then return err(4, 'Review not found.'); end if; return ok(null);
end $$;

-- ---------- admin: coupons ----------
create or replace function fn_admin_coupon_list(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as $$
    select ok(coalesce(jsonb_agg(to_jsonb(c) order by c.coupon_id desc), '[]')) from coupons c
$$;

-- payload: coupon_id?, code, description, discount_type, discount_value, min_order, max_discount, first_order_only, starts_at, ends_at, usage_limit, is_active
create or replace function fn_admin_coupon_save(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint := (p_payload->>'coupon_id')::bigint; v_code text := upper(trim(p_payload->>'code'));
begin
    if exists (select 1 from coupons where upper(code) = v_code and coupon_id is distinct from v_id) then return err(7, 'This coupon code already exists.'); end if;
    if v_id is null then
        insert into coupons (code, description, discount_type, discount_value, min_order, max_discount, first_order_only, starts_at, ends_at, usage_limit, is_active)
        values (v_code, nullif(trim(p_payload->>'description'), ''), p_payload->>'discount_type', (p_payload->>'discount_value')::numeric, coalesce((p_payload->>'min_order')::numeric, 0),
            (p_payload->>'max_discount')::numeric, coalesce((p_payload->>'first_order_only')::boolean, false), (nullif(p_payload->>'starts_at', ''))::timestamptz, (nullif(p_payload->>'ends_at', ''))::timestamptz,
            (p_payload->>'usage_limit')::int, coalesce((p_payload->>'is_active')::boolean, true));
    else
        update coupons set code = v_code, description = nullif(trim(p_payload->>'description'), ''), discount_type = p_payload->>'discount_type', discount_value = (p_payload->>'discount_value')::numeric,
            min_order = coalesce((p_payload->>'min_order')::numeric, 0), max_discount = (p_payload->>'max_discount')::numeric, first_order_only = coalesce((p_payload->>'first_order_only')::boolean, false),
            starts_at = (nullif(p_payload->>'starts_at', ''))::timestamptz, ends_at = (nullif(p_payload->>'ends_at', ''))::timestamptz, usage_limit = (p_payload->>'usage_limit')::int,
            is_active = coalesce((p_payload->>'is_active')::boolean, true), updated_at = now() where coupon_id = v_id;
        if not found then return err(4, 'Coupon not found.'); end if;
    end if;
    return fn_admin_coupon_list(p_user_id, null);
end $$;

create or replace function fn_admin_coupon_delete(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    delete from coupons where coupon_id = (p_payload->>'coupon_id')::bigint;
    if not found then return err(4, 'Coupon not found.'); end if;
    return fn_admin_coupon_list(p_user_id, null);
end $$;
