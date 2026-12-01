// Site rework (Dec 2026): Book a demo is the main call to action, a dedicated /pricing/ page, and a home page
// that says the price and walks from the problem to the demo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');

test('header and footer lead to the booking page and the pricing page', () => {
  const header = read('src/_partials/header.html'), footer = read('src/_partials/footer.html');
  assert.match(header, /<a class="btn btn-cta" href="\/book-demo\/"[^>]*>Book a demo<\/a>/);
  assert.match(header, /<a href="\/pricing\/">Pricing<\/a>/);
  assert.doesNotMatch(header, /href="\/#contact"/);
  assert.match(header, /<a class="btn btn-cta top-cta" href="\/book-demo\/" aria-label="Book a demo">/);
  assert.match(read('src/assets/site.css'), /@media\(max-width:880px\)\{\.top-cta\{display:inline-flex/);
  assert.match(footer, /<a href="\/pricing\/">Pricing<\/a>/);
  assert.match(footer, /<a href="\/book-demo\/">Book a demo<\/a>/);
});

test('home: price line, why cafes switch, plans teaser and how it works, all ending in Book a free demo', () => {
  const home = read('src/index.html');
  assert.match(home, /<a class="btn btn-cta" href="\/book-demo\/">Book a free demo<\/a>/);
  assert.match(home, /From <b>\{\{priceStarterMy\}\}<\/b> a month · 30 days of Pro free · no contract/);
  assert.match(home, /From <b>\{\{priceStarterIn\}\}<\/b> a month/);
  for (const h of ['Queue at the counter?', 'Shouting orders to the kitchen?', 'Drawer never matches?', 'Internet down at lunch?']) assert.ok(home.includes(`<h3>${h}</h3>`), h);
  assert.match(home, /Cash is rounded to 5 sen/);
  assert.match(home, /On Starter and Pro the counter keeps billing offline/);
  assert.match(home, /<b data-for-country="MY">\{\{priceProMy\}\}<\/b>/);
  assert.match(home, /href="\/pricing\/">Compare plans/);
  assert.match(home, /<li><b>Go live<\/b><span>30 days of Pro free from your first real bill<\/span><\/li>/);
  assert.match(home, /\{\{#if demoVideoId\}\}<figure class="book-video home-video" data-for-country="MY">/);
  // Real screenshots only, from the site's own image folder.
  for (const src of home.matchAll(/class="home-why-card">[\s\S]*?<\/article>/g)) assert.match(src[0], /src="\/assets\/img\/[a-z0-9-]+\.webp"/);
});

test('pricing page: plans from config, honest about what is not included, cancel terms, book a demo', () => {
  const p = read('src/pricing.html'), b = read('build.mjs'), pr = read('pricing.mjs');
  assert.match(b, /file: "pricing\.html", out: "pricing\/index\.html", path: "\/pricing\/"/);
  assert.match(b, /renderPricing\(cfg\.pricing,"\/book-demo\/",cfg\.appUrl\)/);
  assert.match(pr, /Book a free demo<\/a>/);
  assert.match(p, /<!-- REGIONAL_PRICING -->/);
  assert.match(p, /Hardware: tablets, printers and screens are quoted separately/);
  assert.match(p, /fees are charged by your payment provider/);
  assert.match(p, /plan stays on until the end of the period you paid for and then does not renew/);
  assert.match(p, /If you pick neither, your cafe moves to Free: one paired device and 50 orders a day/);
  assert.doesNotMatch(p, /SST|GST/, 'no subscription tax wording until OrdenZ is registered');
  execFileSync(process.execPath, ['build.mjs'], { cwd: root, stdio: 'ignore' });
  const html = read('dist/pricing/index.html');
  assert.match(html, /id="pricing-MY"/);
  assert.match(html, /href="\/book-demo\/">Book a free demo/);
  assert.match(read('dist/sitemap.xml'), /\/pricing\//);
});

test('every public page offers Book a free demo; ads pages keep the trial first and pass the UTM to the demo', () => {
  for (const f of ['src/features.html', 'src/demo.html', 'src/start-a-cafe.html', 'src/pricing.html', 'src/index.html'])
    assert.match(read(f), /href="\/book-demo\/">Book a free demo<\/a>/, f);
  for (const f of ['src/my-pos.html', 'src/in-pos.html']) {
    const s = read(f);
    assert.equal((s.match(/<a class="btn btn-ghost js-utm" href="\/book-demo\/" data-utm-pass>Book a free demo<\/a>/g) || []).length, 2, f);
    assert.ok(s.indexOf('data-ads-conv="signup">Start free trial') < s.indexOf('href="/book-demo/" data-utm-pass'), f);
  }
});
