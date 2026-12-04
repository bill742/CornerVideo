# Launch Readiness Plan — SEO quick wins + Marketing Phase 1

Nov 5, 2026 · Bill Dean
Covers: `docs/cornervideo-seo-audit.md` → "Quick wins — this week" (items 1–8) and
`docs/cornervideo-marketing-plan.md` → "Phase 1 — Open the doors" (Nov 9–22).
Pauses: the rest of `PLAN.md` (Phase 3 item 7 builds, Phase 4 step 5, Phase 5).

The goal is a site that explains itself, collects an email list, is legally
ready for sign-ups and payments, and measures where people come from — before
anything is promoted. Everything below fits the Workers free plan and keeps
Stripe and RevenueCat in test mode.

## Decisions needed before coding

These change copy across several PRs, so settle them first.

| # | Decision | Options | Recommendation | Blocks |
| --- | --- | --- | --- | --- |
| D1 | Free shelf cap | **Decided (Nov 5): keep 25 titles total.** Revisit after moving to Workers Paid (PLAN.md Phase 4 step 5) — the free plan's subrequest limit is what holds the shelf down, so raising the free cap comes with that upgrade | — | — |
| D2 | Pricing page | **Decided (Nov 5): no `/pricing` until Premium launches with the apps.** Waitlist copy may promise a founding-member price, but names no figure — the TMDB licence reply could change the price | — | — |
| D3 | About page | **Decided (Nov 5): no separate About page.** `/` becomes a landing page that explains the app (PR 4); browsing moves to `/movies` and `/tv`. A short "why I built this" note can sit at the bottom of the landing page if you want a person attached | — | — |
| D4 | Contact address | **Decided (Nov 5): `hello@cornervideo.app`**, forwarded to your inbox by a Cloudflare Email Routing rule (created with `wrangler email routing rules create`). The catch-all also forwards there, so any @cornervideo.app address reaches you | — | — |
| D5 | Tier names | Free/Premium · "Member"/"Gold Card" | Defer — not needed for Phase 1; decide with Premium launch | — |

Two wording conflicts between the docs to resolve the brand guide's way unless
you say otherwise:

- The audit says **"Add to my shelf"**; the brand guide's vocabulary map says
  **"Add to shelf"**. Keep **Add to shelf** (and the CTA "Start your shelf — free").
- The marketing plan proposed **"Staff Picks" shelves**; the brand guide reserves
  "Staff Picks" for the AI assistant. **Decided (Dec 4):** "Staff Picks" stays
  reserved for the AI recommendations, and the hand-made themed lists are the
  **Clerk's Shelf**. The marketing plan, SEO audit and brand guide use it.

## Things only you can do (no code)

