# SEO Audit — cornervideo.app

Nov 5, 2026 · Bill Dean · Re-checked Dec 14, 2026
Source doc: https://claude.ai/artifact/YbsNngexMRG7dr1MaVEjDf

## Re-check — December 14, 2026

The biggest fix is done: the homepage now explains Corner Video to logged-out visitors and to crawlers. Its server HTML has the tagline as H1, a "How it works" section, a **Start your shelf — free** button, the 25-free-titles note and the app waitlist. Of the 14 actions in the action plan, 8 are done, 1 partly done, 3 not started, 1 on hold for TMDB, and 1 I couldn't verify from outside. Status columns are in the tables below.

**One new problem matters more than anything left over:** Cloudflare challenges cookie-less requests to title pages. That probably hides the new per-title share previews and will block Google once title pages are unblocked.

### New findings

| # | Finding | Severity | Fix |
| --- | --- | --- | --- |
| N1 | **Cloudflare challenges title pages.** A request to `/movies/1154730` without cookies returns 403 "Just a moment…"; the same request with the clearance cookie returns 200. `/`, `/movies`, `/tv` and the other pages return 200 without cookies. Link-preview crawlers (iMessage, Slack, Discord, Facebook) don't keep cookies, so they likely see the challenge page, not the new per-title OG tags | **High** | In Cloudflare, find the rule on `/movies/*` (a WAF custom rule, Bot Fight Mode or Under Attack). Exempt verified bots (`cf.client.bot`), or swap the challenge for rate limiting. Then share a title link in Slack or iMessage to confirm the preview |
| N2 | **Title share image is small.** `og:image` is TMDB's w780 backdrop (780×439, landscape), so previews look right, but it's below the 1200×630 size Facebook and X recommend. A generated image is deferred until Workers Paid | Low | When Workers Paid is on: a 1200×630 `opengraph-image` per title. Until then, `w1280` backdrops meet the size for free |
| N3 | **`/movies` and `/tv` are thin before JavaScript.** Their server HTML holds about 60 words, and both use the H1 "Browse the aisles"; the shelves load client-side | Medium | Page-specific H1s ("Upcoming movies & release dates", "TV premiere dates"), a two-sentence intro, and the first shelf rendered on the server |
| N4 | **CLS is borderline.** 0.104 on `/tv`, down from 0.533; `scrollbar-gutter: stable` fixed the scrollbar shift. What remains is the footer moving at about 1s when the shelves load | Low | Give shelves a fixed min-height or skeleton rows |
| N5 | **`og:title` is generic on `/movies`, `/tv` and `/pricing`** | Low | Set `openGraph.title` per page |

**Also shipped:** sign-up now asks "How did you hear about us?" and offers an email opt-in, which covers two of the marketing plan's measurement items. `cornervideo.app` still doesn't appear in search results, so check Search Console's Pages report for indexing status.

*Method: live pages read in Chrome and with cookie-less requests on December 14, 2026. Statuses for Search Console (action 1), logged-out add-to-shelf (action 4) and the About page come from the marketing plan's Phase 1 checklist; my signed-in session couldn't see them.*

## Executive summary

The head tags are already better than most launch-day sites; the problem is that Google is told not to look at anything else. robots.txt disallows `/movies/`, `/tv/` and `/cast-and-crew/`, so the sitemap's single URL — the homepage — is the whole indexable site. And the homepage, as delivered to a crawler, is an H1 ("Browse the aisles") with no explanation of what Corner Video is or why to sign up.

**Already right:** a keyword-led 54-character title, a 160-character meta description, a self-referencing canonical, a full Open Graph and Twitter card set with a generated 1200×630 image, `lang="en"`, an SVG icon, a 180px apple-touch-icon, a web manifest, a true 404, and `WebApplication` JSON-LD. TTFB 69ms, load 207ms.

**Top three priorities:**

