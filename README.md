# OrdenZ website

The company website: OrdenZ home page, the OrdenZ product page, the OrdenZ live demo,
the privacy policy and the delete-account page. Plain HTML and CSS, built by a tiny script with no dependencies.

```
ordenz-website/
├── site.config.json   ← company name, contact email, WhatsApp, prices, Play Store link, site address
├── build.mjs          builds everything into dist
└── src/               pages, shared header/footer, styles, images and logos
```

The live demo page (`/demo/`) opens the real OrdenZ app on the demo server set in `demoUrl`, as any role (owner, manager, cashier, captain, chef, store keeper, cleaning, kiosk, token TV). That server runs with `DEMO_PUBLIC=true` and `DEMO_LIVE=true`, so its data is live and it's rebuilt every night; see "Public live demo server" in the OrdenZ README. The demo server is deployed separately. Verify its deployed version before using it with a client; a local build does not publish either service.

The offline sample (`/demo/preview/`) is `src/demo/index.html`, a limited standalone sample based on `docs/index.html`. It is separate from the current full app. Tip copy names Brief, Crew desk, Board, House and Intake (the preview still does not implement those screens). Owner sales heading matches the app cafe name, not the old “Today at…” title. The page explicitly labels its simulated payments, uses the current light workspace palette, and links back to demo options. Shared pages and the sample use a versioned OrdenZ SVG favicon to refresh cached tab icons.

## What's on the site

| Page | Source | What it shows |
|---|---|---|
| Home | `src/index.html` | OrdenZ and its products |
| OrdenZ | `src/features.html` | Features (kiosk in eight languages, voice, UPI, kitchen, printing, offline, stock, owner dashboard, team roles, marketing; Essentials: recipes, Intake, bulk & catering, TableTurn, day book; Pro adds loyalty, campaigns, delivery, linked outlets, ads and food court), plans, FAQ, contact |
| Malaysia Ads LP | `src/my-pos.html` | `/my/pos/` — Ring up a bill / Tap to bill for Google Ads (MY) |
| India Ads LP | `src/in-pos.html` | `/in/pos/` — Ring up a bill / Tap to bill for Google Ads (IN) |
| Live demo | `src/demo.html` | Opens the live demo server as any role (or the browser preview until `demoUrl` is set) |
| Browser preview | `src/demo/index.html` | The server-free kiosk and counter preview, copied from `docs/index.html` in the OrdenZ repo |
| Guide | `src/help.html` | Step-by-step help with pictures, filtered by role and searchable. Update it with every new feature |
| Privacy | `src/privacy.html` | What the app handles, including item photos and bulk-order customer details. Update the "Last updated" date when it changes |
| Delete account | `src/delete-account.html` | The Play Store account-deletion page |

Keep the OrdenZ page in step with the app: the trial is a 30-day Pro trial from the first real bill, or starts after the 15-day setup window; Starter is slim counter ops (UPI/offline, stock, up to 5 devices, owner from any browser); Essentials adds recipes, Intake, bulk & catering, TableTurn/table QR, day book/Tally, voice/AI and unlimited devices; Pro includes those plus loyalty, campaigns, delivery, outlets, ads and food court by default (usage still metered). Country prices come from `pricing.IN` and `pricing.MY` in `site.config.json` and must match `GET /api/plans/public`.

Images in `src/assets/img/` include real app screenshots, `botanical-cafe.webp` for local hero-layout previews only (not under the live home slideshow), and `cafe-storefront.webp`, a 244×194 storefront crop that sits beside the home headline on phone and desktop. The live Guest ads panel and Showcase slide use Option B (`src/assets/img/showcase/option-b-drink.jpg`, Cafe latte) in layout L1 (ads beside the bill). Picture options A–F live in `src/assets/img/showcase/`. Layouts L1–L3 and those pictures are a local-only preview in `src/ads-layouts.html` (noindex, not in the header, not built into `dist` — same as `src/hero-layouts.html`). The live home page stays on L1 + B until you pick.

**Cafe in motion** is the marketing front-page system on this branch: the live home ships **Shift reel** (brand-first hero, larger motion stage, no botanical strip under the pills, short visual chapters plus a slim day timeline). The hero slideshow and tour video start muted on load when motion and data saving allow it. Outline CTA stays **Book a full walkthrough**. Until `demoUrl` is set, `/demo/` embeds `/demo/preview/#kiosk` in an always-visible iframe (kiosk open by default) with a full-screen link kept for accessibility. Four more compositions — Morning rush, Counter stage, Token moment, Guest latte — are a local noindex picker in `src/cafe-in-motion.html` (same pattern as Guest latte Option B / hero-layouts). Preview with `npx --yes serve dist -l 4188` (or `serve src` for the picker). Actual app screenshots sit above the artwork as responsive HTML images; links and controls remain native HTML. All public navigation links stay available on small screens.