| Task | When | Notes |
| --- | --- | --- |
| Verify Google Search Console (Domain property, DNS TXT in Cloudflare) and Bing Webmaster Tools (import from GSC) | Done (Dec 4) | Both verified (Bing through `BingSiteAuth.xml`, #87 and #89) and the site submitted; waiting for them to process and report any issues. All of PR 2–5's pages were live before the submission, so no resubmit is needed |
| Email TMDB about a commercial agreement | Day 1 | Blocks unblocking title pages later (audit #11), and Premium pricing |
| Decisions | Done | D1: 25 titles. D2: Pricing waits for Premium. D3: landing page instead of About. D4: hello@cornervideo.app |
| Set up `hello@` email routing | Done (Nov 5) | Rule forwards hello@cornervideo.app; send it a test message |
| Confirm Cloudflare Web Analytics is on for the custom domain | Done (Dec 4) | It's injected by Cloudflare, not in the code; the Measurement section relies on it |
| Record a 20-second GIF, a 45-second screen recording and landing-page screenshots | Before PR 4 | The landing page's How it works section uses the screenshots; every channel reuses the recordings |
| Soft launch to ~20 friends | After all PRs | Note what confuses them; fix before Phase 2 |
| Review Privacy and Terms drafts | Done (#63, Nov 19) | Drafted from the code's actual data flows; not legal advice |

## Code work, as five PRs

Ordered so each PR merges on its own and the riskiest copy decisions come
after D1–D4. Estimates are for implementation plus tests.

### PR 1 — Technical quick fixes — ✅ merged (#62)

Audit quick wins #7 and #8, plus the small rows of the on-page table.

- **CLS:** `scrollbar-gutter: stable` on `html` in `apps/web/src/app/globals.css`.
- **Poster alt text:** `src/components/media/media-card.tsx:61` → `alt={`${title} poster`}`.
  Check the link's accessible name doesn't double up (the H3 is inside the same
  link; if axe or a screen reader reads "Heat poster Heat", keep the image
  `alt=""` inside the link and accept the audit's Low rating instead).
- **Skip link:** "Skip to content" as the first focusable element in
  `src/app/layout.tsx`, targeting `<main id="main">`.
- **`favicon.ico`:** add an `.ico` output to `scripts/generate-brand-icons.mjs`
  (edit the script, not the PNGs) and place it at `src/app/favicon.ico`.
- **JSON-LD:** `operatingSystem: "Web"` in `src/app/page.tsx` until the apps
  ship. Update the brand guide's JSON-LD block to match.
- **One URL form:** use `https://cornervideo.app/` (trailing slash, matching the
  canonical) in `sitemap.ts`, JSON-LD `url` and `og:url`.
- **Page titles:** `metadata` exports on `/signup` ("Create your account") and
  `/login` ("Sign in"); both are robots-disallowed, so this is for browser tabs.
- **Signup free-tier line** under the heading, built from
  `FREE_WATCHLIST_LIMIT` rather than a hard-coded number: "Free: 25 titles on
  your shelf." Leave off "Upgrade anytime" until Premium can actually be
  bought.

Tests: extend `home-page-metadata-accessibility.spec.ts` (JSON-LD), add a
skip-link keyboard test, assert signup/login titles.

### PR 2 — Privacy, Terms and footer navigation — ✅ merged with account deletion (#63)

Audit critical finding 3, quick win #3. Also clears the mobile README's
"privacy policy page" release blocker.

- Routes `src/app/privacy/page.tsx` and `src/app/terms/page.tsx`: static server
  components, plain copy (no video-store jokes — brand guide), "Last updated"
  date, bare titles ("Privacy Policy", "Terms of Service").
- Privacy content drafted from what the code actually does: Supabase (accounts,
  shelf, episodes, profile), Stripe and RevenueCat (billing), Cloudflare
  (hosting, Web Analytics — cookieless), TMDB (no personal data sent),
  Google/Apple sign-in, the coming waitlist and attribution fields (PR 3),
  local notifications (no push tokens), retention, deletion requests, PIPEDA
  contact, the D4 address.
- Terms: account rules, Premium billing and cancellation via Stripe portal /
  App Store / Play, TMDB attribution, no affiliation with any studio or store,
  governing law (your province).
- **Footer** (`src/components/footer/index.tsx`): add a `<nav aria-label="Footer">`
  with Privacy, Terms, Contact (`mailto:`) now; Pricing joins
  at the Premium launch.
  Keep the tagline and TMDB credit.
- **Consent line** under the sign-up button on `/signup`: "By creating an
  account you agree to the Terms of Service and Privacy Policy." Covers the
  OAuth buttons on the same page.
- **Mobile:** same consent line on the sign-up screen, and Terms + Privacy links
  on the Membership paywall (Apple requires both on subscription screens).
  Open them with `expo-web-browser`.
- Add `/privacy` and `/terms` to `sitemap.ts`.

Tests: new `legal-pages-metadata-accessibility.spec.ts` (titles, H1, axe), footer
link navigation, consent line present on `/signup`.

### PR 3 — Data: waitlist, attribution, cap-hit log — ✅ merged (#64), migration applied

The storage behind the homepage form and the marketing plan's Measurement
section. One migration, `supabase/migrations/005_launch_measurement.sql`:

- **`waitlist`** table: `email` (unique, lowercased), `consented_at`,
  `consent_text`, `source`, `utm_*`, `created_at`. RLS on with **no policies**;
  writes go through a `SECURITY DEFINER` function `join_waitlist(...)` granted to
  `anon` and `authenticated` that upserts and returns nothing (so the form can't
  be used to probe which emails exist). Reads are dashboard-only.
  CASL (Canada's anti-spam law) needs express consent: an unticked checkbox
  with the exact wording stored in `consent_text`, plus an unsubscribe route
  when the first email goes out (Phase 2).
- **`profiles` attribution columns:** `utm_source`, `utm_medium`,
  `utm_campaign`, `heard_from` (`reddit | friend | press | search | other`),
  `app_news_opt_in boolean`, `app_news_opted_in_at`. Members already update their
  own profile under existing RLS; no new policies.
- **`shelf_limit_hits`** table: `user_id`, `media_type`, `tmdb_id`, `created_at`.
  Insert-own-row policy only. Logged by the apps when `addToWatchlist` gets
  `WATCHLIST_LIMIT_ERROR` — it can't be written from the trigger, because the
  raised exception rolls back the trigger's own insert.
- **Free cap stays at 25 (D1)** — no trigger change. The cap-hit log is what
  will show how much the limit costs, ready for the decision after Workers Paid.
- Regenerate/extend shared types for the new columns.
- `supabase/queries/weekly-metrics.sql`: the six funnel numbers (signups by
  source, 5+ titles in first day, weekly active shelves, waitlist opt-ins,
  cap hits and what happened next) for the Monday check-in.

Wire-up in the apps:

- Web `src/lib/actions/watchlist.ts` and mobile `src/lib/watchlist.ts`: on the
  limit error, insert a `shelf_limit_hits` row (best-effort, never blocks the
  error message).
- Web: a tiny client `AttributionCapture` in the root layout stores first-touch
  `utm_*` from the URL in a first-party cookie (30 days). The signup action
  copies cookie values plus the optional "How did you hear about us?" select
  into `signUp({ options: { data } })`; extend `handle_new_user` to copy them
  into `profiles`. OAuth sign-ups: `/auth/callback` reads the same cookie and
  fills empty profile fields.
- Signup form: optional "How did you hear about us?" select and an unticked
  "Email me when the iPhone and Android apps launch" checkbox
  (→ `app_news_opt_in`). Mobile skips both for now.

Tests: SQL is checked by applying the migration locally
(`supabase db reset`); Playwright covers the signup fields.

### PR 4 — Landing page at `/`, browsing at `/movies` and `/tv` — ✅ merged (#65); screenshots still to add

Audit critical finding 1 and quick win #2, plus audit strategic #9's
`/movies` and `/tv` routes. It replaces both the homepage explainer and the
About page. The pattern follows trackers like wetrakr.com: the home page is a
landing page that explains the app, and browsing has its own page.

**Browse moves to `/movies` and `/tv`, not `/browse`.** The audit already wants
those two routes indexed ("Upcoming Movies & Release Dates", "TV Premiere
Dates"), so this does it once instead of adding a `/browse` that later needs a
redirect. The Movies / TV Shows toggle in `content-tabs.tsx` becomes two links
between the routes. The nav label stays **Browse** and the heading stays
**Browse the aisles** (brand guide). `robots.ts` disallows `/movies/` with the
trailing slash, which doesn't match `/movies` itself, so the index pages are
crawlable while detail pages stay blocked; check this with a test.

**Landing page (`src/app/page.tsx`)**: static server components, all in the
raw HTML:

- **Hero:** H1 from `BRAND` (tagline or positioning line), one sentence on
  what Corner Video is, primary button **Start your shelf — free** → `/signup`,
  and a secondary **Browse the aisles** → `/movies`.
- **How it works:** three steps with screenshots: find a movie or show; add it
  to your shelf; see on the Coming Soon wall when it lands, and tick it off
  when you've watched it. Screenshots come from the recording session (light
  and dark versions, via `next/image`).
- **Why it's different:** the message pillars. One shelf for movies *and*
  shows; "No feed. No followers. Just your shelf."
- **A real shelf teaser:** one Coming Soon row rendered on the server with
  `revalidate` (one TMDB call per hour at most, from the cache), linking to
  `/movies`. It keeps the store look on the landing page, and server rendering
  means no layout shift.
- **Free tier, in one sentence** ("Your first 25 titles are free"), from
  `FREE_WATCHLIST_LIMIT`.
- **Apps coming + waitlist form** (client island): email, unticked consent
  checkbox, hidden honeypot field, server action calling `join_waitlist` with
  the attribution cookie. Founding-member price promised, no figure.
- Optional **"Why I built this"** note at the bottom, in first person.
- The `WebApplication` JSON-LD stays on `/`.

**Sending signed-in members to Browse:**

- `src/middleware.ts`: add `/` to the matcher. For `/` only, check whether a
  Supabase auth cookie (`sb-*-auth-token`) is *present* and redirect to
  `/movies`. No `getUser()` call, so no Supabase subrequest and very little CPU
  on the free plan. It's a routing hint, not an auth check: a stale cookie only
  means a member lands on Browse and sees signed-out buttons until supabase-js
  refreshes.
- Default post-sign-in destination becomes `/movies`: `safeNextPath`'s fallback
  for login, `/auth/callback`, and the email-confirmation path back to login.
- Header: the logo still links to `/` (the middleware takes members on to
  Browse); add a **Browse** nav link to `/movies`.

**Metadata and sitemap:** `/` keeps the current keyword-led title. `/movies`
gets "Upcoming Movies & Release Dates" and `/tv` "TV Premiere Dates", each with
its own description and canonical. Both go in `sitemap.ts`.

**Copy:** goes through the brand guide's voice table. Reusable lines (steps,
pillars, free-tier sentence) go in `BRAND`/shared constants so mobile can reuse
them on its welcome screen later.

**Bots:** honeypot for now; add Turnstile only if spam shows up.

Tests: new `landing` spec (H1, CTAs, waitlist submit and validation, axe in
light and dark). Move the current `home.spec.ts` and home metadata/a11y specs
to `/movies` and `/tv`. Add a signed-in visit to `/` that ends on `/movies`, a
check that robots allows `/movies` but not `/movies/123`, and the sitemap
entries.

### PR 5 — Add to shelf for signed-out visitors + per-title share cards — ✅ merged (#67)

Audit findings 4 and 5, quick wins #4 and #5.

- `src/components/watchlist/add-button.tsx`: when `onShelf === null`
  (signed out), render **Add to shelf** as a link to
  `/signup?next=<current path>` instead of rendering nothing. On click, store
  `{ mediaType, tmdbId }` in `localStorage` as the pending add.
- A pending add survives the email-confirmation round trip on the same device
  (confirm → `/login?confirmed=1` → sign in). The button, once it sees a
  signed-in user and a pending add for its own title, adds it, clears the key
  and shows "Added to your shelf." Also handle the case where sign-in lands
  elsewhere (e.g. `/`): a small effect in the header's auth-aware component
  consumes the pending add and links to the title. Clear it if the add hits the
  cap and show the shelf-full message.
- `/signup` accepts `next` (as `/login` already does via `safeNextPath`) and
  passes it to `OAuthButtons` and the "Sign in" link.
- `generateMetadata` on `/movies/[id]` and `/tv/[id]` (and season pages): add
  `openGraph` with the page title, overview, `url`, `type` (`video.movie` /
  `video.tv_show`), `siteName`, and `images` set to the TMDB backdrop (`w780`)
  with poster fallback; `twitter: { card: "summary_large_image" }`. Next merges
  `openGraph` shallowly, so every field the root layout sets must be repeated.
- **Not** a generated per-title `opengraph-image` yet: Satori renders on demand
  cost far more than the free plan's 10 ms CPU, the same limit that killed
  uncached detail renders (PLAN.md Phase 4 step 5). The VHS-box frame waits for
  Workers Paid; the TMDB image gets the share preview right today.
- Title pages stay robots-blocked; link-preview bots (Twitterbot, Slackbot,
  facebookexternalhit) aren't in the block list, so previews work.

Tests: movie-detail spec — signed-out visitor sees **Add to shelf**, it leads to
`/signup?next=…`, after sign-in the title is on the shelf; metadata spec asserts
`og:title` and `og:image` per title.

The marketing plan's Phase 1 also lists About and Pricing pages. About is
covered by the landing page (D3); Pricing waits for the Premium launch (D2).
There is no PR 6.

### Deferred to the Premium launch: `/pricing`

Build it alongside the live Stripe keys and the app-store products:

- Free vs Premium table from what's actually gated; prices read from Stripe;
  annual shown as "2 months free" against monthly; the founding-member offer
  while it runs. Plain copy — no jokes on payments.
- Footer link, sitemap entry, and JSON-LD `offers` (brand guide: only once
  pricing exists).
- No link from the iOS app to this page (App Review steering rule).

Until then, Terms (PR 2) describes Premium billing in general terms without
prices, and nothing links to `/pricing`.

## Found while building PR 2

- **In-app account deletion — merged in #63, functions deployed (Nov 19).** Delete account on both
  Membership screens, through the `delete-account` Edge Function (closes the
  Stripe customer, deletes the RevenueCat subscriber, then the auth user).
  The webhooks now acknowledge events for deleted members. Deploy
  `delete-account` and redeploy the three existing functions (web README →
  "Account deletion"). The legal pages describe the in-app path.
- **Business name.** Both pages name "742 Studios, the business name of Bill
  Dean, a sole proprietor in Ontario". Ontario's Business Names Act generally
  requires registering a name that isn't your own legal name (online through
  ServiceOntario). Not legal advice; worth checking before launch.
- **Keep the legal pages current.** PR 3 adds the waitlist and sign-up
  attribution: update `/privacy` (what's collected, CASL consent, unsubscribe)
  and its date in the same PR.

## Docs to update as PRs land

- `docs/corner-video-brand-guide.md`: ✅ landing page vs Browse (`/movies`,
  `/tv`), free-tier copy and waitlist consent wording. ✅ "Clerk's Shelf"
  for the themed lists (Dec 4). Still open: its JSON-LD example says
  `"operatingSystem": "Web, iOS, Android"` while the site uses `"Web"` until the
  apps ship.
- `CLAUDE.md`: ✅ new routes, migration 005 tables and the `join_waitlist` rule
  (no direct table writes), attribution cookie, pending-add flow.
- `PLAN.md`: ✅ privacy-policy blocker in Phase 4 step 2 ("The privacy policy
  page exists on web"). Still open: a "Launch readiness (before Phase 3 step 7)"
  section pointing here.
- ✅ Tick boxes in `docs/cornervideo-marketing-plan.md` Phase 1 (Dec 4).

## Explicitly out of scope for Phase 1

- Unblocking `/movies/`, `/tv/`, `/cast-and-crew/` in `robots.ts`, slugs, and
  `Movie`/`TVSeries` JSON-LD — waits on the TMDB reply and Workers Paid
  (crawl load is what forced the block).
- Release-calendar pages (the `/movies` and `/tv` index routes came early, in
  PR 4), comparison pages,
  themed shelves — marketing Phase 2 / audit strategic #9–#13.
- Sending email to the list (provider, unsubscribe flow) — first monthly email
  is Phase 2; the list just collects until then. Before the first send, add
  the confirmation email (double opt-in): waitlist rows start with
  `confirmed_at` empty, and only confirmed rows may be emailed, since the
  form can't prove who owns an address. Coming back after unsubscribing also
  goes through that confirmation, never the form.
- Shareable public shelves and the "rental receipt" recap.

## Suggested order and calendar

| Day | Work |
| --- | --- |
| Nov 9 | You: GSC/Bing, TMDB email. Code: PR 1 |
| Nov 10–11 | PR 2 (you review legal copy) |
| Nov 12–13 | PR 3 |
| Nov 14 | You: screenshots for the landing page, GIF and screen recording (Browse doesn't change, so they can be made first) |
| Nov 14–17 | PR 4 |
| Nov 18–19 | PR 5 |
| Nov 20 | Buffer |
| Nov 21–22 | Soft launch to 20 friends; fix list; resubmit sitemap |

Watch the Worker bundle (2.5 of 3 MiB gzipped): the new pages are static text,
but check `opennextjs-cloudflare build` output size in each PR.
