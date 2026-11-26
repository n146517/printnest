-- Sample data for a custom printing business (INR): T-shirts, school uniforms, magnetic badges, ID cards,
-- visiting cards and corporate gifts. Products are created through fn_admin_product_save and orders through
-- fn_cart_add/fn_order_create so sample data goes through the real business rules.
set search_path = pn;

-- ---- seed helpers (dropped at the end) ----
create function sv(p_label text, p_adj numeric default 0, p_mode text default 'per_unit', p_def boolean default false) returns jsonb language sql as
$$ select jsonb_build_object('label', p_label, 'price_adjust', p_adj, 'price_mode', p_mode, 'is_default', p_def) $$;
create function so(p_code text, p_name text, p_req boolean, p_vals jsonb) returns jsonb language sql as
$$ select jsonb_build_object('code', p_code, 'name', p_name, 'input_type', 'select', 'is_required', p_req, 'values', p_vals) $$;
-- colour value: swatch hex + product image for that colour
create function sc(p_label text, p_hex text, p_type text, p_def boolean default false) returns jsonb language sql as
$$ select jsonb_build_object('label', p_label, 'color_hex', p_hex, 'image_url', '/assets/img/products/' || p_type || '-' || slugify(p_label) || '.svg', 'price_adjust', 0, 'price_mode', 'per_unit', 'is_default', p_def) $$;
create function s_sizes() returns jsonb language sql as $$
    select jsonb_build_object('code', 'sizes', 'name', 'Sizes', 'input_type', 'matrix', 'is_required', true, 'groups', jsonb_build_array('Men', 'Women'),
        'values', jsonb_build_array(sv('S (36)'), sv('M (38)'), sv('L (40)'), sv('XL (42)'), sv('2XL (44)', 30), sv('3XL (46)', 50), sv('4XL (48)', 70))) $$;
create function s_design() returns jsonb language sql as $$
    select jsonb_build_array(
      jsonb_build_object('code', 'artwork', 'name', 'Your logo / artwork', 'input_type', 'file', 'is_required', false),
      jsonb_build_object('code', 'design_preview', 'name', 'Design preview', 'input_type', 'file', 'is_required', false),
      jsonb_build_object('code', 'instructions', 'name', 'Special Instructions', 'input_type', 'text', 'is_required', false)) $$;
create function s_tiers(p_a int, p_ap numeric, p_b int, p_bp numeric) returns jsonb language sql as
$$ select jsonb_build_array(jsonb_build_object('min_qty', p_a, 'unit_price', p_ap), jsonb_build_object('min_qty', p_b, 'unit_price', p_bp)) $$;
create function s_tiers6(p jsonb) returns jsonb language sql as
$$ select coalesce(jsonb_agg(jsonb_build_object('min_qty', (e->>0)::int, 'unit_price', (e->>1)::numeric)), '[]') from jsonb_array_elements(p) e $$;

create function seed_product(p_cat text, p_name text, p_short text, p_desc text, p_base numeric, p_min int, p_step int, p_unit text,
    p_featured boolean, p_pop int, p_tiers jsonb, p_opts jsonb, p_image text default null) returns void language plpgsql as $$
declare v jsonb; v_id bigint; v_img text;
begin
    v_img := coalesce(p_image, '/assets/img/products/' || slugify(p_name) || '.svg');
    v := fn_admin_product_save(0, jsonb_build_object('category_id', (select category_id from categories where slug = p_cat), 'name', p_name,
        'short_description', p_short, 'description', p_desc, 'base_price', p_base, 'min_quantity', p_min, 'quantity_step', p_step, 'unit_label', p_unit,
        'is_available', true, 'is_featured', p_featured, 'price_tiers', coalesce(p_tiers, '[]'), 'options', p_opts,
        'images', jsonb_build_array(jsonb_build_object('image_url', v_img, 'is_primary', true))));
    v_id := (v->'data'->>'product_id')::bigint;
    if v_id is null then raise exception 'seed product failed: % %', p_name, v; end if;
    update products set popularity = p_pop, created_at = now() - make_interval(days => 60 - p_pop % 50) where product_id = v_id;
end $$;

-- ---- admin, customers, addresses ----
insert into admins (full_name, email, mobile) values ('Printnest Admin', 'admin@printnest.in', '9876500001');

