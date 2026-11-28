# Printnest.in

Custom printing and online ordering site (T-shirts, school uniforms, magnetic badges, ID cards, visiting cards, corporate gifts).
ASP.NET Core Web API (Controller -> BL -> DA -> PostgreSQL functions) and Angular.

## Prerequisites
.NET 10 SDK, Node 22.22+ / 24.15+ (Angular 20), PostgreSQL 16+.

## 1. Database
```powershell
cd backend\database
.\setup-db.ps1 -Password <postgres password>     # creates DB "printnest", schema "pn", functions and sample data
```
Re-runnable; it resets schema `pn`. Scripts `01_schema.sql` ... `07_seed_data.sql` (plain SQL, no EF migrations).

## 2. Backend (http://localhost:5100, Swagger at /swagger in Development)
Create `backend\Printnest.WebServices.RestAPI\config\appsettings.Development.json` (git-ignored):
```json
{
  "ConnectionStrings": { "Default": "Host=localhost;Port=5432;Database=printnest;Username=postgres;Password=YOUR_PASSWORD" },
  "Jwt": { "Key": "at-least-32-random-characters-here-xxxxxxxx" },
  "Otp": { "DevMode": true, "DevCode": "123456", "HmacKey": "any-random-secret" }
}
```
Run from Visual Studio (F5) or `dotnet run` in `backend\Printnest.WebServices.RestAPI`.
Environment variables override files: `PRINTNEST_DB_CONNECTION`, `Jwt__Key`, `Otp__HmacKey`.

## 3. Frontend (http://localhost:4200)
```powershell
cd frontend
npm install
npm start        # proxies /api and /media to the backend
```

## Login (OTP only, no passwords)
- Development: the fixed code `Otp:DevCode` (123456) is accepted. `Otp:DevMode` is refused outside Development.
- Customer: `/login` (any mobile or email; new numbers are registered automatically). Sample customer: 9820011101.
- Admin: `/admin/login` with `admin@printnest.in` or `9876500001`. Only rows in the `admins` table can sign in.
- Production: set `Otp:DevMode=false` and configure `Smtp:*` (email) and `Sms:Url` (HTTP SMS gateway with `{mobile}` and `{message}`). OTPs are stored as HMAC hashes and never returned or logged.

## What the admin controls (all shown on the website immediately)
Products (price per piece, MRP, quantity price tiers, colours with swatch + image, size grids such as Men/Women, logo options),
categories (incl. header menu), pricing (tax %, delivery), coupons, reviews (hide/delete), banners and site information, orders and customers.

## Notes
- Prices include GST; the GST part is shown as "included". Visitors can add to cart without logging in; the cart moves into the account at checkout.
- Reviews are written only by customers who received the product. No sample reviews are shipped.
- Uploaded logos/artwork are private (owner and admin only). Site images are served from `/media`.

## Docker (PostgreSQL + Redis + API + web)
```powershell
copy .env.example .env      # set DB_PASSWORD, JWT_KEY, OTP_HMAC_KEY (and SMS/SMTP, Razorpay keys for production)
docker compose up -d --build
```
Open http://localhost:8080 (nginx serves the Angular app and proxies `/api` and `/media` to the API; the API and database are not published).
- The database is created from `backend/database/*.sql` on the first start with an empty volume. To reset: `docker compose down -v`.
- Trying it without an SMS provider: set `APP_ENV=Development` and `OTP_DEV_MODE=true` in `.env` (every OTP is `1234`). Never do this on a public server.
- Uploaded artwork is kept in the `appdata` volume, database in `pgdata`.

## Performance and caching
Cache storage is Redis when `Redis:Connection` is set (docker compose sets it), otherwise an in-memory cache. If Redis is down the API keeps working from PostgreSQL.
| What | Where | Lifetime |
|---|---|---|
| Home, categories, settings, product list/detail | Redis, cleared when an admin saves a product, category, banner, setting or review | 1-30 min |
| Price quotes (product page, cart) | Redis, same invalidation (requests with uploaded files are not cached) | 1 min |
| Product reviews list | Redis, cleared when a review is saved or moderated | 2 min |
| Pincode directory | Redis -> `pn.pincodes` table -> India Post API (each pincode fetched once, then stored) | 30 days |
| Admin dashboard | Redis | 30 s |
| Rate limits (OTP 30/min, pincode 90/min, payments 60/min per IP) | Redis counters, shared by all API containers | 1 min window |
| Categories in the browser | Angular `Api.getCached` | 5 min |

Never cached: cart, orders, profile, addresses, login/OTP, payments (user-specific or money-related).
Local development with Redis/PostgreSQL in Docker: `docker compose -f docker-compose.dev.yml up -d` (see the comments in that file).
nginx (Docker) gzip-compresses responses, caches hashed JS/CSS for a year and always revalidates `index.html`.