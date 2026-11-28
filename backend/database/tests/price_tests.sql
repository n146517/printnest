-- Price calculation tests. Runs inside a transaction and rolls back, so no data is changed.
-- Usage: psql -d printnest -v ON_ERROR_STOP=1 -f tests/price_tests.sql
set search_path = pn;
begin;
create temp table t_res (name text, expected text, actual text) on commit drop;

do $$
declare cat bigint; r jsonb; pid bigint; c_opt bigint; s_opt bigint; red bigint; blk bigint; s_m bigint; s_xl bigint; f_opt bigint; f_gl bigint; c jsonb;
    sizes jsonb;
begin
    select category_id into cat from categories limit 1;
    -- MRP 500, selling 400 (20% off), min 2, step 1; tiers: 5+ => 360, 10+ => 320
    -- Colour: Black +0, Red +20 per unit. Sizes: M +0, XL +30 per unit (M unavailable in Red). Finish: Glossy +100 flat.
    r := fn_admin_product_save(0, jsonb_build_object('category_id', cat, 'name', 'ZZ Price Test Tee', 'base_price', 400, 'compare_price', 500,
        'min_quantity', 2, 'quantity_step', 1, 'unit_label', 'pcs', 'is_available', true,
        'price_tiers', '[{"min_qty":5,"unit_price":360},{"min_qty":10,"unit_price":320}]'::jsonb,
        'options', jsonb_build_array(
            jsonb_build_object('code','colour','name','Select Colour','input_type','select','is_required',true,'values','[{"label":"Black","price_adjust":0,"price_mode":"per_unit","is_default":true},{"label":"Red","price_adjust":20,"price_mode":"per_unit"}]'::jsonb),
            jsonb_build_object('code','sizes','name','Sizes','input_type','matrix','is_required',true,'groups','["Men","Women"]'::jsonb,'values','[{"label":"M","price_adjust":0,"price_mode":"per_unit","unavailable_colours":["Red"]},{"label":"XL","price_adjust":30,"price_mode":"per_unit"}]'::jsonb),
            jsonb_build_object('code','finish','name','Finish','input_type','select','is_required',false,'values','[{"label":"Matte","price_adjust":0,"price_mode":"per_unit"},{"label":"Glossy","price_adjust":100,"price_mode":"flat"}]'::jsonb))));
    pid := (r->'data'->>'product_id')::bigint;
    select option_id into c_opt from product_options where product_id = pid and code = 'colour';
    select option_id into s_opt from product_options where product_id = pid and code = 'sizes';
    select option_id into f_opt from product_options where product_id = pid and code = 'finish';
    select value_id into blk from product_option_values where option_id = c_opt and label = 'Black';
    select value_id into red from product_option_values where option_id = c_opt and label = 'Red';
    select value_id into s_m from product_option_values where option_id = s_opt and label = 'M';
    select value_id into s_xl from product_option_values where option_id = s_opt and label = 'XL';
    select value_id into f_gl from product_option_values where option_id = f_opt and label = 'Glossy';

    -- 1. 2 x Black M => base 400 each = 800
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', c_opt, 'value_id', blk),
        jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Men','value_id',s_m,'qty',2)))));
    insert into t_res values ('2 x Black M = 800', '800.00', c->>'line_total');
    insert into t_res values ('quantity from size grid = 2', '2', c->>'quantity');

    -- 2. 5 x Black M => tier 360 => 1800
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', c_opt, 'value_id', blk),
        jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Men','value_id',s_m,'qty',5)))));
    insert into t_res values ('5 pcs uses 5+ tier (360) = 1800', '1800.00', c->>'line_total');

    -- 3. 10 pcs Red: 6 XL Men + 4 XL Women => (320 + 20) * 10 + 30 * 10 = 3700
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', c_opt, 'value_id', red),
        jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Men','value_id',s_xl,'qty',6), jsonb_build_object('group','Women','value_id',s_xl,'qty',4)))));
    insert into t_res values ('10 Red XL: tier 320 + colour 20 + size 30 = 3700', '3700.00', c->>'line_total');
    insert into t_res values ('10 Red XL unit price = 370', '370.00', c->>'unit_price');

    -- 4. Glossy flat +100 once: 2 Black M = 800 + 100 = 900
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', c_opt, 'value_id', blk), jsonb_build_object('option_id', f_opt, 'value_id', f_gl),
        jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Men','value_id',s_m,'qty',2)))));
    insert into t_res values ('flat +100 added once = 900', '900.00', c->>'line_total');

    -- 5. Below minimum (1 pc) => error
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', c_opt, 'value_id', blk),
        jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Men','value_id',s_m,'qty',1)))));
    insert into t_res values ('1 pc below minimum is rejected', 'false', c->>'valid');

    -- 6. Red M is not available
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', c_opt, 'value_id', red),
        jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Men','value_id',s_m,'qty',2)))));
    insert into t_res values ('Red + M is rejected', 'false', c->>'valid');

    -- 7. Missing required colour
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Men','value_id',s_m,'qty',2)))));
    insert into t_res values ('missing colour is rejected', 'false', c->>'valid');

    -- 8. Unknown size group is rejected
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', c_opt, 'value_id', blk),
        jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Kids','value_id',s_m,'qty',2)))));
    insert into t_res values ('unknown size group is rejected', 'false', c->>'valid');

    -- 9. Negative quantity is rejected
    c := calc_price(pid, 0, jsonb_build_array(jsonb_build_object('option_id', c_opt, 'value_id', blk),
        jsonb_build_object('option_id', s_opt, 'quantities', jsonb_build_array(jsonb_build_object('group','Men','value_id',s_m,'qty',5), jsonb_build_object('group','Men','value_id',s_xl,'qty',-3)))));
    insert into t_res values ('negative size quantity is rejected', 'false', c->>'valid');

    -- 10. Totals: GST is included in the price; delivery is charged below the free-delivery threshold
    update website_settings set setting_value = '18' where setting_key = 'tax_percent';
    update website_settings set setting_value = '1000' where setting_key = 'free_delivery_threshold';
    update website_settings set setting_value = '60' where setting_key = 'delivery_charge';
    c := calc_totals(800);
    insert into t_res values ('800: GST inside = 122.03', '122.03', c->>'tax_amount');
    insert into t_res values ('800: delivery 60 => total 860', '860', c->>'total_amount');
    c := calc_totals(1800, 200);
    insert into t_res values ('1800 - coupon 200 = 1600, free delivery', '1600', c->>'total_amount');
    insert into t_res values ('GST on 1600 = 244.07', '244.07', c->>'tax_amount');
    c := calc_totals(1100, 200);
    insert into t_res values ('after coupon 900 < 1000 => delivery charged, total 960', '960', c->>'total_amount');
end $$;

select case when expected = actual then 'PASS' else 'FAIL' end as result, name, expected, actual from t_res;
select count(*) filter (where expected = actual) as passed, count(*) filter (where expected is distinct from actual) as failed from t_res;
rollback;