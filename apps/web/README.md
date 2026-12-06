# Corner Video — Web

The Next.js web client. Browse trending, now-playing and upcoming movies plus currently airing TV — filtered by region — search the TMDB catalog, keep a personal watchlist, and mark episodes watched.

Part of the [Corner Video monorepo](../../README.md); it shares a Supabase project and the TMDB client (`@moviewatchlist/shared`) with the [Expo app](../mobile/README.md), so accounts and data are the same on both.

## Features

- **Home page** — Trending hero banner, now-playing and upcoming movies, and currently airing TV, filtered by region
- **Region selection** — ISO 3166-1 country codes (US, CA, GB, etc.) for region-specific release dates
- **Search** — Full-text search across the TMDB catalog
- **Detail pages** — Poster, genres, rating, runtime, overview, directors, cast, and trailers, for movies and TV shows
- **Episode tracking** — Season pages with per-episode watched state
- **Accounts** — Sign-up, login, and a profile page, backed by Supabase auth
- **Watchlist** — Save titles and move them between watch statuses
- **Trailer playback** — Embedded YouTube trailers via a modal dialog
- **Dark/Light theme** — System-aware with manual toggle
- **Responsive design** — Mobile-first layout

## Tech Stack

- [Next.js](https://nextjs.org) (App Router, Server Components)
- [React 19](https://react.dev)
- [Supabase](https://supabase.com) — authentication and Postgres
- [Tailwind CSS 4](https://tailwindcss.com)
- [Radix UI](https://www.radix-ui.com) — headless component primitives
- [next-themes](https://github.com/pacocoursey/next-themes) — dark/light mode
- [Lucide React](https://lucide.dev) — icons
- [Playwright](https://playwright.dev) — end-to-end and accessibility testing

Movie and TV data is sourced from [The Movie Database (TMDB) API v3](https://developer.themoviedb.org).

## Getting Started

### Environment

Copy [`.env.example`](.env.example) to `.env` in this directory and fill it in:

```bash
cp .env.example .env
```

| Variable                         | Purpose                                                                                |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| `TMDB_API_KEY`                   | TMDB read access token. **Server-only**                                                |
| `NEXT_PUBLIC_API_URL`            | TMDB API base URL                                                                      |
| `NEXT_PUBLIC_API_IMAGE_PATH`     | TMDB image CDN base                                                                    |
| `NEXT_PUBLIC_SITE_URL`           | Absolute site URL, used for `metadataBase` and canonicals. No trailing slash           |
| `NEXT_PUBLIC_SUPABASE_URL`       | Supabase project URL                                                                   |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`  | Supabase anon key                                                                      |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key; optional — unset shows no widget (see "Bot protection") |
| `STRIPE_SECRET_KEY`              | Stripe secret key. **Server-only**; optional — unset hides Premium section             |
| `STRIPE_PRICE_MONTHLY`           | Stripe price ID for monthly Premium                                                    |
| `STRIPE_PRICE_ANNUAL`            | Stripe price ID for annual Premium                                                     |

A free TMDB read access token comes from [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api). Use the long **API Read Access Token**, not the short v3 API key — it is sent as a bearer token. Store it on its own: the `Bearer ` prefix is added in code.

`TMDB_API_KEY` is deliberately not prefixed with `NEXT_PUBLIC_`. It is read only on the server, and browser requests reach TMDB through the route handlers in `src/app/api`. Anything prefixed `NEXT_PUBLIC_` is inlined into the client bundle, so no secret belongs there.

> Use `.env` rather than `.env.local`. Next.js reads either, but `playwright.config.ts` loads `.env` specifically — put values only in `.env.local` and the metadata tests will compare against `undefined`.

Supabase credentials are required: `src/middleware.ts` refreshes the session on `/my-shelf`, `/membership` and `/auth/callback` and fails without them, and the header and sign-in pages use them too.

### Billing (Stripe)

Premium is sold on the web through Stripe Checkout, and members manage it in the Stripe billing portal. The web app only _starts_ those sessions (`src/lib/actions/billing.ts`). The `subscriptions` row is written by the `stripe-webhook` Supabase Edge Function (`supabase/functions/stripe-webhook`), never by the app, so a member can't grant themselves premium.

One-time setup. Do it in test mode first; "Going live" below repeats the Stripe half in live mode:

1. Apply `supabase/migrations/002_stripe_billing.sql` (SQL editor or `supabase db push`).
2. In Stripe, create a **Premium** product with a monthly and an annual recurring price. Put both price IDs and the secret key in `.env`.
3. Turn on the [customer portal](https://dashboard.stripe.com/test/settings/billing/portal) (cancel, switch plans between the two prices, update payment method).
4. Deploy the webhook (Supabase CLI, run from the repo root):

   ```bash
   supabase link --project-ref <project-ref>
   supabase secrets set STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_...
   supabase functions deploy stripe-webhook   # verify_jwt = false comes from supabase/config.toml
   ```

5. Add a Stripe webhook endpoint at `https://<project-ref>.supabase.co/functions/v1/stripe-webhook` for `checkout.session.completed` and `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed`. Its signing secret is `STRIPE_WEBHOOK_SECRET` above.
6. Production Worker: `wrangler secret put` each of `STRIPE_SECRET_KEY`, `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_ANNUAL` — secrets, not vars, for the reason in `wrangler.jsonc`.

Locally, `stripe listen --forward-to https://<project-ref>.supabase.co/functions/v1/stripe-webhook` prints a `whsec_` to use instead, and test card `4242 4242 4242 4242` completes checkout.

#### Going live

Live mode was blocked on the Worker's free plan, where a Premium shelf broke past ~45 titles. The Worker is on Workers Paid now. Stripe keeps test and live data apart: products, prices, the portal settings, webhook endpoints and customers made in test mode don't exist in live mode. So the switch is the Stripe setup again, in live mode, plus clearing out the test rows:

1. **Activate the Stripe account** for live payments (business details, payout bank account).
2. **Product and prices:** on the test-mode Premium product, **Copy to live mode**. The prices come with it, but with new IDs. The 7-day trial is set by the app, not the price.
3. **Customer portal:** set it up again in live mode, the same as step 3 above.
4. **Webhook:** add the live endpoint, with the same URL and events as step 5 above. Its signing secret is new.
5. **Secrets, switched together.** Until both are done, the web app and the webhook are talking to different modes:
   - Supabase: `supabase secrets set STRIPE_SECRET_KEY=sk_live_... STRIPE_WEBHOOK_SECRET=whsec_...` (the live endpoint's secret). `delete-account` reads the same key.
   - Worker: `wrangler secret put` each of `STRIPE_SECRET_KEY`, `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_ANNUAL` with the live values. The price secrets are the price **IDs** (`price_...`, on the product page), not the amounts: an amount makes Stripe refuse the lookup, and the Membership page then hides Premium. Secrets take effect without a redeploy.
6. **Clear the test-mode rows.** A test subscription still grants Premium until its period ends, and a test customer ID makes Checkout and the portal fail for that member, since live mode has no such customer. In the SQL editor, delete them after checking the counts match what you expect:

   ```sql
   select user_id, status, external_id from subscriptions where platform = 'stripe';
   select user_id, customer_id from stripe_customers;

   delete from subscriptions where platform = 'stripe' and external_id is not null;
   delete from stripe_customers;
   ```

   Hand-granted rows (`external_id` null) stay. Run this only at the switch, while there are no live customers yet.
7. **Check it** with a real card: subscribe, confirm the Membership page shows Premium (the webhook wrote the row), open the portal and cancel, then refund the charge in the Stripe dashboard.

Keep `.env` on test keys for local development.

### Account deletion

Members delete their own account from the Membership page (web) or Membership tab (mobile); App Review guideline 5.1.1(v) requires it in the app. Both call the `delete-account` Edge Function (`supabase/functions/delete-account`) with the member's session. It deletes their Stripe customer first (cancelling any web subscription; if that fails, nothing is deleted), then their RevenueCat subscriber, then the auth user, which cascades to every app table. App Store and Google Play subscriptions can't be cancelled from the server, so both screens tell the member to cancel those first.

Late Stripe and RevenueCat webhooks for a deleted member hit a foreign-key error on write; the webhooks acknowledge those (`_shared/deleted-member.ts`) instead of retrying.

Deploy it, and redeploy the functions that share the deleted-member check (it uses the `STRIPE_SECRET_KEY` and `REVENUECAT_SECRET_KEY` secrets already set for billing):

```bash
supabase functions deploy delete-account   # verify_jwt = false comes from supabase/config.toml
supabase functions deploy stripe-webhook
supabase functions deploy revenuecat-webhook
supabase functions deploy revenuecat-sync
```

### Email confirmation

New accounts confirm their email before signing in, from either app. The "Confirm signup" email links to `/auth/confirm`, which confirms the account with the link's one-time `token_hash` and sends the member to sign in, with a "Your email is confirmed" notice (`SiteNotice`). It deliberately signs nobody in: the link doesn't prove who opened it, so a session here would let someone send their own confirmation link to another person and leave them signed in to the sender's account. A link that has expired or was already used (a mail scanner may have opened it first, which still confirms the email) goes to `/login` with a message to sign in. Unlike the default link, it works on any device and for sign-ups from the mobile app.

One-time Supabase setup (needs the custom SMTP described under "Password reset" below): in **Authentication → Emails → Confirm signup**, replace the link in the template with

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm your email</a>
```

### Password reset

"Forgot password?" on the sign-in page (web and mobile) emails a link to `/reset-password` on the web app. Mobile has no reset screen of its own: the member sets the new password in the browser, then signs in to the app with it.

The link carries a one-time `token_hash`, which is checked only when the member submits the new password, never when the page loads. Some mail providers open links to scan them, and that would otherwise use the token up before the member clicked it. That also means the link works on any device, not just the one that asked for it.

One-time Supabase setup (dashboard → Authentication):

1. **Emails → SMTP Settings:** turn on custom SMTP. Supabase only lets you edit email templates with it, and its built-in mailer only delivers to members of the project's team, a few emails an hour. With [Resend](https://resend.com), verify the sending domain there, then use host `smtp.resend.com`, port `465`, username `resend`, an API key as the password, and a sender such as `no-reply@cornervideo.app`. Afterwards, raise **Rate Limits → emails sent per hour** from its low default.
2. **Emails → Reset password:** replace the link in the template with

   ```html
   <a href="{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery">Reset password</a>
   ```

   The default template's link logs the member in through the URL fragment instead, which this app can't read.

3. **URL Configuration → Site URL** must be `https://cornervideo.app`. Reset links from local development therefore open production, which works because both use the same Supabase project.

### Bot protection (Turnstile)

Sign-up, sign-in, "Forgot password?" and change password (Membership) carry a [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) widget, in both apps, and pass its token to Supabase as `captchaToken`. Supabase checks the token itself (Authentication → Attack Protection), so there's no server code of ours. The widget stays invisible unless Cloudflare wants the visitor to tick a box. Web: `TurnstileField` (`src/components/auth/turnstile-field.tsx`) inside each form, read by the server actions through `captchaTokenFrom()`. Mobile: `useTurnstile()` (mobile README).

Once CAPTCHA protection is on in Supabase, **every** password sign-in, sign-up and reset request without a valid token fails, including from app builds that predate this. So the order is:

1. **Cloudflare → Turnstile:** add a widget (Managed) with hostnames `cornervideo.app` and `localhost`. The mobile WebView reports `cornervideo.app` too.
2. **Site key, everywhere it's read:** `NEXT_PUBLIC_TURNSTILE_SITE_KEY` as a Cloudflare _build_ variable for the Worker (then redeploy), and `EXPO_PUBLIC_TURNSTILE_SITE_KEY` in the EAS `preview` and `production` environments. Local `.env` files and CI use Cloudflare's always-passing test key, `1x00000000000000000000AA`.
3. **Ship it:** the web deploy, and app builds with the widget in members' hands.
4. **Then Supabase → Authentication → Attack Protection:** enable CAPTCHA protection, provider Turnstile, with the widget's **secret** key.

Playwright doesn't sign in through the form, since a real secret refuses the test key's tokens. `tests/helpers/session.ts` signs the E2E account in through the admin API instead (a magic link spent with `verifyOtp`, which CAPTCHA protection doesn't cover), so the suite needs `E2E_EMAIL` and `E2E_SUPABASE_SECRET_KEY`. Make that a Supabase secret key used only by the tests (Project Settings → API Keys → new secret key, named e.g. `e2e`), so it can be revoked on its own. It has full access to the project: keep it in `.env` and the repository secrets, nowhere else. Once protection is on, the specs that submit a password form expect `CAPTCHA_FAILED_MESSAGE`, as long as the app was built with a test key; with a real key in `.env` they're skipped.

A rejected token shows `CAPTCHA_FAILED_MESSAGE` (`packages/shared/src/captcha.ts`). Supabase reports it as error code `captcha_failed`. OAuth, Sign in with Apple and the emailed confirmation and reset links don't need a token.

### Run the development server

From the repo root:

```bash
pnpm --filter @moviewatchlist/web dev
```

Or from this directory, `pnpm dev`. Open [http://localhost:3000](http://localhost:3000).

### Other commands

```bash
pnpm --filter @moviewatchlist/web build
pnpm --filter @moviewatchlist/web lint
pnpm --filter @moviewatchlist/web exec playwright test    # E2E + accessibility
```

## Project Structure

```
src/
├── app/
│   ├── layout.tsx            # Root layout (Header, Footer, providers)
│   ├── page.tsx              # Home page
│   ├── not-found.tsx         # Custom 404 page
│   ├── api/                  # Route handlers — TMDB reads for client components
│   ├── auth/                 # Auth actions and OAuth/email-confirm callback
│   ├── login/, signup/       # Auth pages
│   ├── membership/           # Membership: billing, preferences (protected)
│   ├── my-shelf/             # My Shelf (protected)
│   ├── search/               # Search results page
│   ├── movies/[id]/          # Movie detail page
│   ├── tv/[id]/              # TV detail page
│   │   └── season/[season]/  # Season and episode tracking
│   └── cast-and-crew/[id]/   # Person detail page
├── components/
│   ├── movies/, tv/, media/  # Fetchers, lists, previews
│   ├── episodes/             # Episode list and watched toggles
│   ├── watchlist/            # Add/remove/status controls
│   ├── header/, footer/      # Search, RegionSelect, ModeToggle, Logo
│   ├── hero/, home/          # Hero banner and home sections
│   ├── skeletons/            # Loading skeletons
│   └── ui/                   # Radix-based Button, Card, Dialog, etc.
├── data/
│   ├── loaders.ts            # TMDB movie/person loaders (server-only)
│   ├── tv-loaders.ts         # TMDB TV loaders (server-only)
│   └── client-loaders.ts     # Browser-side counterparts, via /api
├── lib/
│   ├── actions/              # Server actions — watchlist, episodes, profile
│   ├── supabase/             # Browser and server clients
│   └── region-context.tsx    # Global region selection state
├── utils/
│   └── fetch-apis.ts         # Generic fetch utilities with error handling
└── middleware.ts             # Session refresh + protected-route redirects (gated routes only)
```
