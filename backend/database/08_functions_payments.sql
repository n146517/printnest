-- Online payments (Razorpay). The .NET API talks to the gateway and verifies signatures; these functions only record state.
set search_path = pn;

-- payload: order_id. Returns the data needed to create a gateway order. Only the owner of an unpaid Online order may pay.
create or replace function fn_payment_prepare(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare o orders%rowtype;
begin
    select * into o from orders where order_id = (p_payload->>'order_id')::bigint and customer_id = p_user_id;
    if not found then return err(4, 'Order not found.'); end if;
    if o.payment_method <> 'Online' then return err(3, 'This order is not an online payment order.'); end if;
    if o.payment_status = 'Paid' then return err(3, 'This order is already paid.'); end if;
    if o.status = 'Cancelled' then return err(3, 'This order was cancelled.'); end if;
    return ok(jsonb_build_object('order_id', o.order_id, 'order_number', o.order_number, 'amount', o.total_amount,
        'name', o.customer_name, 'email', o.customer_email, 'mobile', o.customer_mobile));
end $$;

-- payload: order_id, gateway_order_id. Remembers the gateway order on the pending payment row.
create or replace function fn_payment_attach(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    update payments set gateway_order_id = p_payload->>'gateway_order_id', status = 'Pending', updated_at = now()
    where payment_id = (select max(payment_id) from payments where order_id = (p_payload->>'order_id')::bigint)
      and exists (select 1 from orders where order_id = (p_payload->>'order_id')::bigint and customer_id = p_user_id);
    if not found then return err(4, 'Order not found.'); end if;
    return ok(null);
end $$;

-- payload: gateway_order_id, gateway_payment_id. p_user_id > 0 (customer verify) must own the order; 0 = webhook. Idempotent.
create or replace function fn_payment_mark_paid(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare pay payments%rowtype; o orders%rowtype;
begin
    select * into pay from payments where gateway_order_id = p_payload->>'gateway_order_id' order by payment_id desc limit 1 for update;
    if not found then return err(4, 'Payment not found.'); end if;
    select * into o from orders where order_id = pay.order_id for update;
    if p_user_id > 0 and o.customer_id <> p_user_id then return err(4, 'Payment not found.'); end if;
    if o.payment_status <> 'Paid' then
        update payments set status = 'Paid', reference = p_payload->>'gateway_payment_id', updated_at = now() where payment_id = pay.payment_id;
        update orders set payment_status = 'Paid', status = case when status = 'Pending' then 'Confirmed' else status end, updated_at = now() where order_id = o.order_id;
        if o.status = 'Pending' then
            insert into order_status_history (order_id, status, note, changed_by_type) values (o.order_id, 'Confirmed', 'Payment received online', 'System');
        end if;
    end if;
    return ok(order_json(o.order_id, false));
end $$;

-- payload: gateway_order_id. Records a failed attempt (customer may retry; a later success still marks the order Paid).
create or replace function fn_payment_failed(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    update payments set status = 'Failed', updated_at = now()
    where gateway_order_id = p_payload->>'gateway_order_id' and status = 'Pending'
      and exists (select 1 from orders o where o.order_id = payments.order_id and o.customer_id = p_user_id and o.payment_status <> 'Paid');
    return ok(null);
end $$;