1. **Make the homepage explain the product to a logged-out visitor** — what it does, the 25-title free shelf, premium, the coming apps, and a sign-up button. Today none of that is on the page.
2. **Decide the title-page strategy.** Thousands of `/movies/[id]` and `/tv/[id]` pages already exist and are blocked. Unblocking a curated, improved subset is the site's largest organic opportunity — but read the TMDB licensing flag (finding 2) first.
3. **Add Privacy and Terms pages.** Both 404. They are required for Sign in with Apple/Google, App Store and Play submission, and taking payments — and they are a trust signal on a sign-up page.

**Assessment: well built, not yet findable or explained.** The fixes are content and configuration, not engineering.

> **Data note:** No SEO tool (Ahrefs, Semrush, Search Console) is connected, so keyword difficulty is a directional estimate from SERP composition. All on-page and technical findings were read from the live DOM in Chrome and checked with live HTTP requests on November 5, 2026 — status codes, tag contents, character counts and timings are observed, not inferred.

## Critical findings

### 1. The homepage never says what Corner Video is — CRITICAL

**Status, Dec 14: Done.** The server HTML now has the tagline as H1, an explainer, "How it works", the free CTA, the 25-title note and the app waitlist.

A logged-out visitor sees "Browse the aisles", a featured trailer and three poster shelves (In Theatres, New on Digital, Coming Soon). There is no sentence saying you can build a watchlist, track what you've watched or get premiere dates; no **Create account** button (only a small "Sign in" link); no mention of the free 25-title shelf, premium, or the iOS and Android apps.

It also matters to Google. The raw HTML is 24 KB and contains the H1 and nothing else — the shelves are fetched client-side. Google renders JavaScript, but the server response carries almost no text, and the visible page is 365 words, nearly all of them movie titles and dates.

**Fix:** add a short server-rendered section above or between the shelves — one sentence of value ("Your neighbourhood video store for every movie and show you want to see"), three feature lines (shelf, watched log, premiere dates), a primary **Start your shelf — free** button, and an "Apps coming to iOS and Android — get notified" email field. Use the existing tagline; it's good.

### 2. Every title page is robots-blocked — HIGH, and a strategic decision

**Status, Dec 14: On hold** for the TMDB reply. Title pages are still disallowed. Fix new finding N1 (the Cloudflare challenge) before unblocking, or Google will be challenged too.

`/movies/[id]` returns 200 with a correct title (`Resident Evil (2026) | Corner Video`), a per-title meta description, a self-canonical, an H1 and cast. robots.txt disallows `/movies/`, `/tv/` and `/cast-and-crew/`, so none can be indexed.

The opportunity is large: release-date queries ("\[title\] digital release date", "when is \[title\] streaming") are high-volume and evergreen, and `digitalreleasedates.com` and `bingebase.com` build their whole traffic on them. But two things argue for doing it deliberately rather than just deleting the Disallow lines:

