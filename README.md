# Printnest.in

Custom printing and online ordering site for all of India (T-shirts, school uniforms, magnetic badges, ID cards, visiting cards, corporate gifts).
ASP.NET Core Web API (Controller -> BL -> DA -> PostgreSQL functions), Angular 20, PostgreSQL, Redis, Docker.

## Features
**Customer**
- Browse without login; the cart is kept in the browser and moved into the account at checkout. Login (OTP popup) is asked only when the customer proceeds to checkout.
- Product page: colours with images, size grid (Men / Women), logo upload and live design preview, quantity-based prices. A size can be marked unavailable in specific colours.
- OTP login with a **4-digit** code (mobile or email, no passwords). The mobile number is Indian (+91 is fixed; the site delivers across India only).
- One My Account page: details + saved delivery addresses. Address form fills **State, City list and area from the pincode** (cached, stored in PostgreSQL); State -> City dropdowns also work without a pincode.
- Checkout with **Razorpay online payment** (UPI, cards, netbanking, wallets) plus COD / UPI / bank transfer. Unpaid online orders can be paid later from the order page.
- **Track order without login** at `/track-order` (order number + the mobile or email used). Logged-in customers see the same timeline under My Orders.
- Field-level validation on login, address and profile forms (mobile, email, name, pincode, state, city).

**Admin** (`/admin/login`)
- Products with MRP + offer % (selling price is calculated), automatic bulk-discount tiers, colour list with codes, "T-shirt quick setup", size availability per colour.
- Categories, pricing (tax %, delivery), coupons, reviews, banners, site content, orders (status, payment) and customers.

## Prerequisites
.NET 10 SDK, Node 22.22+ / 24.15+ (Angular 20), PostgreSQL 16+. Docker is optional (see below).

## 1. Database
```powershell
cd backend\database
.\setup-db.ps1 -Password <postgres password>     # creates DB "printnest", schema "pn", functions and sample data
```
Re-runnable; it **resets schema `pn`**. Plain SQL, no EF migrations, run in name order:

| Script | Purpose |
|---|---|
| `01_schema.sql` | tables (incl. `payments`, `pincodes`) |
| `02_functions_auth.sql` | OTP login |
| `03_functions_catalog.sql` | price calculation (`calc_price`), catalog |
| `04_functions_products_account.sql` | product detail, quote, profile, addresses |
| `05_functions_cart_orders.sql` | cart and orders |
| `06_functions_admin.sql`, `06_functions_reviews_coupons.sql` | admin, reviews, coupons |
| `07_seed_data.sql` | sample products and customers |
| `08_functions_payments.sql` | online payment state (Razorpay) |
| `09_functions_pincode.sql` | pincode directory |
| `10_functions_track.sql` | public order tracking |

Price calculation tests (rolled back, change no data): `psql -d printnest -v ON_ERROR_STOP=1 -f backend/database/tests/price_tests.sql` (16 cases).

## 2. Backend (http://localhost:5100, Swagger at /swagger in Development)
Create `backend\Printnest.WebServices.RestAPI\config\appsettings.Development.json` (git-ignored):
```json
{
  "ConnectionStrings": { "Default": "Host=localhost;Port=5432;Database=printnest;Username=postgres;Password=YOUR_PASSWORD" },
  "Jwt": { "Key": "at-least-32-random-characters-here-xxxxxxxx" },
  "Otp": { "DevMode": true, "DevCode": "1234", "HmacKey": "any-random-secret" }
}
```
Run from Visual Studio (F5) or `dotnet run` in `backend\Printnest.WebServices.RestAPI`. **Restart the API after pulling changes** (new endpoints and the 4-digit OTP).
Environment variables override files: `PRINTNEST_DB_CONNECTION`, `Jwt__Key`, `Otp__HmacKey`, `Redis__Connection`, `Razorpay__KeyId` ...

## 3. Frontend (http://localhost:4200)
```powershell
cd frontend
npm install
npm start        # proxies /api and /media to the backend
```
Source layout: `src/app/customer/{home,catalog,cart,checkout,orders,account,info}`, `src/app/admin/{dashboard,orders,products,categories,pricing,customers,coupons,reviews,content}`, `auth`, `layouts`, `shared`, `core`.