insert into customers (full_name, email, mobile, created_at) values
 ('Rohan Mehta',    'rohan.mehta@example.com',   '9820011101', now() - interval '58 days'),
 ('Priya Nair',     'priya.nair@example.com',    '9845022202', now() - interval '47 days'),
 ('Arjun Reddy',    'arjun.reddy@example.com',   '9900033303', now() - interval '39 days'),
 ('Sneha Kulkarni', null,                        '9881044404', now() - interval '25 days'),
 ('Imran Sheikh',   'imran.sheikh@example.com',  '9967055505', now() - interval '14 days'),
 ('Kavita Joshi',   'kavita.joshi@example.com',  '9922066606', now() - interval '6 days');

insert into customer_addresses (customer_id, label, full_name, mobile, line1, line2, city, state, pincode, is_default)
select c.customer_id, a.label, c.full_name, c.mobile, a.line1, a.line2, a.city, a.state, a.pincode, a.is_default
from customers c join (values
 ('9820011101', 'Office', '204, Lotus Business Park, Andheri East', 'Near Metro Station', 'Mumbai', 'Maharashtra', '400069', true),
 ('9820011101', 'Home',   'B-12, Sea Breeze Apartments, Bandra West', null, 'Mumbai', 'Maharashtra', '400050', false),
 ('9845022202', 'Home',   '41, 2nd Cross, Indiranagar', 'Near 100 Feet Road', 'Bengaluru', 'Karnataka', '560038', true),
 ('9900033303', 'Shop',   'Shop 7, Abids Main Road', 'Opp. GPO', 'Hyderabad', 'Telangana', '500001', true),
 ('9881044404', 'Home',   'Flat 302, Kothrud Heights, Paud Road', null, 'Pune', 'Maharashtra', '411038', true),
 ('9967055505', 'Office', '18, Residency Road, Shivajinagar', null, 'Pune', 'Maharashtra', '411005', true),
 ('9922066606', 'Home',   '56, Sector 21, Vashi', null, 'Navi Mumbai', 'Maharashtra', '400703', true)
) as a(mobile, label, line1, line2, city, state, pincode, is_default) on a.mobile = c.mobile;

-- ---- categories ----
insert into categories (name, slug, description, image_url, sort_order, show_in_menu) values
 ('T-Shirts',         't-shirts',         'Custom logo T-shirts and polos for men and women. Choose colour, sizes and upload your logo.', '/assets/img/categories/t-shirts.svg', 1, true),
 ('School Uniforms',  'school-uniforms',  'School T-shirts and shirts with your school logo, in men and women sizes.',                      '/assets/img/categories/school-uniforms.svg', 2, true),
 ('Magnetic Badges',  'magnetic-badges',  'Name badges with a strong magnet fitting. No pin holes in clothes.',                              '/assets/img/categories/magnetic-badges.svg', 3, true),
 ('ID Cards',         'id-cards',         'Durable PVC ID cards for schools, offices and events.',                                           '/assets/img/categories/id-cards.svg', 4, true),
 ('Visiting Cards',   'visiting-cards',   'Premium business cards in matte, gloss, textured and spot UV finishes.',                          '/assets/img/categories/visiting-cards.svg', 5, false),
 ('Corporate Gifts',  'corporate-gifts',  'Branded pens, mugs and gifts with your company logo.',                                            '/assets/img/categories/corporate-gifts.svg', 6, true);

-- ---- products ----
select seed_product('t-shirts', 'Custom Round Neck T-Shirt', 'Soft 180 GSM cotton round neck tee with your logo. Men and women sizes, from 2 pieces.',
 'Combed cotton round neck T-shirt with your logo printed by DTF transfer. Choose a colour, enter the number of pieces for each size (men and women), upload your logo and we send a design preview for approval before printing.',
 399, 2, 1, 'pcs', true, 97, s_tiers6('[[3,369],[6,339],[11,309],[15,289],[20,269],[30,249],[50,229],[76,209]]'), jsonb_build_array(
  so('colour', 'Select Colour', true, jsonb_build_array(sc('Black','#111827','tshirt',true), sc('Navy','#1e3a8a','tshirt'), sc('Red','#dc2626','tshirt'), sc('Grey','#9ca3af','tshirt'), sc('White','#f8fafc','tshirt'), sc('Maroon','#7f1d1d','tshirt'), sc('Royal Blue','#2563eb','tshirt'), sc('Orange','#f97316','tshirt'))),
  s_sizes()) || s_design(), '/assets/img/products/tshirt-black.svg');