- **Thin, duplicated content.** Each page is \~166 words of TMDB synopsis and cast — identical to TMDB and hundreds of mirror sites. Thousands of these indexed at once is a quality risk for a new domain.
- **TMDB licensing.** [TMDB's API terms](https://www.themoviedb.org/api-terms-of-use) say commercial use requires a separate written agreement, and a paid tier makes Corner Video commercial. Indexing TMDB content to drive traffic is the use case TMDB examines most. Contact TMDB before premium launches, regardless of the SEO decision.

**Fix (after the TMDB conversation):** unblock a curated set first — titles in Coming Soon, In Theatres and New on Digital — and give each something TMDB doesn't have: a clear "Theatrical / Digital / Streaming" date block, an **Add to my shelf** button for logged-out visitors, per-title OG images (see finding 5), and `Movie` / `TVSeries` JSON-LD. Add slugs (`/movies/1423191-resident-evil`) with the numeric id kept for lookups. Add those URLs to the sitemap.

### 3. No Privacy Policy or Terms of Service — HIGH

**Status, Dec 14: Done.** Both pages are live, in the footer and sitemap, and linked under the sign-up button.

`/privacy` and `/terms` both return 404, and the sign-up page links to neither. Apple's and Google's sign-in guidelines, both app stores, and any payment processor require a privacy policy; Canadian privacy law (PIPEDA) expects one when you collect emails. It is also the first thing a cautious visitor looks for before handing over an email.

**Fix:** publish both, link them in the footer and under the sign-up button ("By creating an account you agree to…").

### 4. Title pages give logged-out visitors nothing to do — HIGH (conversion)

**Status, Dec 14: Done**, per the marketing plan's Phase 1 checklist. My session was signed in, so I couldn't see the logged-out view myself.

The Resident Evil page's only buttons are Search, the menu and Watch Trailer. A visitor who arrives from a shared link or a search result has no **Add to shelf** action, so the most natural sign-up moment is missing.

**Fix:** show **Add to my shelf** to everyone; for logged-out users it opens sign-up and adds the title after account creation.

### 5. Shared title links unfurl as the generic site card — MEDIUM

**Status, Dec 14: Done.** `og:title` and `og:image` are now per title ("Dune: Part Three (2026)" with a 780×439 TMDB backdrop). A generated 1200×630 image waits for Workers Paid (N2), and preview crawlers may still get the Cloudflare challenge (N1).

On `/movies/1423191`, `og:title` is still "Corner Video: your neighbourhood video store, reopened" and `og:image` is the site-wide image. When someone pastes a title link into iMessage, Discord or Reddit — the main way an app like this spreads — the preview shows the site, not the film.

**Fix:** in `generateMetadata` for title routes, set `openGraph.title` to the page title and generate a per-title `opengraph-image` — the poster in a VHS-box frame with the release date would be distinctive and on-brand.

## Other on-page issues

| Page | Issue | Severity | Recommended fix | Status (Dec 14) |
| --- | --- | --- | --- | --- |
| Homepage | 36 of 37 poster images have `alt=""`; the H3 title sits inside the same link, so link names are fine, but Google Images gets nothing | Low | `alt="{title} poster"` — cheap image-search surface for release-date queries | Not started |
| Homepage | **Movies / TV Shows** toggle is two `<button>`s, and `/movies` and `/tv` both 404 | Medium | Give each a real route (`/movies`, `/tv`) with its own title — "Upcoming Movies & Release Dates" is a page people search for | Done |
| Homepage | No footer navigation — the footer has the tagline and TMDB credit only | Medium | Add About, Premium/Pricing, Privacy, Terms, Contact. Crawlers and buyers both look there | Done |
| Homepage | No pricing or premium page (`/pricing`, `/premium` 404) | Medium | One page with the free vs premium comparison — needed before premium launches anyway | Done |
| Homepage | No `/about` page | Low | A short "why I built this" page — indie founder stories convert and earn links. Decided: the new landing page covers it | Done |
| Homepage | JSON-LD `WebApplication` lists `operatingSystem: "Web, iOS, Android"` before the apps exist, and has no `offers` | Low | List "Web" until launch; add `offers` for $0 and the premium prices once premium ships | Done |
| Homepage | `og:url` and sitemap use `https://cornervideo.app`; canonical uses `https://cornervideo.app/` | Low | Same URL either way, but pick one form everywhere | Done |
| `/signup`, `/login` | Both carry the homepage's title tag | Low | They're disallowed, so this only shows in browser tabs — set "Create your shelf — Corner Video" for clarity | Done |
| `/signup` | No mention of what the free account includes or the 25-title cap | Medium | One line under the heading: "Free: 25 titles on your shelf. Upgrade anytime." Surprising people with the cap later costs more trust than stating it now | Done |
| Sitewide | No skip-to-content link | Low | Accessibility polish — consistent with how your other projects are built | Done |
| Sitewide | `/favicon.ico` 404s (the SVG icon is declared, so modern browsers are fine) | Low | Add a `favicon.ico` for older clients and some crawlers | Done |

## Keyword opportunities

The winnable ground is release-date and "alternative" queries, not the head term. "Best app to track movies and TV shows" is owned by roundups (TasteRay, DocumentaryTube, Moviebase's own resources section) and by IMDb, Letterboxd and Trakt. Current ranking is "Not ranking" throughout — a search for `cornervideo.app` returns nothing, so the domain appears not to be indexed yet (inferred from live results, not Search Console).

| # | Keyword | Est. difficulty | Opportunity | Intent | Recommended content |
| --- | --- | --- | --- | --- | --- |
| 1 | corner video app | Easy | **High** | Navigational | Homepage (title already fits) |
| 2 | \[title\] digital release date | Moderate | **High** | Informational | Unblocked title pages (finding 2) |
| 3 | \[title\] streaming date / when is \[title\] on streaming | Moderate | **High** | Informational | Unblocked title pages |
| 4 | upcoming movies \[month\] 2026 | Moderate | **High** | Informational | Monthly "New This Month" shelf page |
| 5 | new movies on digital this week | Moderate | **High** | Informational | Weekly "New Releases Wall" page |
| 6 | tv time alternative | Moderate | **High** | Commercial | Comparison page + TV Time CSV import |
| 7 | movie and tv show watchlist app | Hard | **Medium** | Commercial | Homepage + features section |
| 8 | watchlist for movies and tv shows | Hard | **Medium** | Commercial | Homepage |
| 9 | letterboxd for tv shows | Moderate | **Medium** | Commercial | Comparison page (Letterboxd is film-only) |
| 10 | trakt alternative free | Moderate | **Medium** | Commercial | Comparison page |
| 11 | blockbuster nostalgia app / video store app | Easy | **Medium** | Commercial | About + press page |
| 12 | tv premiere dates \[season\] 2026 | Moderate | **Medium** | Informational | Seasonal premiere calendar page |
| 13 | movie premiere reminder app | Moderate | **Medium** | Commercial | Premium page (once notifications ship) |
| 14 | staff picks \[genre\] movies | Easy | **Medium** | Informational | Clerk's Shelf themed lists — on-brand editorial |
| 15 | simple watchlist app no social | Easy | **Medium** | Commercial | Homepage positioning line |
| 16 | best app to track movies and tv shows | Hard | **Low** | Commercial | Get listed in the roundups instead |
| 17 | letterboxd alternative | Hard | **Low** | Commercial | Comparison page (long game) |
| 18 | imdb watchlist alternative | Hard | **Low** | Commercial | Comparison page (long game) |

**What makes rows 2–5 winnable:** they regenerate every week, and the sites that own them (`digitalreleasedates.com`, `bingebase.com`) are thin template pages. A shelf that says "what's hitting the shelves this week" in the voice of a video-store clerk is a better answer, and every page ends in "Add to my shelf".

**Why row 6 matters now:** TV Time shut down on July 15, 2026, after 26.4M lifetime installs ([TechCrunch](https://techcrunch.com/2026/07/02/popular-tv-tracking-app-tv-time-is-shutting-down-as-company-focuses-on-ai)). Moviebase has already published eight TV Time pages and ranks for them. A TV Time CSV import would let Corner Video compete for those searchers honestly — but the 25-title free cap is a hard sell to someone importing hundreds of titles (see the marketing plan).

## Content gaps (in build order)

The site has one indexable page; these seven take it to a few dozen without writing a blog.

1. **Homepage explainer + waitlist field** — High priority, 2–3 hrs. Finding 1. Everything else links back here.
2. **Privacy, Terms, About, Pricing** — High, half a day total. Finding 3 plus the premium comparison. Pricing is also where the annual plan earns its keep: show $49.99/yr against $59.88 billed monthly.
3. **Real `/movies` and `/tv` routes** — High, 2 hrs. Promote the existing toggle into two indexable shelves: "Upcoming Movies & Release Dates" and "TV Premiere Dates".
4. **Release calendar pages** — High, 1 day to build, then automatic. `/new-this-week` and `/coming-soon/november-2026` style pages generated from the same data as the shelves, each with a two-sentence clerk's intro written by you. These are the pages most likely to bring search traffic in the first three months.
5. **Curated title pages** (after the TMDB conversation) — High, 1–2 days. Finding 2: unblock the titles on the current shelves only, with date blocks, add-to-shelf, schema and per-title OG images.
6. **Comparison pages** — Medium, half a day each. `/vs/letterboxd` ("Letterboxd for your movies *and* shows"), `/vs/trakt`, `/tv-time-alternative`. Be scrupulously fair — say where each competitor is better.
7. **Clerk's Shelf lists** — Medium, 1 hr each, ongoing. Themed lists ("Rainy Sunday rentals", "Straight-to-video gems") written in the store's voice. They are the on-brand version of Moviebase's "best heist movies to add to your watchlist" posts, and they're shareable on social.

## Technical SEO checklist

**Dec 14: Pass 18 · Fail 2 · Warning 5 (was Pass 15 · Fail 4 · Warning 5 on Nov 5, before the new bot-challenge row).** Every failure is a configuration or content choice, not a build problem.

| Check | Status (Dec 14) | Details |
| --- | --- | --- |
| Bot challenge on title pages | **Fail** | New: cookie-less requests to `/movies/[id]` get a 403 Cloudflare challenge — finding N1 |
| robots.txt | **Fail** | Still blocks `/movies/`, `/tv/`, `/cast-and-crew/` — on hold for TMDB (finding 2). AI training crawlers are blocked; that does not affect Google Search |
| Indexable content in HTML | **Warning** | Was Fail. Homepage now fully server-rendered (73 KB with the explainer); `/movies` and `/tv` still \~60 words before JavaScript — N3 |
| CLS | **Warning** | 0.104 on `/tv` (was 0.533); `scrollbar-gutter: stable` is set. Remaining shift: footer at \~1s — N4 |
| Image alt text | **Warning** | 35 of 36 poster images on `/tv` still have empty alt |
| Indexation | **Warning** | Search Console verified Dec 4 (per the marketing plan); the domain doesn't appear in search results yet |
| Backlinks | **Warning** | Not measurable without a tool |
| Sitemap coverage | **Pass** | Was Fail. 6 URLs: `/`, `/movies`, `/tv`, `/pricing`, `/privacy`, `/terms` |
| Privacy / Terms | **Pass** | Was Fail. Both live |
| Favicon.ico | **Pass** | Was Warning. Returns 200 |
| HTTPS | **Pass** | Serves over HTTPS |
| `html lang` | **Pass** | `en` |
| Viewport | **Pass** | `width=device-width, initial-scale=1` |
| Title tag | **Pass** | Unique per page: homepage, "Upcoming Movies & Release Dates", "TV Premiere Dates", Pricing, sign-up and sign-in |
| Meta description | **Pass** | Unique per page; homepage 160 chars, `/movies` and `/tv` 107 |
| Canonical | **Pass** | Self-referencing; homepage now matches `og:url` (no trailing slash) |
| Open Graph / Twitter | **Pass** | Full set; per-title `og:title` on title pages; generic on `/movies`, `/tv`, `/pricing` — N5 |
| Icons / manifest | **Pass** | SVG icon, 180px apple-touch-icon, web manifest, light and dark `theme-color` |
| Structured data | **Pass** | `WebApplication`, `operatingSystem: "Web"` |
| Heading hierarchy | **Pass** | One H1 per page; `/movies` and `/tv` share "Browse the aisles" — N3 |
| Custom 404 | **Pass** | Unknown URLs return a true 404 |
| TTFB | **Pass** | 37ms on `/tv` |
| LCP | **Pass** | 1.3s on `/tv` (the featured backdrop) |
| Page weight | **Pass** | Not re-measured; \~149 KB on Nov 5 |
| Third-party scripts | **Pass** | Cloudflare Web Analytics only |

## Competitor comparison

Corner Video wins on look and feel and loses on free-tier generosity; no competitor owns the video-store identity.

|  | Corner Video | [Letterboxd](https://letterboxd.com/about/pro/) | [Trakt](https://forums.trakt.tv/t/updating-trakt-limits-for-2026/101592) | [Simkl](https://docs.simkl.org/how-to-use-simkl/faq/frequently-asked-questions/simkl-alternatives/simkl-vs-trakt) | [Moviebase](https://moviebase.app/) |
| --- | --- | --- | --- | --- | --- |
| Movies + TV | Yes | Film only | Yes | Yes (+ anime) | Yes |
| Free list limit | **25 titles total** | — | 250 watchlist, 5 lists | Claims unlimited | — |
| Paid price | $4.99/mo, $49.99/yr | Pro $18.99/yr, Patron $48.99/yr | VIP $60/yr | Optional upgrade | — |
| Platforms | Web; iOS/Android coming | Web, iOS, Android | Web, iOS, Android | Web, apps | Android |
| Identity | **Video-store nostalgia** | Film-lover social network | Power-user scrobbling | Anime + TV | Clean Android tracker |
| Search surface | 1 page | Huge (every film, every review) | Large | Large | Large resources library |
| Imports | None observed | — | — | TV Time, Trakt | Trakt sync |

**What the table says:** the premium price sits at Letterboxd Patron's level, while the free tier is a tenth of Trakt's — the platform that drew the loudest backlash in this category when it capped free watchlists at 100 in 2025, then raised the cap to 250. That combination is the biggest risk in the plan, covered in the marketing plan.

**Closest positional neighbour:** BingeBrowse (formerly Bingebuster) — a 3D virtual Blockbuster for your streaming libraries — drew coverage in August 2026 from [PCWorld](https://www.pcworld.com/article/3211823/this-digital-blockbuster-clone-is-a-beautiful-nostalgia-trip.html), [What's on Netflix](https://www.whats-on-netflix.com/what-to-watch/bingebuster-3d-virtual-blockbuster-netflix-browser/), [TechRadar](https://techradar.com/streaming/blockbuster-is-making-an-unlikely-comeback-neighborhood-free-blockbuster-boxes-are-multiplying-for-dvd-and-blu-ray-fans-as-new-website-turns-netflix-into-a-3d-video-store) and No Film School. It is a browsing toy, not a tracker, so it's proof of press appetite for the angle rather than a direct competitor.

## Prioritized action plan

### Quick wins — this week

| # | Action | Impact | Effort | Dependencies | Status (Dec 14) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Verify Google Search Console + Bing Webmaster Tools; submit the sitemap; request indexing of the homepage | **High** | 20 min | None | Done | Verified and sitemap submitted Dec 4; domain not in search results yet |
| 2 | Homepage explainer section, **Start your shelf — free** button, app-waitlist email field | **High** | 2–3 hrs | None | Done | All three are server-rendered |
| 3 | Publish Privacy and Terms; link from footer and sign-up | **High** | 2 hrs | None | Done | Both live, in the footer and under the sign-up button |
| 4 | **Add to my shelf** for logged-out visitors on title pages | **High** | 1–2 hrs | None | Done | Per the marketing plan's checklist |
| 5 | Per-title `og:title` and `opengraph-image` | Medium | 1–2 hrs | None | Done | Per-title title and TMDB backdrop; generated image waits for Workers Paid (N2); check N1 |
| 6 | Email TMDB about a commercial agreement | **High** | 30 min | Before premium launches | Done | Sent; awaiting reply |
| 7 | Footer nav; free-tier line on `/signup`; poster alt text; `scrollbar-gutter: stable` | Medium | 1 hr | None | Partial | Poster alt text still empty |
| 8 | JSON-LD: Web-only `operatingSystem` for now, add `offers` at premium launch | Low | 10 min | None | Done | `offers` waits for premium |

### Strategic — this quarter

| # | Action | Impact | Effort | Dependencies | Status (Dec 14) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 9 | `/movies` and `/tv` routes; About and Pricing pages | **High** | Half day | #3 | Done | `/movies`, `/tv` and `/pricing` live and in the sitemap; the landing page replaces About |
| 10 | Weekly and monthly release-calendar pages | **High** | 1 day | #9 | Not started | `/new-this-week` and `/coming-soon` 404 |
| 11 | Unblock curated title pages with slugs, date blocks and `Movie`/`TVSeries` schema; add to sitemap | **High** | 1–2 days | #6, #4, #5, N1 | On hold | Waiting on TMDB; fix N1 first |
| 12 | Comparison pages: Letterboxd, Trakt, TV Time alternative | Medium | Half day each | #9 | Not started | No `/vs/` or `/tv-time-alternative` pages |
| 13 | Clerk's Shelf lists, one or two a month | Medium | 1 hr each | None | Not started | None found |
| 14 | Get listed in the "best movie tracker" roundups and on AlternativeTo | **High** | Ongoing | #2 — the site must explain itself first | Couldn't verify | Not visible in search results yet; now unblocked by #2 |

## Honest flags

**The robots block may have been deliberate — and it was a reasonable call.** Blocking thousands of TMDB-mirror pages on a brand-new domain is safer than indexing them all. The recommendation is not "remove the block"; it's "earn the unblock" with curated pages that carry something TMDB doesn't.

**The TMDB question outranks every SEO item.** If the commercial agreement comes back with terms that don't work at $4.99/month, the product's data source changes — and so does everything built on title pages. Ask before building item 11.

**SEO is a slow channel for a consumer app.** Release-date pages can bring traffic within weeks; everything else here compounds over months. The marketing plan leans on communities, press and launches for the first 90 days for that reason.

**Caveat:** indexation was inferred from live search results, CLS from a single lab run, and the TMDB reading from its public terms page — not legal advice.

## Sources

- [cornervideo.app](https://cornervideo.app/) — audited site, read November 5, 2026
- [TMDB API Terms of Use](https://www.themoviedb.org/api-terms-of-use)
- [TechCrunch — TV Time is shutting down](https://techcrunch.com/2026/07/02/popular-tv-tracking-app-tv-time-is-shutting-down-as-company-focuses-on-ai)
- [TechCrunch — TV Time co-founder launches Bingers](https://techcrunch.com/2026/08/04/tv-time-co-founder-launches-bingers-to-revive-the-beloved-tv-tracking-app/)
- [Trakt — Updating Trakt limits for 2026](https://forums.trakt.tv/t/updating-trakt-limits-for-2026/101592)
- [AlternativeTo — Trakt stricter free limits and VIP price rise](https://alternativeto.net/news/2025/2/trakt-tv-has-set-stricter-limits-for-free-users-and-raised-vip-subscription-prices-by-100-/)
- [Letterboxd — Paid subscriptions](https://letterboxd.com/about/pro/) · [App Pricing Lab — Letterboxd prices](https://www.apppricinglab.com/app/apple/1054271011)
- [Simkl vs Trakt](https://docs.simkl.org/how-to-use-simkl/faq/frequently-asked-questions/simkl-alternatives/simkl-vs-trakt)
- [Moviebase — TV Time alternatives](https://moviebase.app/resources/tv-time-alternatives)
- [Bingebase — How it works](https://bingebase.com/how-it-works) · [DigitalReleaseDates.com](https://digitalreleasedates.com)
- [PCWorld — This digital Blockbuster clone](https://www.pcworld.com/article/3211823/this-digital-blockbuster-clone-is-a-beautiful-nostalgia-trip.html)
- [What's on Netflix — Bingebuster](https://www.whats-on-netflix.com/what-to-watch/bingebuster-3d-virtual-blockbuster-netflix-browser/)
- [TechRadar — Blockbuster's unlikely comeback](https://techradar.com/streaming/blockbuster-is-making-an-unlikely-comeback-neighborhood-free-blockbuster-boxes-are-multiplying-for-dvd-and-blu-ray-fans-as-new-website-turns-netflix-into-a-3d-video-store)
- [TasteRay — Best movie watchlist apps 2026](https://www.tasteray.com/review/best-movie-watchlist-apps)