## Login (OTP only, no passwords)
- Development: the fixed 4-digit `Otp:DevCode` (**1234**) is accepted. `Otp:DevMode` is refused outside Development.
- Customer: `/login` or the login popup (any mobile or email; new numbers are registered automatically). Sample customer: 9820011101.
- Admin: `/admin/login` with `admin@printnest.in` or `9876500001`. Only rows in the `admins` table can sign in. The same number can be both an admin and a customer; the page you log in from decides which account opens.
- Production: set `Otp:DevMode=false` and configure delivery:
  - SMS: `Sms:Url`, an HTTP gateway URL with `{mobile}`, `{otp}` and/or `{message}` placeholders, plus `Sms:AuthHeader` if needed.
  - Email: `Smtp:*`.
  OTPs are stored as HMAC hashes, expire in 5 minutes, and are never returned or logged. Limits: 30 s between requests, 5 per hour per number, 5 wrong attempts.

## Online payment (Razorpay)
Add your keys (never commit them), for example as environment variables or in `appsettings.Development.json`:
```json
"Razorpay": { "KeyId": "rzp_test_xxx", "KeySecret": "xxx", "WebhookSecret": "xxx" }
```
Without keys the "Pay Online" option is hidden. Flow: order is created -> server creates the Razorpay order -> customer pays in Razorpay Checkout -> server verifies the signature (HMAC-SHA256) and marks the order Paid. In the Razorpay dashboard add the webhook `https://<your-domain>/api/payments/razorpay/webhook` (events `payment.captured`, `order.paid`) so payments are recorded even if the customer closes the browser.

## Docker (PostgreSQL + Redis + API + web)
```powershell
copy .env.example .env      # set DB_PASSWORD, JWT_KEY, OTP_HMAC_KEY (and SMS/SMTP, Razorpay keys for production)
docker compose up -d --build
```
Open http://localhost:8080 (nginx serves the Angular app and proxies `/api` and `/media` to the API; the API and database are not published).
- The database is created from `backend/database/*.sql` on the first start with an empty volume. To reset: `docker compose down -v`.
- Trying it without an SMS provider: set `APP_ENV=Development` and `OTP_DEV_MODE=true` in `.env` (every OTP is `1234`). Never do this on a public server.
- Uploaded artwork is kept in the `appdata` volume, database in `pgdata`.
- Local development with only PostgreSQL + Redis in Docker: `docker compose -f docker-compose.dev.yml up -d` (see the comments in that file).

## Performance and caching
Cache storage is Redis when `Redis:Connection` is set (docker compose sets it), otherwise an in-memory cache. If Redis is down the API keeps working from PostgreSQL.

| What | Where | Lifetime |
|---|---|---|
| Home, categories, settings, product list/detail | Redis, cleared when an admin saves a product, category, banner, setting or review | 1-30 min |
| Price quotes (product page, cart) | Redis, same invalidation (requests with uploaded files are not cached) | 1 min |
| Product reviews list | Redis, cleared when a review is saved or moderated | 2 min |
| Pincode directory | Redis -> `pn.pincodes` table -> India Post API (each pincode fetched once, then stored) | 30 days |
| Admin dashboard | Redis | 30 s |
| Rate limits (OTP 30/min, pincode 90/min, payments 60/min, order tracking 20/min per IP) | Redis counters, shared by all API containers | 1 min window |
| Categories in the browser | Angular `Api.getCached` | 5 min |

Never cached: cart, orders, profile, addresses, login/OTP, payments (user-specific or money-related).
The browser shows a thin progress bar for slow requests, and loading spinners turn into a "Try again" message after 8 seconds or on a failed request, so a page never hangs.
nginx (Docker) gzip-compresses responses, caches hashed JS/CSS for a year and always revalidates `index.html`.

## Notes
- Prices include GST; the GST part is shown as "included". Free delivery above the configured amount.
- Reviews are written only by customers who received the product. No sample reviews are shipped.
- Uploaded logos/artwork are private (owner and admin only). Site images are served from `/media`.
