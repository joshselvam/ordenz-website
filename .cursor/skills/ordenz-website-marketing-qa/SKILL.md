---
name: ordenz-website-marketing-qa
description: >-
  Checks and fixes the OrdenZ marketing website (ordenz-website) to a business standard:
  layout and image/text alignment on every page and size, wording a cafe owner understands,
  honest claims, per-country prices and payments, SEO and social basics, links and the
  Book a demo flow. Use for any change to src/, the pricing block, booking page, copy review,
  "check the site", "is it ready for marketing", or before a website PR.
---

# OrdenZ website: marketing QA

Repo: `ordenz-website` (static, `node build.mjs` → `dist/`). AGENTS.md wins on any conflict
(no push/PR/merge without "Allow", no price changes without Joshua, no SST/GST wording about
OrdenZ's own subscription until registered).

## 1. Run the checks

```
node build.mjs
node --test test/*.test.mjs                       # report "# tests / # pass / # fail"
PW_FROM=../Ordernest-pos-AI/server/package.json node scripts/site-audit.mjs
node scripts/align-check.mjs                       # prices, trial days, add-ons match the app
```

`site-audit.mjs` loads every sitemap page + 404 at 320×568, 390×844, 412×892, 844×390,
800×1280, 1180×820, 1280×800, 1440×900, dark and light. FAIL lines block the PR; WARN
lines (`side-by-side-gap`) need a look by eye. `SHOTS=scripts/_capture/audit` saves full
pages at 1440 and 390: open them, a pass count alone is not a review.

`html, body` use `overflow-x: clip`, so a page never scrolls sideways even when content is
off screen. Never trust "no horizontal scroll": the audit checks text and images past the edge.

## 2. Layout rules (what went wrong before)

- **Grids that collapse to one column use `minmax(0,1fr)`, never `1fr`.** A `1fr` column cannot
  shrink below its widest child. The guide's one-row topic strip (~6,700px) pushed every guide
  topic off screen on phones and tablets until Dec 2026. Same for small 3-up fact boxes.
- **Side by side, both columns end close together.** A short text column next to a tall card
  leaves an empty block: move related content into the short side (e.g. "Bring these" next to
  the booking calendar), or make the short side `position: sticky` on wide screens.
- **Cards in a row line up**: titles, prices and buttons at the same height. Badges such as
  "Recommended" sit on the card edge (`position:absolute`), never in the flow.
- **Wide screens**: no section that fills only the left 60% with nothing on the right; use two
  columns (e.g. video + FAQ) or centre a readable column.
- **Images**: real app screenshots only, never stretched (aspect within 3%), never shown wider
  than their file, always with `alt`. Do not invent screens or data.
- **Templates**: `build.mjs` does not support `{{#if}}` inside another `{{#if}}`; the raw code
  shows on the page. A test fails on any `{{…}}` left in `dist/`.

## 3. Wording rules

Write for a cafe owner at rush hour. Short, plain, one idea per line.

- **No internal words on marketing pages**: server, config, seed, webhook, secret, mock,
  error log, file names (`customer-bill.html`), "Request"/"Requested" as jargon, "not built
  yet". Say what the owner sees: "orders arrive by themselves once that app is connected".
- **App tab names** (Board, House, Brief, Crew desk, Intake) are fine where the page explains
  them (Features has a one-line glossary); do not lead with them in the hero or spotlight.
- **No claims we cannot prove**: no "most owners…", no invented customers, figures or quotes.
  Testimonials only from real cafes that agreed, with name and cafe.
- **Per country, never mixed**: Malaysia = RM, DuitNow, SST, MyInvois, 5-sen rounding.
  India = ₹, UPI, GST, Tally. Every `data-for-country` block needs both sides when the line is
  country-specific (an India visitor must never see RM or DuitNow). Pricing cards get their
  payment and tax lines from `features(region)` in `pricing.mjs`.
- **Say it once**: the trial rule ("30 days of Pro from the first real bill, or from day 15")
  appears once per page section, not in the hero, the note and the lead together.
- **Tax**: the cafe's SST/GST on its bills is a feature. OrdenZ's own subscription has no tax
  wording ("Confirm taxes…", "excl. SST") until OrdenZ is registered.

## 4. Business basics per page

Title with "| OrdenZ" and under ~60 characters, a meta description, Open Graph and Twitter
tags, canonical URL, JSON-LD, exactly one `<h1>`, every internal link and image resolves
(a test checks `dist/`), every page reachable from the header or footer, the sitemap lists it.
Every marketing page ends in one clear next step: **Book a free demo** (ads pages `/my/pos/`
and `/in/pos/` keep **Start free trial** first).

## 5. Book a demo (Cal.com)

Frame the normal booking URL (`https://cal.com/ordenz/15min?theme=light&layout=month_view`),
not `/embed`: the `/embed` page starts hidden and only shows after Cal's `embed.js` on our page
sends a ready message, so a plain iframe stays a blank white box. Keep "Loading calendar…"
behind the frame and one quiet "Open it in a new tab" link under it. CSP `frame-src` must list
`https://cal.com https://app.cal.com`. The calendar cannot load in an offline container: check
it on the PR preview (`*-www.starnest.workers.dev`) or the local site in a real browser.

## 6. Tests and evidence

- A copy change that breaks an assertion: update the assertion **on purpose** to the new
  wording while keeping the fact it protects, and list it in the PR.
- Every bug fix gets a test that fails on the old code first (show it), then passes.
- Report: SHA, `origin/main` SHA, test counts, audit summary line, what you looked at by eye.
- End with the status table and what waits for Joshua (push, PR, merge, qa update).
