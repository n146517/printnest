-- Printnest.in schema. Plain SQL scripts (no EF migrations). Re-runnable: drops and recreates schema "pn".
drop schema if exists pn cascade;
create schema pn;
set search_path = pn;

create table admins (
    admin_id    bigint generated always as identity primary key,
    full_name   varchar(120) not null,
    email       varchar(200),
    mobile      varchar(15),
    is_active   boolean not null default true,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    constraint ck_admin_contact check (email is not null or mobile is not null)
);
create unique index ux_admins_email on admins (lower(email)) where email is not null;
create unique index ux_admins_mobile on admins (mobile) where mobile is not null;

create table customers (
    customer_id bigint generated always as identity primary key,
    full_name   varchar(120),
    email       varchar(200),
    mobile      varchar(15),
    is_active   boolean not null default true,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    constraint ck_customer_contact check (email is not null or mobile is not null)
);
create unique index ux_customers_email on customers (lower(email)) where email is not null;
create unique index ux_customers_mobile on customers (mobile) where mobile is not null;

create table customer_addresses (
    address_id  bigint generated always as identity primary key,
    customer_id bigint not null references customers(customer_id) on delete cascade,
    label       varchar(40) not null default 'Home',
    full_name   varchar(120) not null,
    mobile      varchar(15) not null,
    line1       varchar(200) not null,
    line2       varchar(200),
    city        varchar(80) not null,
    state       varchar(80) not null,
    pincode     varchar(10) not null,
    is_default  boolean not null default false,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);
create index ix_addresses_customer on customer_addresses (customer_id);

create table otp_verifications (
    otp_id       bigint generated always as identity primary key,
    user_type    varchar(10) not null check (user_type in ('Customer','Admin')),
    identifier   varchar(200) not null,          -- lower-cased email or mobile
    otp_hash     varchar(128) not null,          -- HMAC-SHA256, never the plain OTP
    expires_at   timestamptz not null,
    attempts     int not null default 0,
    max_attempts int not null default 5,
    is_consumed  boolean not null default false,
    created_at   timestamptz not null default now()
);
create index ix_otp_lookup on otp_verifications (user_type, identifier, created_at desc);

create table categories (
    category_id bigint generated always as identity primary key,
    name        varchar(120) not null,
    slug        varchar(140) not null unique,
    description text,
    image_url   varchar(400),
    sort_order  int not null default 0,
    is_active   boolean not null default true,
    show_in_menu boolean not null default false,   -- shown in the website header menu
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);
create unique index ux_categories_name on categories (lower(name));

create table products (
    product_id        bigint generated always as identity primary key,
    category_id       bigint not null references categories(category_id),
    name              varchar(160) not null,
    slug              varchar(180) not null unique,
    short_description varchar(300),
    description       text,
    base_price        numeric(12,2) not null check (base_price >= 0),   -- price per unit
    compare_price     numeric(12,2) check (compare_price >= 0),         -- MRP per unit shown struck-through (optional)
    min_quantity      int not null default 1 check (min_quantity >= 1),
    quantity_step     int not null default 1 check (quantity_step >= 1),
    unit_label        varchar(20) not null default 'pcs',
    is_available      boolean not null default true,
    is_featured       boolean not null default false,
    popularity        int not null default 0,
    is_active         boolean not null default true,
    created_at        timestamptz not null default now(),
    updated_at        timestamptz not null default now()
);
create index ix_products_category on products (category_id);
create index ix_products_listing on products (is_active, is_available);

create table product_images (
    image_id   bigint generated always as identity primary key,
    product_id bigint not null references products(product_id) on delete cascade,
    image_url  varchar(400) not null,
    sort_order int not null default 0,
    is_primary boolean not null default false
);
create index ix_product_images_product on product_images (product_id);

-- Quantity-based pricing: unit price applies when quantity >= min_qty.
create table product_price_tiers (
    tier_id    bigint generated always as identity primary key,
    product_id bigint not null references products(product_id) on delete cascade,
    min_qty    int not null check (min_qty >= 1),
    unit_price numeric(12,2) not null check (unit_price >= 0),
    unique (product_id, min_qty)
);

