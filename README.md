# فحصة (Fahsa)

The final price for lab tests and scans, before you leave the house. Families compare the final price and result time across nearby labs, pay upfront, get a QR voucher, and results land in the family file.

## Structure

```
apps/mobile/          Family app (Expo SDK 58 + expo-router, Arabic RTL)
apps/lab-web/         Lab dashboard (Vite + React): reception, bookings and results, prices
apps/admin-web/       Admin dashboard (Vite + React): payments, refunds, labs, staff, settlements
supabase/migrations/  Database schema, RLS, and RPCs (one Supabase project for every app)
supabase/seed.sql     Sample data for development only (not real prices)
supabase/tests/       RLS and booking-flow tests
```

One Supabase project serves the family app, the lab dashboard, and the admin dashboard. Each user has a role in `profiles.role` (`customer` | `lab_staff` | `admin`), and RLS decides who can see what:

- **Prices are computed on the server only** (`create_booking`); the client never sends a price.
- A lab only sees **paid** bookings for its own branches, and checks in the voucher via `check_in_voucher`.
- Results are visible only to the family that owns them.
- Payment confirmation (InstaPay/wallet) is admin-only via `confirm_payment` until a payment gateway is wired in.

## Running the app

```bash
cd apps/mobile
npm install
cp .env.example .env    # without keys the app runs in demo mode on sample data
npx expo start
```

## Connecting Supabase

1. Create a new Supabase project (separate from TEBNORA, because the health data needs its own license).
2. Run `supabase/migrations/*.sql` in order, and `seed.sql` only in the dev environment.
3. Turn on Phone Auth (SMS) in Authentication → Providers.
4. The private `results` storage bucket is created by the second migration (check that it exists).
5. Put `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `apps/mobile/.env`.

> Never put the `service_role` key in the app or the repo.

## Lab dashboard

```bash
cd apps/lab-web
npm install
cp .env.example .env    # without keys it runs in demo mode
npm run dev
```

- **Reception:** a handheld QR scanner types the code straight into the field (or use the camera on Chrome). The patient's name and tests appear, and the receptionist confirms arrival.
- **Bookings:** paid bookings only. Upload the result as a PDF or image, and the booking closes automatically.
- **Prices:** edit the final price and result time, or pause a test.

**Creating a lab staff account:** create the user in Supabase Auth (email + password), then link them to their lab from the admin dashboard › Staff.

## Admin dashboard

```bash
cd apps/admin-web
npm install
cp .env.example .env
npm run dev
```

- **Payments:** match each InstaPay/wallet transfer against the booking code and amount, then confirm, and the voucher activates for the customer. Below that, cancelled bookings that need a refund.
- **Labs:** add a lab, set the commission, turn it on or off, and open the areas.
- **Staff:** link a staff email to their lab.
- **Settlements:** what Fahsa owes each lab for completed visits in a period, with a CSV export.

**The first admin** is created by hand once:

```sql
update profiles set role = 'admin' where id = '<your_user_id>';
```

## Notifications, expiry, and payouts

- **Notifications:** the customer gets an in-app notification when the payment is confirmed, when the result is ready, and when an unpaid booking expires. They appear on the home screen of the app.
- **Expiry of unpaid bookings:** after 24 hours `expire_unpaid_bookings()` cancels them. Turn on `pg_cron` in Supabase › Database › Extensions **before** running the fourth migration, and it will run every hour on its own.
- **Payouts to labs:** after the bank transfer, record its number under Settlements, and the lab's row shows «اتسوّت». Settlements are calculated in Cairo time.

## Tests

```bash
# The database (on any local Postgres 16, no Docker needed)
PGHOST=... PGPORT=... PGUSER=postgres ./supabase/tests/run-local.sh

# The apps
cd apps/mobile && npx tsc --noEmit
cd apps/lab-web && npm run lint && npm run build
cd apps/admin-web && npm run lint && npm run build
```

GitHub Actions (`.github/workflows/ci.yml`) runs all of this on every push.

## Design

The «إيصال واضح» direction: Alexandria for headings and numbers, IBM Plex Sans Arabic for body text. Colors live in `apps/mobile/src/theme.ts`.