select seed_product('t-shirts', 'Custom Polo T-Shirt', 'Collared polo with embroidered or printed logo. Men and women sizes, from 2 pieces.',
 '100% cotton pique polo T-shirt for teams, showrooms and corporate events. Pick a colour, set quantities per size for men and women and upload your logo.',
 549, 2, 1, 'pcs', true, 93, s_tiers6('[[3,509],[6,469],[11,429],[15,409],[20,389],[30,359],[50,329],[76,309]]'), jsonb_build_array(
  so('colour', 'Select Colour', true, jsonb_build_array(sc('Black','#111827','polo',true), sc('Navy','#1e3a8a','polo'), sc('Red','#dc2626','polo'), sc('Grey','#9ca3af','polo'), sc('White','#f8fafc','polo'), sc('Maroon','#7f1d1d','polo'), sc('Royal Blue','#2563eb','polo'), sc('Orange','#f97316','polo'))),
  s_sizes()) || s_design(), '/assets/img/products/polo-black.svg');

select seed_product('school-uniforms', 'School T-Shirt', 'House and sports T-shirts with the school logo. Minimum 10 pieces.',
 'Durable school T-shirt with your school logo printed on the chest. Enter quantities per size for boys (men) and girls (women) sizes.',
 299, 10, 1, 'pcs', true, 74, s_tiers6('[[25,279],[50,259],[100,239],[200,219]]'), jsonb_build_array(
  so('colour', 'Select Colour', true, jsonb_build_array(sc('White','#f8fafc','schooltee',true), sc('Navy','#1e3a8a','schooltee'), sc('Sky Blue','#7dd3fc','schooltee'), sc('Red','#dc2626','schooltee'), sc('Green','#16a34a','schooltee'))),
  s_sizes()) || s_design(), '/assets/img/products/schooltee-white.svg');
select seed_product('school-uniforms', 'School Shirt', 'Half-sleeve school shirt with embroidered logo. Minimum 10 pieces.',
 'Cotton-blend school shirt with your school logo. Enter quantities per size for men and women sizes.',
 449, 10, 1, 'pcs', false, 61, s_tiers6('[[25,419],[50,389],[100,359],[200,329]]'), jsonb_build_array(
  so('colour', 'Select Colour', true, jsonb_build_array(sc('White','#f8fafc','schoolshirt',true), sc('Sky Blue','#7dd3fc','schoolshirt'), sc('Light Grey','#d1d5db','schoolshirt'), sc('Cream','#fef3c7','schoolshirt'))),
  s_sizes()) || s_design(), '/assets/img/products/schoolshirt-white.svg');

select seed_product('magnetic-badges', 'Magnetic Name Badge', 'Name badge with a strong magnet fitting and your logo. From 5 pieces.',
 'Domed gloss magnetic badge printed with your logo and name. No pin holes in uniforms. Popular with hotels, hospitals, retail and events.',
 199, 5, 1, 'pcs', true, 90, s_tiers6('[[10,169],[25,149],[50,129],[100,109]]'), jsonb_build_array(
  so('size', 'Size', true, jsonb_build_array(sv('Standard (70 x 25 mm)', 0, 'per_unit', true), sv('Large (75 x 38 mm)', 25))),
  so('shape', 'Shape', true, jsonb_build_array(sv('Rectangle', 0, 'per_unit', true), sv('Round', 0), sv('Custom shape (logo cut)', 500, 'flat'))),
  so('fitting', 'Fitting', true, jsonb_build_array(sv('Magnet', 0, 'per_unit', true), sv('Pin', -15))),
  jsonb_build_object('code', 'names', 'name', 'Names to print (one per line)', 'input_type', 'text', 'is_required', false)) || s_design());

select seed_product('id-cards', 'PVC ID Card', 'Durable PVC ID cards for schools, offices and events. From 10 pieces.',
 'CR80 size PVC cards printed in full colour with high-resolution detail. Optional lanyard for each card.',
 35, 10, 5, 'cards', false, 66, s_tiers6('[[50,29],[100,26],[250,22],[500,19]]'), jsonb_build_array(
  so('sides', 'Printing Side', true, jsonb_build_array(sv('Single Side', 0, 'per_unit', true), sv('Double Side', 8))),
  so('lanyard', 'Lanyard', true, jsonb_build_array(sv('Without Lanyard', 0, 'per_unit', true), sv('With Printed Lanyard', 25))) ) || s_design());

