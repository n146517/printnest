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