-- input_type: select (choose a value, e.g. colour/material), file (artwork upload), text (free text),
-- matrix (quantity per size for each group such as Men / Women; total quantity = sum of the grid)
create table product_options (
    option_id  bigint generated always as identity primary key,
    product_id bigint not null references products(product_id) on delete cascade,
    code       varchar(30) not null,   -- size, material, printing_type, sides, color_mode, artwork, instructions ...
    name       varchar(80) not null,
    input_type varchar(10) not null check (input_type in ('select','file','text','matrix')),
    is_required boolean not null default false,
    groups     jsonb not null default '[]'::jsonb,   -- matrix groups, e.g. ["Men","Women"]
    sort_order int not null default 0,
    unique (product_id, code)
);

-- price_mode: per_unit (added to unit price) or flat (added once to the line)
create table product_option_values (
    value_id     bigint generated always as identity primary key,
    option_id    bigint not null references product_options(option_id) on delete cascade,
    label        varchar(120) not null,
    price_adjust numeric(12,2) not null default 0,
    price_mode   varchar(10) not null default 'per_unit' check (price_mode in ('per_unit','flat')),
    is_default   boolean not null default false,
    sort_order   int not null default 0,
    is_active    boolean not null default true,
    color_hex    varchar(9),      -- swatch colour for colour options
    image_url    varchar(400),    -- product image shown when this value (colour) is selected
    unavailable_colours jsonb not null default '[]'::jsonb   -- size values only: colour labels this size is NOT available in
);
create index ix_option_values_option on product_option_values (option_id);

create table uploaded_files (
    file_id       bigint generated always as identity primary key,
    customer_id   bigint references customers(customer_id),
    original_name varchar(255) not null,
    stored_name   varchar(80) not null unique,
    content_type  varchar(100) not null,
    size_bytes    bigint not null,
    purpose       varchar(20) not null default 'artwork',
    order_item_id bigint,
    created_at    timestamptz not null default now()
);
create index ix_uploaded_files_customer on uploaded_files (customer_id);

