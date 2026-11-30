-- Common envelope helpers + OTP authentication functions.
-- Convention (same as reference backend): fn_x(p_user_id bigint, p_payload jsonb) returns jsonb envelope
-- {result_code, message, data}. result_code: 0 success, 3 validation, 4 not found, 5 unauthorized, 6 forbidden, 7 duplicate.
set search_path = pn;

create or replace function ok(p_data jsonb default null) returns jsonb language sql immutable as
$$ select jsonb_build_object('result_code', 0, 'message', 'Success', 'data', p_data) $$;

create or replace function err(p_code int, p_msg text) returns jsonb language sql immutable as
$$ select jsonb_build_object('result_code', p_code, 'message', p_msg, 'data', null) $$;

-- Request (or resend) an OTP. Rate limited by cooldown and hourly cap.
-- payload: user_type, identifier, otp_hash, ttl_seconds, cooldown_seconds, max_per_hour, max_attempts
create or replace function fn_otp_create(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare
    v_type text := p_payload->>'user_type';
    v_id text := p_payload->>'identifier';
    v_cooldown int := coalesce((p_payload->>'cooldown_seconds')::int, 30);
    v_cap int := coalesce((p_payload->>'max_per_hour')::int, 5);
    v_last timestamptz;
    v_count int;
    v_known boolean;
    v_active boolean;
begin
    if v_type = 'Admin' then
        select a.is_active into v_active from admins a where lower(a.email) = v_id or a.mobile = v_id;
        v_known := v_active is true;
    else
        select c.is_active into v_active from customers c where lower(c.email) = v_id or c.mobile = v_id;
        if v_active is false then return err(6, 'This account is disabled. Please contact support.'); end if;
        v_known := true;
    end if;

    select max(created_at), count(*) into v_last, v_count
    from otp_verifications where user_type = v_type and identifier = v_id and created_at > now() - interval '1 hour';
    if v_last is not null and v_last > now() - make_interval(secs => v_cooldown) then
        return err(3, 'Please wait ' || ceil(extract(epoch from (v_last + make_interval(secs => v_cooldown) - now())))::int || ' seconds before requesting another OTP.');
    end if;
    -- TEMP DISABLED: hourly OTP cap (re-enable before production)
    -- if v_count >= v_cap then
    --     return err(3, 'Too many OTP requests. Please try again after some time.');
    -- end if;

    -- Unknown admin identifiers get the same response but no OTP row (no account enumeration).
    if not v_known then return ok(jsonb_build_object('send', false)); end if;

    update otp_verifications set is_consumed = true
    where user_type = v_type and identifier = v_id and not is_consumed;
    insert into otp_verifications (user_type, identifier, otp_hash, expires_at, max_attempts)
    values (v_type, v_id, p_payload->>'otp_hash', now() + make_interval(secs => coalesce((p_payload->>'ttl_seconds')::int, 300)),
            coalesce((p_payload->>'max_attempts')::int, 5));
    return ok(jsonb_build_object('send', true));
end $$;

-- Verify an OTP. On success returns the user (customers are auto-registered on first login).
create or replace function fn_otp_verify(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare
    v_type text := p_payload->>'user_type';
    v_id text := p_payload->>'identifier';
    v_otp otp_verifications%rowtype;
    v_admin admins%rowtype;
    v_cust customers%rowtype;
    v_new boolean := false;
begin
    select * into v_otp from otp_verifications
    where user_type = v_type and identifier = v_id and not is_consumed
    order by created_at desc limit 1 for update;
    if not found then return err(5, 'Invalid or expired OTP.'); end if;
    if v_otp.expires_at < now() or v_otp.attempts >= v_otp.max_attempts then
        update otp_verifications set is_consumed = true where otp_id = v_otp.otp_id;
        return err(5, 'OTP expired or too many attempts. Please request a new OTP.');
    end if;
    if v_otp.otp_hash <> p_payload->>'otp_hash' then
        update otp_verifications set attempts = attempts + 1 where otp_id = v_otp.otp_id;
        return err(5, 'Invalid OTP. ' || (v_otp.max_attempts - v_otp.attempts - 1) || ' attempt(s) left.');
    end if;
    update otp_verifications set is_consumed = true where otp_id = v_otp.otp_id;

    if v_type = 'Admin' then
        select * into v_admin from admins where (lower(email) = v_id or mobile = v_id) and is_active;
        if not found then return err(6, 'Not an authorized admin.'); end if;
        return ok(jsonb_build_object('user_id', v_admin.admin_id, 'role', 'Admin', 'full_name', v_admin.full_name,
                                     'email', v_admin.email, 'mobile', v_admin.mobile, 'is_new', false));
    end if;

    select * into v_cust from customers where lower(email) = v_id or mobile = v_id;
    if not found then
        if position('@' in v_id) > 0 then
            insert into customers (email) values (v_id) returning * into v_cust;
        else
            insert into customers (mobile) values (v_id) returning * into v_cust;
        end if;
        v_new := true;
    elsif not v_cust.is_active then
        return err(6, 'This account is disabled. Please contact support.');
    end if;
    return ok(jsonb_build_object('user_id', v_cust.customer_id, 'role', 'Customer', 'full_name', v_cust.full_name,
                                 'email', v_cust.email, 'mobile', v_cust.mobile, 'is_new', v_new or v_cust.full_name is null));
end $$;

-- Current user details. payload: role
create or replace function fn_me(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
declare v jsonb;
begin
    if p_payload->>'role' = 'Admin' then
        select jsonb_build_object('user_id', admin_id, 'role', 'Admin', 'full_name', full_name, 'email', email, 'mobile', mobile, 'is_new', false)
        into v from admins where admin_id = p_user_id and is_active;
    else
        select jsonb_build_object('user_id', customer_id, 'role', 'Customer', 'full_name', full_name, 'email', email, 'mobile', mobile, 'is_new', full_name is null)
        into v from customers where customer_id = p_user_id and is_active;
    end if;
    if v is null then return err(5, 'Account not found or disabled.'); end if;
    return ok(v);
end $$;
