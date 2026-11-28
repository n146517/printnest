-- Public order tracking (no login): order number + the mobile number or email used on the order. Returns no address or contact details.
set search_path = pn;

-- payload: order_number, contact (10-digit mobile or email)
create or replace function fn_order_track_public(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql stable as $$
declare o orders%rowtype; v_no text := upper(trim(p_payload->>'order_number')); v_c text := lower(trim(p_payload->>'contact')); v_mobile text;
begin
    v_mobile := right(regexp_replace(coalesce(v_c, ''), '\D', '', 'g'), 10);
    select * into o from orders where order_number = v_no
        and ((position('@' in v_c) > 0 and lower(coalesce(customer_email, '')) = v_c)
          or (position('@' in v_c) = 0 and length(v_mobile) = 10
              and (right(regexp_replace(coalesce(customer_mobile, ''), '\D', '', 'g'), 10) = v_mobile
                or right(regexp_replace(coalesce(shipping_address->>'mobile', ''), '\D', '', 'g'), 10) = v_mobile)));
    if not found then return err(4, 'We could not find an order with these details. Please check the order number and the mobile number or email used.'); end if;
    return ok(jsonb_build_object('order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status, 'payment_method', o.payment_method,
        'total_amount', o.total_amount, 'created_at', o.created_at, 'city', o.shipping_address->>'city', 'state', o.shipping_address->>'state',
        'items', coalesce((select jsonb_agg(jsonb_build_object('product_name', i.product_name, 'quantity', i.quantity) order by i.order_item_id) from order_items i where i.order_id = o.order_id), '[]'),
        'history', coalesce((select jsonb_agg(jsonb_build_object('status', h.status, 'note', h.note, 'changed_at', h.changed_at) order by h.changed_at, h.history_id)
            from order_status_history h where h.order_id = o.order_id), '[]')));
end $$;