select seed_product('visiting-cards', 'Standard Visiting Cards', 'Classic 350 GSM cards with sharp printing. Packs of 100.',
 'Our best-selling business cards on thick 350 GSM board. Choose matte or gloss lamination and print on one or both sides.',
 1.5, 100, 100, 'cards', true, 80, s_tiers(500, 1.10, 1000, 0.85), jsonb_build_array(
  so('material', 'Paper / Material', true, jsonb_build_array(sv('350 GSM Matte', 0, 'per_unit', true), sv('350 GSM Gloss', 0.10), sv('Textured Linen', 0.60))),
  so('sides', 'Printing Side', true, jsonb_build_array(sv('Single Side', 0, 'per_unit', true), sv('Double Side', 0.30)))) || s_design());
select seed_product('visiting-cards', 'Premium Spot UV Visiting Cards', 'Velvet-touch 400 GSM cards with raised spot UV on your logo.',
 'A luxury card with soft-touch lamination and glossy spot UV highlights.',
 4.5, 100, 100, 'cards', false, 58, s_tiers(500, 3.60, 1000, 3.10), jsonb_build_array(
  so('material', 'Paper / Material', true, jsonb_build_array(sv('400 GSM Velvet Matte', 0, 'per_unit', true), sv('400 GSM Black Core', 1.20))),
  so('sides', 'Printing Side', true, jsonb_build_array(sv('Single Side', 0, 'per_unit', true), sv('Double Side', 0.80)))) || s_design());

select seed_product('corporate-gifts', 'Metal Pen with Logo', 'Premium metal ball pen laser-engraved with your logo. From 10 pieces.',
 'Smooth-writing metal pen in a gift box, laser engraved with your company name or logo. A popular corporate gift.',
 129, 10, 1, 'pcs', true, 70, s_tiers6('[[25,115],[50,99],[100,89],[250,79]]'), jsonb_build_array(
  so('colour', 'Pen Colour', true, jsonb_build_array(sc('Black','#111827','pen',true), sc('Silver','#cbd5e1','pen'), sc('Blue','#2563eb','pen'), sc('Gold','#ca8a04','pen')))) || s_design(), '/assets/img/products/pen-black.svg');
select seed_product('corporate-gifts', 'Printed Photo Mug', '11 oz ceramic mug with a full-wrap logo or photo print. From 2 pieces.',
 'Dishwasher-safe sublimation print on a premium 11 oz mug, delivered in a protective box.',
 249, 2, 1, 'pcs', false, 62, s_tiers6('[[12,199],[24,179],[48,169]]'), jsonb_build_array(
  so('type', 'Mug Type', true, jsonb_build_array(sv('White Ceramic', 0, 'per_unit', true), sv('Magic Colour-changing', 150)))) || s_design());

update products set compare_price = round(base_price * 1.07, 2) where category_id in (select category_id from categories where slug in ('t-shirts', 'school-uniforms'));
update products set compare_price = round(base_price * 1.1, 2) where compare_price is null;

-- ---- website content ----
insert into website_banners (title, subtitle, image_url, link_url, button_text, position, sort_order) values
 ('Your Logo. On T-Shirts.', 'Pick a colour, enter sizes for men and women, upload your logo. Order from just 2 pieces.', '/assets/img/banners/hero-1.svg', '/products?category=t-shirts', 'Shop T-Shirts', 'hero', 1),
 ('Magnetic Badges for Your Team', 'Neat name badges with a strong magnet. No pin holes. Order from 5 pieces.', '/assets/img/banners/hero-2.svg', '/products?category=magnetic-badges', 'Shop Badges', 'hero', 2),
 ('School Uniforms with Your Logo', 'School T-shirts and shirts in men and women sizes, bulk prices from 10 pieces.', '/assets/img/banners/hero-3.svg', '/products?category=school-uniforms', 'Shop Uniforms', 'hero', 3),
 ('Corporate Gifts that Get Remembered', 'Branded pens, mugs and more with your logo.', '/assets/img/banners/promo-1.svg', '/products?category=corporate-gifts', 'See Gifts', 'promo', 1),
 ('Bulk Order Discounts', 'The more you order, the less you pay per piece. See the price list on every product.', '/assets/img/banners/promo-2.svg', '/products', 'Start Shopping', 'promo', 2);