Build with `node build.mjs`, then preview at `http://localhost:8088` using the app repository's local Docker overlay. These changes do not publish the website or the Android app.

## Change the details

Edit `site.config.json` and push. Empty settings are left out of the pages.

| Setting | What it changes |
|---|---|
| `email`, `whatsapp` | Contact buttons and the privacy / delete-account pages |
| `pricing.IN`, `pricing.MY` | Monthly and annual plan amounts, currency, locale and display status for each country |
| `playUrl` | Shows a "Get it on Google Play" button once the app is live |
| `appUrl` | Your OrdenZ server address, for "Sign in" and the in-app delete page |
| `demoUrl` | The live demo server, for example `https://demo.ordenz.com`. Empty: the demo page sends visitors to the browser preview |
| `siteUrl` | The site's address (used for search engines and link previews) |
| `legalName`, `legalRegistration`, `legalIncorporated` | Malaysia platform company on privacy, terms and footer |
| `legalNameIn`, `legalNoteIn` | India approved company name (incorporation in progress; no CIN) |
| `adsTagId`, `adsConvSignupClickLabel`, `adsConvDemoLabel` | Optional Google Ads tag for `/my/pos/` and `/in/pos/`. Leave empty until you have real IDs — empty means no tag script and no CSP widen. Signup-click and demo-submit labels fire website conversions; the real **account signup** conversion still needs a separate `ordenz-app` PR to keep `gclid` through app signup. |

## Roadmap (website / growth)

- **India Ads LP** `/in/pos/` — in progress on this branch (mirror of Malaysia `/my/pos/` with ₹, GST, UPI).
- **Google Ads campaigns** (later) — separate Search campaigns geo-targeted to Malaysia → Final URL `/my/pos/` and India → Final URL `/in/pos/`; negatives for postal “POS”; conversion via `adsTagId` when IDs are set. Do not launch spend until both LPs are live and Search Console indexing is requested.

## Preview on your computer

```bash
node build.mjs
npx serve dist        # or open dist/index.html
```

## Publish free on Cloudflare

1. Create a free account at <https://dash.cloudflare.com>.
2. Go to **Compute → Workers & Pages → Create application → Import a repository**, and pick `ordenz-website` (private repos are fine).
3. Use these settings:
   - Project name: `www` (must match `"name"` in `wrangler.jsonc`)
   - Build command: `node build.mjs`
   - Deploy command: `npx wrangler deploy`
4. Click **Deploy**. The site goes live at `https://www.<your-subdomain>.workers.dev`. Put that address in `siteUrl` in `site.config.json`.
5. Every push to `main` rebuilds the site automatically.

