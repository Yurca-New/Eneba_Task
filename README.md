# KeyArcade

[![Verify marketplace](https://github.com/Yurca-New/Eneba_Task/actions/workflows/verify.yml/badge.svg)](https://github.com/Yurca-New/Eneba_Task/actions/workflows/verify.yml)

**[Open the live demo](https://keyarcade-yurca.onrender.com/)** · [Try a product page](https://keyarcade-yurca.onrender.com/product/elden-ring)

The free Render service may take about a minute to wake up. The demo database is scheduled to expire on January 16, 2027. Use a fictional email address and a disposable password for checkout.

KeyArcade is an independent digital game marketplace demo inspired by Eneba. Compare seller offers, carry a guest cart through registration and retrieve simulated game keys from a private receipt. No payments, real keys or card data are involved.

## Two-minute walkthrough

1. Open the homepage and choose **Elden Ring** under **Hot deals**, or search for `eldn ring` from any page.
2. Select **Nova Keys** at **€21.49** instead of the default €19.99 offer. Add it to the cart. Reload to check the seller and price.
3. For a two-item order, add Cyberpunk 2077 at €17.99. The expected total is €39.48.
4. Proceed to checkout, create an account with a unique test email and a disposable password of at least eight characters. No email verification is required. Avoid personal data.
5. Choose **Simulate decline**. The cart stays available. Choose **Pay** to create the order. Reopen it from **My orders** after signing in again.
6. Try filtering the store by Steam, Europe and a maximum of €20. Portal 2 demonstrates a sold-out product.

## Run locally

Use PHP 8.4 with the standard Laravel extensions and `pdo_pgsql`, Composer 2, Node.js 24 with npm, and PostgreSQL 17 or 18. Create an empty database and a role with permission to create tables there. The commands below assume a shell with `cp`. In PowerShell, use `Copy-Item .env.example .env`.

```sh
git clone https://github.com/Yurca-New/Eneba_Task.git
cd Eneba_Task
cp .env.example .env
composer install
php artisan key:generate
```

Set `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `DB_HOST` and `DB_PORT` in the local `.env`. Do not commit credentials. Then run

```sh
php artisan migrate --seed
npm ci --ignore-scripts
npm run build
php artisan serve --host=127.0.0.1 --port=8000
```

Open [the local store](http://127.0.0.1:8000). For hot reload, also run `npm run dev` in a second terminal. The production build includes the compiled CSS and fonts. The app fetches promotional images from Steam's CDN at runtime. Blocked images fall back to text and a gradient.

## Design and implementation

- **One origin.** React 19, TypeScript, React Router and Tailwind CSS share a Laravel 13 application. A single Blade view loads Vite assets. Laravel serves JSON under `/api`, with session cookies and CSRF validation for writes. The client handles non-API page URLs.
- **Discovery.** Banner, deals and new releases each make a separate request. The database supplies their text, destination and products. A failed block can be retried on its own. Filters, search, sort and page live in the URL.
- **Search.** Title normalization and bounded word-level edit distance run in PHP before pagination. A swap of two adjacent letters, as in `elden rign`, counts as one mistake. Exact matches rank above prefixes, substrings and misspellings. This is straightforward for 12 products. A larger inventory would need indexed search and database pagination.
- **Offers and stock.** An offer belongs to one game and one seller. Its inventory consists of unassigned digital keys. The card displays the lowest available price and the corresponding discount. The cart stores up to ten distinct offer IDs in local storage. Prices are integer euro cents.
- **Checkout.** The server compares expected prices with current offers. A PostgreSQL transaction locks the buyer and takes offer locks in ascending order. It writes immutable line snapshots and links one key to each line. A failure rolls back the entire order. Identical retries reuse the order through a per-user request ID and payload hash. Conflicting reuse returns HTTP 409. A new purchase requires a new ID.
- **Interrupted payments.** The checkout tab remembers a pending request ID per account and cart. After a reload, it checks the server for an existing order. A completed purchase opens the receipt. An undelivered request can be retried explicitly with the original ID. If browser storage is disabled or the tab has been closed, check My orders before trying again.
- **Privacy.** Only the authenticated owner can retrieve a receipt. Order lists contain game names without codes. Logging out invalidates the session and notifies other tabs to refresh their account state. Keys are non-redeemable demo strings. A real store would require secure key storage, verified payment events and account recovery.

## Checks

```sh
php artisan test
npx playwright install chromium --only-shell
npm run e2e
```

The default PHP suite uses in-memory SQLite (requires `pdo_sqlite`). The multi-process locking test runs only on PostgreSQL. **Use an empty, disposable database ending in `_test`.** The test suite recreates tables. Never point it at a populated database. With the local connection credentials configured, run

```sh
DB_CONNECTION=pgsql DB_DATABASE=keyarcade_test php artisan test
```

In PowerShell, use `$env:DB_CONNECTION='pgsql'` and `$env:DB_DATABASE='keyarcade_test'` in a separate terminal before running `php artisan test`. Leave `DB_URL` unset. The locking test waits for two PHP workers to overlap in PostgreSQL before releasing the offer lock.

Playwright expects a running application with its own seeded, disposable browser database. It creates demo users and spends demo inventory. Set `BASE_URL` to override `http://127.0.0.1:8000`. Tests cover both purchase paths, declines, selection of a second seller, stock, interrupted payments, cross-tab logout, order persistence, independent section failures, filters and layout at 360, 390, 768 and 1280 pixels. Trace, video and screenshot recording are disabled on receipts.

The [verification workflow](.github/workflows/verify.yml) runs the PHP suite on PostgreSQL, builds the production Docker image, starts Apache with a separate browser database and executes the Playwright journeys.

## Deployment

[Deploy the Blueprint on Render](https://render.com/deploy?repo=https://github.com/Yurca-New/Eneba_Task) using [render.yaml](render.yaml). The Blueprint requests one free web service and one free PostgreSQL database in Frankfurt. External database connections are blocked. The web service receives an internal database URL and a generated secret. The entrypoint derives a stable application key, applies pending migrations and runs the repeatable seed without resetting data. Automatic redeployment is disabled.

[Render's free tier](https://render.com/docs/free) can sleep after 15 minutes without traffic. Allow about a minute for a cold start. Its free PostgreSQL database expires after 30 days. This configuration is intended for a short demonstration.

## Credits and scope

The branding and layout are an independent implementation for an internship exercise. Game names and promotional artwork belong to their respective owners. Artwork URLs reference Steam store assets by app ID in [the seed catalog](database/seeders/DatabaseSeeder.php), including [Cyberpunk 2077](https://store.steampowered.com/app/1091500/) and [Elden Ring](https://store.steampowered.com/app/1245620/). Sellers, availability, regions and prices are fictional. Typography uses Montserrat through Fontsource. Icons come from Lucide.

OpenAI Codex assisted with planning, implementation, testing and documentation. The private conversation record is kept outside the public repository.