insert into website_settings (setting_key, setting_value) values
 ('site_name', 'Printnest'), ('tagline', 'Your logo on everything.'),
 ('contact_phone', '+91 98765 00001'), ('contact_email', 'hello@printnest.in'), ('whatsapp', '919876500001'),
 ('contact_address', 'Shop 12, Print Hub, MG Road, Pune, Maharashtra 411001'),
 ('promo_text', 'Free design approval before we print | GST invoice on every order'),
 ('about_text', 'Printnest is an online print shop for T-shirts, school uniforms, magnetic badges, ID cards, visiting cards and corporate gifts. Upload your logo, approve the design and we deliver across India.'),
 ('tax_percent', '18'), ('delivery_charge', '60'), ('free_delivery_threshold', '1500'), ('upi_id', 'printnest@upi');

-- ---- sample orders (created through the real cart + checkout functions) ----
-- item: {slug, qty?, picks:{code:label}, sizes:[{group,label,qty}]}
create function seed_order(p_mobile text, p_items jsonb, p_status text, p_pay text, p_method text, p_days int) returns void language plpgsql as $$
declare cid bigint; it jsonb; sels jsonb; pk record; r jsonb; v_oid bigint; v_stat text; k int := 0; v_t timestamptz := now() - make_interval(days => p_days);
    v_seq text[] := array['Pending','Confirmed','Processing','Printing','Ready for Dispatch','Shipped','Delivered']; v_pid bigint; v_opt bigint; q jsonb;
begin
    select customer_id into cid from customers where mobile = p_mobile;
    for it in select * from jsonb_array_elements(p_items) loop
        select product_id into v_pid from products where slug = it->>'slug';
        sels := '[]';
        for pk in select key as code, value as label from jsonb_each_text(coalesce(it->'picks', '{}')) loop
            sels := sels || (select jsonb_build_object('option_id', o.option_id, 'value_id', v.value_id)
                from product_options o join product_option_values v on v.option_id = o.option_id and v.label = pk.label where o.product_id = v_pid and o.code = pk.code);
        end loop;
        if it ? 'sizes' then
            select option_id into v_opt from product_options where product_id = v_pid and input_type = 'matrix';
            select jsonb_agg(jsonb_build_object('group', s->>'group', 'value_id', v.value_id, 'qty', (s->>'qty')::int)) into q
            from jsonb_array_elements(it->'sizes') s join product_option_values v on v.option_id = v_opt and (v.label = s->>'label' or v.label like (s->>'label') || ' (%');
            sels := sels || jsonb_build_object('option_id', v_opt, 'quantities', q);
        end if;
        r := fn_cart_add(cid, jsonb_build_object('product_id', v_pid, 'quantity', coalesce((it->>'qty')::int, 1), 'selections', sels));
        if r->>'result_code' <> '0' then raise exception 'seed cart failed: %', r; end if;
    end loop;
    r := fn_order_create(cid, jsonb_build_object('payment_method', p_method, 'customer_note', 'Please call before delivery.',
        'shipping_address', (select to_jsonb(a) - 'address_id' - 'customer_id' - 'created_at' - 'updated_at' - 'is_default' from customer_addresses a where a.customer_id = cid and a.is_default)));
    if r->>'result_code' <> '0' then raise exception 'seed order failed: %', r; end if;
    v_oid := (r->'data'->>'order_id')::bigint;
    update orders set created_at = v_t where order_id = v_oid;
    update order_status_history set changed_at = v_t where order_id = v_oid;
    update payments set created_at = v_t where order_id = v_oid;
    if p_status = 'Cancelled' then
        insert into order_status_history (order_id, status, note, changed_by_type, changed_at) values (v_oid, 'Cancelled', 'Cancelled at customer request', 'Admin', v_t + interval '3 hours');
        update orders set status = 'Cancelled', updated_at = v_t + interval '3 hours' where order_id = v_oid;
    else
        foreach v_stat in array v_seq loop
            exit when array_position(v_seq, v_stat) > array_position(v_seq, p_status);
            if v_stat = 'Pending' then continue; end if;
            k := k + 1;
            insert into order_status_history (order_id, status, note, changed_by_type, changed_at)
            values (v_oid, v_stat, case v_stat when 'Confirmed' then 'Design approved and order confirmed' when 'Printing' then 'Printing started'
                when 'Shipped' then 'Dispatched via courier' when 'Delivered' then 'Delivered to customer' end, 'Admin', v_t + make_interval(hours => k * 8));
        end loop;
        update orders set status = p_status, updated_at = v_t + make_interval(hours => k * 8) where order_id = v_oid;
    end if;
    update orders set payment_status = p_pay where order_id = v_oid;
    update payments set status = p_pay where order_id = v_oid;
