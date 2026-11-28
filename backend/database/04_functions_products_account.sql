-- Product listing/details/quote and customer profile + addresses.
set search_path = pn;

-- payload: category_id?, category_slug?, q?, sort (popularity|price_asc|price_desc|latest), page, page_size
create or replace function fn_products_list(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare
    v_page int := greatest(coalesce((p_payload->>'page')::int, 1), 1);
    v_size int := least(greatest(coalesce((p_payload->>'page_size')::int, 12), 1), 60);
    v_q text := lower(nullif(trim(p_payload->>'q'), ''));
    v_sort text := coalesce(p_payload->>'sort', 'popularity');
    v_cat bigint := (p_payload->>'category_id')::bigint;
    v_slug text := nullif(p_payload->>'category_slug', '');
    v_total bigint; v_items jsonb;
begin
    select count(*) into v_total from products p join categories c on c.category_id = p.category_id
    where p.is_active and c.is_active and (v_cat is null or p.category_id = v_cat) and (v_slug is null or c.slug = v_slug)
      and (v_q is null or position(v_q in lower(p.name)) > 0 or position(v_q in lower(coalesce(p.short_description, ''))) > 0 or position(v_q in lower(c.name)) > 0);
    select coalesce(jsonb_agg(product_card(x.p, x.cname) order by x.rn), '[]'::jsonb) into v_items from (
        select p as p, c.name as cname,
               row_number() over (order by
                   case when v_sort = 'price_asc' then p.base_price end asc,
                   case when v_sort = 'price_desc' then p.base_price end desc,
                   case when v_sort = 'latest' then p.created_at end desc,
                   p.popularity desc, p.product_id) as rn
        from products p join categories c on c.category_id = p.category_id
        where p.is_active and c.is_active and (v_cat is null or p.category_id = v_cat) and (v_slug is null or c.slug = v_slug)
          and (v_q is null or position(v_q in lower(p.name)) > 0 or position(v_q in lower(coalesce(p.short_description, ''))) > 0 or position(v_q in lower(c.name)) > 0)
        order by rn offset (v_page - 1) * v_size limit v_size) x;
    return ok(jsonb_build_object('items', v_items, 'page', v_page, 'page_size', v_size, 'total_count', v_total));
end $$;

-- Full product detail. payload: product_id? | slug?  (admin=true includes inactive / disabled option values)
create or replace function fn_product_get(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare p products%rowtype; v_admin boolean := coalesce((p_payload->>'admin')::boolean, false); r jsonb;
begin
    select * into p from products where (product_id = (p_payload->>'product_id')::bigint or slug = p_payload->>'slug') and (is_active or v_admin) limit 1;
    if not found then return err(4, 'Product not found.'); end if;
    select to_jsonb(p) || product_stats(p.product_id) || jsonb_build_object(
        'category_name', (select name from categories where category_id = p.category_id),
        'starting_price', round(p.base_price * p.min_quantity, 2),
        'images', coalesce((select jsonb_agg(jsonb_build_object('image_id', image_id, 'image_url', image_url, 'sort_order', sort_order, 'is_primary', is_primary) order by is_primary desc, sort_order, image_id) from product_images where product_id = p.product_id), '[]'),
        'price_tiers', coalesce((select jsonb_agg(jsonb_build_object('min_qty', min_qty, 'unit_price', unit_price) order by min_qty) from product_price_tiers where product_id = p.product_id), '[]'),
        'options', coalesce((select jsonb_agg(jsonb_build_object('option_id', o.option_id, 'code', o.code, 'name', o.name, 'input_type', o.input_type,
                'is_required', o.is_required, 'sort_order', o.sort_order, 'groups', o.groups,
                'values', coalesce((select jsonb_agg(jsonb_build_object('value_id', v.value_id, 'label', v.label, 'price_adjust', v.price_adjust,
                        'price_mode', v.price_mode, 'color_hex', v.color_hex, 'image_url', v.image_url, 'is_default', v.is_default, 'sort_order', v.sort_order, 'is_active', v.is_active, 'unavailable_colours', v.unavailable_colours) order by v.sort_order, v.value_id)
                    from product_option_values v where v.option_id = o.option_id and (v.is_active or v_admin)), '[]')) order by o.sort_order, o.option_id)
            from product_options o where o.product_id = p.product_id), '[]'))
    into r;
    return ok(r);
end $$;

-- payload: product_id, quantity, selections[]
create or replace function fn_price_quote(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare c jsonb;
begin
    c := calc_price((p_payload->>'product_id')::bigint, (p_payload->>'quantity')::int, p_payload->'selections');
    if not (c->>'valid')::boolean then return err(3, c->>'error'); end if;
    return ok(c || jsonb_build_object('totals', calc_totals((c->>'line_total')::numeric)));
end $$;

-- ---------- customer profile & addresses ----------
create or replace function fn_profile_get(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as $$
    select coalesce((select ok(jsonb_build_object('customer_id', customer_id, 'full_name', full_name, 'email', email, 'mobile', mobile, 'created_at', created_at))
        from customers where customer_id = p_user_id), err(4, 'Customer not found.'))
$$;

-- payload: full_name, email?, mobile?
create or replace function fn_profile_update(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_email text; v_mobile text;
begin
    -- contact details omitted from the payload keep their current value (the login identifier cannot be removed)
    select coalesce(lower(nullif(trim(p_payload->>'email'), '')), email), coalesce(nullif(trim(p_payload->>'mobile'), ''), mobile) into v_email, v_mobile from customers where customer_id = p_user_id;
    if exists (select 1 from customers where customer_id <> p_user_id and (lower(email) = v_email or mobile = v_mobile)) then
        return err(7, 'This email or mobile is already used by another account.');
    end if;
    update customers set full_name = trim(p_payload->>'full_name'), email = v_email, mobile = v_mobile, updated_at = now()
    where customer_id = p_user_id;
    if not found then return err(4, 'Customer not found.'); end if;
    return fn_profile_get(p_user_id, null);
end $$;

create or replace function fn_address_list(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as $$
    select ok(coalesce(jsonb_agg(to_jsonb(a) - 'created_at' - 'updated_at' order by a.is_default desc, a.address_id), '[]'))
    from customer_addresses a where a.customer_id = p_user_id
$$;

-- payload: address_id?, label, full_name, mobile, line1, line2, city, state, pincode, is_default
create or replace function fn_address_save(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint := (p_payload->>'address_id')::bigint; v_def boolean := coalesce((p_payload->>'is_default')::boolean, false);
begin
    if not exists (select 1 from customer_addresses where customer_id = p_user_id) then v_def := true; end if;
    if v_def then update customer_addresses set is_default = false where customer_id = p_user_id; end if;
    if v_id is null then
        insert into customer_addresses (customer_id, label, full_name, mobile, line1, line2, city, state, pincode, is_default)
        values (p_user_id, coalesce(nullif(trim(p_payload->>'label'), ''), 'Home'), trim(p_payload->>'full_name'), trim(p_payload->>'mobile'),
                trim(p_payload->>'line1'), nullif(trim(p_payload->>'line2'), ''), trim(p_payload->>'city'), trim(p_payload->>'state'), trim(p_payload->>'pincode'), v_def);
    else
        update customer_addresses set label = coalesce(nullif(trim(p_payload->>'label'), ''), 'Home'), full_name = trim(p_payload->>'full_name'),
            mobile = trim(p_payload->>'mobile'), line1 = trim(p_payload->>'line1'), line2 = nullif(trim(p_payload->>'line2'), ''),
            city = trim(p_payload->>'city'), state = trim(p_payload->>'state'), pincode = trim(p_payload->>'pincode'),
            is_default = v_def or is_default, updated_at = now()
        where address_id = v_id and customer_id = p_user_id;
        if not found then return err(4, 'Address not found.'); end if;
    end if;
    return fn_address_list(p_user_id, null);
end $$;

create or replace function fn_address_delete(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    delete from customer_addresses where address_id = (p_payload->>'address_id')::bigint and customer_id = p_user_id;
    if not found then return err(4, 'Address not found.'); end if;
    if not exists (select 1 from customer_addresses where customer_id = p_user_id and is_default) then
        update customer_addresses set is_default = true where address_id = (select min(address_id) from customer_addresses where customer_id = p_user_id);
    end if;
    return fn_address_list(p_user_id, null);
end $$;

-- ---------- uploaded files ----------
-- payload: original_name, stored_name, content_type, size_bytes, purpose
create or replace function fn_file_create(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v_id bigint;
begin
    insert into uploaded_files (customer_id, original_name, stored_name, content_type, size_bytes, purpose)
    values (nullif(p_user_id, 0), p_payload->>'original_name', p_payload->>'stored_name', p_payload->>'content_type', (p_payload->>'size_bytes')::bigint,
            coalesce(p_payload->>'purpose', 'artwork')) returning file_id into v_id;
    return ok(jsonb_build_object('file_id', v_id, 'original_name', p_payload->>'original_name'));
end $$;

-- payload: file_id, role. Customers can read only their own files; admin can read all.
create or replace function fn_file_get(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare f uploaded_files%rowtype;
begin
    select * into f from uploaded_files where file_id = (p_payload->>'file_id')::bigint;
    if not found or (p_payload->>'role' <> 'Admin' and f.customer_id is distinct from p_user_id) then return err(4, 'File not found.'); end if;
    return ok(jsonb_build_object('original_name', f.original_name, 'stored_name', f.stored_name, 'content_type', f.content_type));
end $$;