create table carts (
    cart_id     bigint generated always as identity primary key,
    customer_id bigint not null unique references customers(customer_id) on delete cascade,
    coupon_code varchar(30),
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create table cart_items (
    cart_item_id bigint generated always as identity primary key,
    cart_id      bigint not null references carts(cart_id) on delete cascade,
    product_id   bigint not null references products(product_id),
    quantity     int not null check (quantity >= 1),
    selections   jsonb not null default '[]'::jsonb,   -- [{option_id, value_id?, text?, file_id?}]
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now()
);
create index ix_cart_items_cart on cart_items (cart_id);

create sequence order_no_seq start 1001;

create table orders (
    order_id         bigint generated always as identity primary key,
    order_number     varchar(24) not null unique,
    customer_id      bigint not null references customers(customer_id),
    customer_name    varchar(120) not null,
    customer_mobile  varchar(15),
    customer_email   varchar(200),
    status           varchar(20) not null default 'Pending'
        check (status in ('Pending','Confirmed','Processing','Printing','Ready for Dispatch','Shipped','Delivered','Cancelled')),
    payment_status   varchar(20) not null default 'Pending'
        check (payment_status in ('Pending','Paid','Failed','Refunded')),
    payment_method   varchar(20) not null default 'COD' check (payment_method in ('COD','UPI','Bank Transfer','Online')),
    subtotal         numeric(12,2) not null,      -- goods total, GST included
    tax_percent      numeric(5,2) not null,
    tax_amount       numeric(12,2) not null,      -- GST contained in (subtotal - discount)
    delivery_charge  numeric(12,2) not null,
    discount_amount  numeric(12,2) not null default 0,
    coupon_code      varchar(30),
    total_amount     numeric(12,2) not null,
    shipping_address jsonb not null,
    billing_address  jsonb not null,
    customer_note    text,
    admin_notes      text,
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now()
);
create index ix_orders_customer on orders (customer_id, created_at desc);
create index ix_orders_status on orders (status);
create index ix_orders_created on orders (created_at desc);

create table order_items (
    order_item_id bigint generated always as identity primary key,
    order_id      bigint not null references orders(order_id) on delete cascade,
    product_id    bigint not null references products(product_id),
    product_name  varchar(160) not null,
    quantity      int not null check (quantity >= 1),
    unit_price    numeric(12,2) not null,
    line_total    numeric(12,2) not null
);
create index ix_order_items_order on order_items (order_id);

create table order_item_customizations (
    customization_id bigint generated always as identity primary key,
    order_item_id    bigint not null references order_items(order_item_id) on delete cascade,
    option_name      varchar(80) not null,
    value_label      varchar(300),
    price_adjust     numeric(12,2) not null default 0,
    price_mode       varchar(10),
    file_id          bigint references uploaded_files(file_id)
);
create index ix_customizations_item on order_item_customizations (order_item_id);

alter table uploaded_files add constraint fk_files_order_item
    foreign key (order_item_id) references order_items(order_item_id) on delete set null;

create table order_status_history (
    history_id      bigint generated always as identity primary key,
    order_id        bigint not null references orders(order_id) on delete cascade,
    status          varchar(20) not null,
    note            text,
    changed_by_type varchar(10) not null default 'System',
    changed_at      timestamptz not null default now()
);
create index ix_status_history_order on order_status_history (order_id, changed_at);

create table payments (
    payment_id bigint generated always as identity primary key,
    order_id   bigint not null references orders(order_id) on delete cascade,
    method     varchar(20) not null,
    amount     numeric(12,2) not null,
    status     varchar(20) not null default 'Pending',
    reference  varchar(80),
    gateway_order_id varchar(60),   -- Razorpay order id (order_xxx); reference holds the gateway payment id (pay_xxx)
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index ix_payments_gateway_order on payments (gateway_order_id);
create index ix_payments_order on payments (order_id);

-- Pincode directory. Filled on first lookup from the India Post API (write-through), so every pincode is fetched at most once.
create table pincodes (
    pincode    char(6) primary key,
    state      varchar(80) not null,
    country    varchar(40) not null default 'India',
    cities     jsonb not null default '[]'::jsonb,   -- districts for this pincode
    areas      jsonb not null default '[]'::jsonb,   -- post office / area names
    updated_at timestamptz not null default now()
);

create table website_banners (
    banner_id  bigint generated always as identity primary key,
    title      varchar(160) not null,
    subtitle   varchar(300),
    image_url  varchar(400),
    link_url   varchar(300),
    button_text varchar(40),
    position   varchar(10) not null default 'hero' check (position in ('hero','promo')),
    sort_order int not null default 0,
    is_active  boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table website_settings (
    setting_key   varchar(60) primary key,
    setting_value text not null default '',
    updated_at    timestamptz not null default now()
);

-- Functions resolve unqualified names through this path (applies to new connections).
do $$ begin execute format('alter database %I set search_path = pn, public', current_database()); end $$;

-- Discount coupons managed by admin; applied in cart/checkout.
create table coupons (
    coupon_id       bigint generated always as identity primary key,
    code            varchar(30) not null,
    description     varchar(200),
    discount_type   varchar(10) not null check (discount_type in ('percent','flat')),
    discount_value  numeric(12,2) not null check (discount_value > 0),
    min_order       numeric(12,2) not null default 0,
    max_discount    numeric(12,2),
    first_order_only boolean not null default false,
    starts_at       timestamptz,
    ends_at         timestamptz,
    usage_limit     int,
    used_count      int not null default 0,
    is_active       boolean not null default true,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);
create unique index ux_coupons_code on coupons (upper(code));

-- Product reviews. Customers can review products they received; admin can hide or delete.
create table product_reviews (
    review_id     bigint generated always as identity primary key,
    product_id    bigint not null references products(product_id) on delete cascade,
    customer_id   bigint references customers(customer_id) on delete set null,
    reviewer_name varchar(80) not null,
    rating        int not null check (rating between 1 and 5),
    comment       varchar(1000),
    image_url     varchar(400),
    is_verified   boolean not null default false,
    is_approved   boolean not null default true,
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now()
);
create unique index ux_review_customer_product on product_reviews (product_id, customer_id) where customer_id is not null;
create index ix_reviews_product on product_reviews (product_id, is_approved, created_at desc);