end $$;

select seed_order('9820011101', '[{"slug":"custom-round-neck-t-shirt","picks":{"colour":"Navy"},"sizes":[{"group":"Men","label":"M","qty":3},{"group":"Men","label":"L","qty":2},{"group":"Women","label":"S","qty":2},{"group":"Women","label":"M","qty":1}]}]', 'Delivered', 'Paid', 'UPI', 40);
select seed_order('9820011101', '[{"slug":"magnetic-name-badge","qty":25,"picks":{"size":"Standard (70 x 25 mm)","shape":"Rectangle","fitting":"Magnet"}}]', 'Delivered', 'Paid', 'Bank Transfer', 28);
select seed_order('9845022202', '[{"slug":"custom-polo-t-shirt","picks":{"colour":"Black"},"sizes":[{"group":"Men","label":"L","qty":6},{"group":"Men","label":"XL","qty":4},{"group":"Men","label":"2XL","qty":2},{"group":"Women","label":"M","qty":3}]}]', 'Shipped', 'Paid', 'UPI', 9);
select seed_order('9845022202', '[{"slug":"printed-photo-mug","qty":12,"picks":{"type":"White Ceramic"}}]', 'Delivered', 'Paid', 'UPI', 22);
select seed_order('9900033303', '[{"slug":"school-t-shirt","picks":{"colour":"Sky Blue"},"sizes":[{"group":"Men","label":"S","qty":20},{"group":"Men","label":"M","qty":25},{"group":"Women","label":"S","qty":15},{"group":"Women","label":"M","qty":15}]}]', 'Printing', 'Pending', 'COD', 4);
select seed_order('9900033303', '[{"slug":"metal-pen-with-logo","qty":50,"picks":{"colour":"Blue"}}]', 'Cancelled', 'Refunded', 'UPI', 17);
select seed_order('9881044404', '[{"slug":"pvc-id-card","qty":100,"picks":{"sides":"Double Side","lanyard":"With Printed Lanyard"}}]', 'Processing', 'Paid', 'UPI', 3);
select seed_order('9967055505', '[{"slug":"school-shirt","picks":{"colour":"White"},"sizes":[{"group":"Men","label":"M","qty":10},{"group":"Women","label":"M","qty":10}]}]', 'Confirmed', 'Pending', 'Bank Transfer', 2);
select seed_order('9922066606', '[{"slug":"standard-visiting-cards","qty":500,"picks":{"material":"350 GSM Matte","sides":"Double Side"}}]', 'Pending', 'Pending', 'COD', 1);
select seed_order('9922066606', '[{"slug":"custom-round-neck-t-shirt","picks":{"colour":"Red"},"sizes":[{"group":"Women","label":"S","qty":2},{"group":"Women","label":"M","qty":3}]}]', 'Ready for Dispatch', 'Paid', 'UPI', 5);

-- ---- coupons ----
insert into coupons (code, description, discount_type, discount_value, min_order, max_discount, first_order_only) values
 ('FIRSTORDER', 'Extra 10% off on your first order (up to Rs.500)', 'percent', 10, 500, 500, true),
 ('BULK200',    'Rs.200 off on orders above Rs.3,000',               'flat',    200, 3000, null, false),
 ('WELCOME5',   '5% off on any order above Rs.1,000',                'percent', 5,  1000, 300, false);

drop function seed_order(text, jsonb, text, text, text, int);
drop function seed_product(text, text, text, text, numeric, int, int, text, boolean, int, jsonb, jsonb, text);
drop function sv(text, numeric, text, boolean);
drop function so(text, text, boolean, jsonb);
drop function sc(text, text, text, boolean);
drop function s_sizes(); drop function s_design(); drop function s_tiers(int, numeric, int, numeric); drop function s_tiers6(jsonb);
