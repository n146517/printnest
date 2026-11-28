-- Pincode directory access. Lookup order in the API: Redis/memory cache -> this table -> India Post API (then saved here).
set search_path = pn;

create table if not exists pincodes (
    pincode    char(6) primary key,
    state      varchar(80) not null,
    country    varchar(40) not null default 'India',
    cities     jsonb not null default '[]'::jsonb,
    areas      jsonb not null default '[]'::jsonb,
    updated_at timestamptz not null default now()
);

-- payload: pincode
create or replace function fn_pincode_get(p_user_id bigint, p_payload jsonb) returns jsonb language sql stable as $$
    select coalesce((select ok(jsonb_build_object('pincode', pincode, 'state', state, 'country', country, 'cities', cities, 'areas', areas))
                     from pincodes where pincode = p_payload->>'pincode'),
                    err(4, 'Pincode not found.'))
$$;

-- payload: pincode, state, country, cities[], areas[]
create or replace function fn_pincode_save(p_user_id bigint, p_payload jsonb) returns jsonb language plpgsql as $$
begin
    insert into pincodes (pincode, state, country, cities, areas)
    values (p_payload->>'pincode', p_payload->>'state', coalesce(nullif(p_payload->>'country', ''), 'India'),
            coalesce(p_payload->'cities', '[]'), coalesce(p_payload->'areas', '[]'))
    on conflict (pincode) do update set state = excluded.state, country = excluded.country, cities = excluded.cities, areas = excluded.areas, updated_at = now();
    return ok(null);
end $$;