GitHub Actions runs the same checks: the **Website** workflow is test, then build. Branch protection on `main` requires them (and Cloudflare's "Workers Builds: www") before a pull request can merge. Actions never deploys; Cloudflare's Git connection is the only publisher: `main` goes to www.ordenz.com, every other branch gets a preview version (non-production deploy command `npx wrangler versions upload`), and the `qa` branch goes to qa.ordenz.com through a second Worker, `www-qa` (deploy command `npx wrangler deploy --env qa`, kept behind Cloudflare Access).

`wrangler.jsonc` tells Cloudflare to serve the built `dist` folder as a static site, with `_headers`, `_redirects` and the 404 page.

**Add your own domain later** (e.g. `ordenz.in`): go to the Pages project → **Custom domains → Set up a domain**, and follow the steps. Then update `siteUrl` in `site.config.json`.

**Google Play links** once it's live:
- Privacy policy: `https://www.ordenz.com/privacy/`
- Account deletion: `https://www.ordenz.com/delete-account/`

## Cafe Crest brand refresh — 26 October 2026

The selected Cafe Crest replaces the earlier OZ cup mark in the header, footer, product icon, favicons and wordmarks. Brand SVG files embed a compressed raster rendition of the approved master; they are not editable vector illustrations. Social preview art is `src/assets/og.jpg`. Full master and image-generation source stay in the app repository. Rebuild locally with `node build.mjs`. The matching media package lives under `../Social Media/OrdenZ Cafe Crest Package 2026-10-26`. No public deployment is performed by this refresh.

## Regional pricing tabs — 27 October 2026

`site.config.json` → `pricing` is the display data for the India and Malaysia panels. `pricing.mjs` validates and renders accessible server-built cards; `src/assets/pricing.js` switches country and billing cycle without contacting payment services. India values match the current app billing constants. MYR list prices are settled by invoice; online MYR subscription checkout is not enabled. Do not publish a quote as a guaranteed checkout price without matching billing configuration, regional readiness, tax/support terms and approval.

Build: `node build.mjs`. Unit checks: `node --test test/pricing.test.mjs`. Local responsive/keyboard/no-JS tests and India billing-parity assertions: run the app repository’s `server/scripts/website-pricing-qa.mjs` with the local site at port 8088.

The legacy `priceStarter` and `pricePro` strings are no longer used by the regional pricing renderer. No backend subscriptions or customer prices were changed.

## Website content review — 27 October 2026

Reviewed StoreHub's homepage and F&B page (https://www.storehub.com/ and https://www.storehub.com/fb) for buying-journey structure. The OrdenZ homepage now focuses on cafe/bakery, quick-service and catering workflows, a three-stage service journey, and a prepare/practise/decide pilot checklist. The existing Cafe Crest / Indie Botanical design and regional pricing remain.

Product FAQs explain migration limits, configured services, third-party costs, hardware checks and demo availability. Automatic Malaysian DuitNow QR needs an approved Fiuu merchant; live bank settlement is confirmed separately. Menu screenshot import is distinguished from delivery-app order intake (typed at the counter, or a signed webhook only when that partner's webhook secret is set on the server). No customer counts, testimonials, uptime guarantees or support SLA were invented. Collect consented pilot stories and measured results before adding social proof.

Built since: table QR ordering, guest waitlist QR with wait minutes, split and multiple-payment bills, day-end cash closing, delivery-app orders with payouts and signed webhook intake, purchase day book and GST/SST working sheets, Tally import (not a live push), linked outlets with date range, copy menu and stock transfers (cap 50), Malaysian e-invoice ZIP submitted via the cafe's provider (OrdenZ does not log in to MyInvois), PIN clock-in with hours and EPF/SOCSO or PF/ESI working sheets (not government filing), Fiuu DuitNow QR, pickup slots, and cafe-owner referrals (30 extra Pro days for the new cafe; one free month when they first pay, added now or banked — up to 6 unused credits, 12-month expiry, then pay and free months alternate).

## Regional prices — 7 December 2026 (Free / Starter / Essentials / Pro)

Malaysia Starter: RM97 monthly / RM970 yearly; Essentials: RM197 monthly / RM1,970 yearly; Pro: RM367 monthly / RM3,670 yearly. India Starter: ₹699 monthly / ₹6,990 yearly; Essentials: ₹1,699 monthly / ₹16,990 yearly; Pro: ₹2,699 monthly / ₹26,990 yearly. Free is ₹0 / RM0. Annual prices equal ten monthly payments. The app's regional defaults match this configuration. Approved public catalog versions override website defaults; client-specific bundles and existing agreements are excluded from the public feed. India provider plan amounts must match before checkout; Malaysia remains invoiced. Deployment is required for these source changes to appear online.

## Responsive verification — 30 October 2026

All ten built pages pass 140 Chromium layout cases: seven phone/tablet/desktop sizes, light and dark. Checks include navigation containment, horizontal overflow, theme switching, contact/pricing anchor visibility, regional pricing controls, reduced-motion video behaviour, JavaScript errors and local links/assets. Nine website source/pricing tests pass. The shared header now grows when navigation wraps, small-screen controls have 44px targets, and anchor spacing follows the measured header height.

Build with `node build.mjs`, then run `node server/scripts/website-layout-qa.mjs` from the sibling app repository. `BROWSER_EXE` can override the default installed Playwright Chromium. Firefox selection is supported with `QA_BROWSER_ENGINE=firefox`, but the installed Firefox could not launch on this Windows test host; no Firefox pass is claimed. Results and screenshots are in the app's `artifacts/device-qa-20261030/website/`. These source changes have not been published.

## Security and content alignment — 2 November 2026

The demo page now distinguishes the limited browser preview from a configured full live demo. The preview retains the site CSP, with hashes normalised to browser line endings. Printing, slim Starter vs Essentials (bulk & catering on Essentials) vs Pro, staff PIN/clock-in, optional support-AI disclosure and annual-price wording match the current app contracts. Run `node build.mjs` before `node --test test/*.test.mjs`; the app checkout also provides `node server/scripts/content-security-qa.mjs` for regional price, bundled privacy and CSP browser checks. No deployment is performed by these checks.

## IA / Playwright QA notes — 3 November 2026

Marketing and demo copy use Brief, Crew desk, Board, House, Intake, Recipes, Bulk and Plan (Offers + Campaigns stay separate; TableTurn name stays). Full device/walk matrix lives in the sibling app `docs/playwright-all-devices.prompt.txt` and `docs/playwright-all-devices.REVIEW.md`. Short website mirror: `docs/qa-ia-playwright.notes.txt`. `/demo/preview/` remains a limited browser sample, not the live cafe.
