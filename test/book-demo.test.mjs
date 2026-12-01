// Book a demo: online (instant slot) or a cafe visit (requested times), with an email fallback until a booking link is set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');

test('the page offers an online demo and a cafe visit, with the steps, facts and when owners usually book', () => {
  const p = read('src/book-demo.html');
  assert.match(p, /<ol class="book-steps" aria-label="What happens next">/);
  for (const step of ['Book', 'Demo', 'Set up', 'Go live']) assert.match(p, new RegExp(`<li><b>${step}</b>`));
  assert.match(p, /30 days of Pro free from your first real bill/);
  assert.match(p, /<b>\{\{priceStarterMy\}\}<\/b><span>a month, Starter/);
  assert.match(p, /<label for="book-kind-online" id="book-online">Online · 15 min<\/label>/);
  assert.match(p, /<label for="book-kind-visit" id="book-visit" data-for-country="MY">At your cafe · 30 min<\/label>/);
  assert.match(p, /<input type="radio" name="book-kind" id="book-kind-online" class="book-radio" checked>/);
  assert.match(p, /Klang Valley for now/);
  assert.match(p, /never come during your rush hours/);
  // 'Most owners pick 3 to 5 pm' was removed: we have no booking data to back it (1 Dec 2026).
  assert.doesNotMatch(p, /Most owners pick/);
  assert.match(p, /<div data-for-country="IN"><b>\{\{priceStarterIn\}\}<\/b>/, 'an India visitor sees the rupee price, not RM');
  assert.match(p, /<li data-for-country="IN">How guests pay today: cash, card, UPI or delivery apps\.<\/li>/);
  assert.match(p, /href="\/demo\/">Try the live demo/);
  assert.match(p, /href="\/privacy\/">privacy policy/);
  assert.match(p, /from day 15 if you have not billed yet\. Practice bills do not start the trial/);
  assert.doesNotMatch(p, /<script/);
});

test('booking: inline calendar plus a new-tab link when set, otherwise a prefilled email', () => {
  const p = read('src/book-demo.html');
  assert.match(p, /\{\{#if bookOnlineUrl\}\}<div class="book-cal-wrap"><p class="book-cal-loading" aria-hidden="true">Loading calendar…<\/p><iframe class="book-cal" src="\{\{bookOnlineUrl\}\}\?theme=light&amp;layout=month_view&amp;utm_source=direct&amp;utm_medium=none&amp;utm_campaign=website" title="Book an online demo" loading="lazy"><\/iframe><\/div>/);
  // Cal.com's /embed page starts hidden and only shows itself after Cal's embed.js on the parent page
  // sends a ready message. A plain iframe never sends it, so /embed left a blank white box (1 Dec 2026).
  assert.ok(!/book(Online|Visit)Url\}\}\/embed/.test(p), 'no /embed calendar links: they stay blank without embed.js');
  assert.match(p, /<p class="book-alt">Calendar not showing\? <a href="\{\{bookOnlineUrl\}\}" target="_blank" rel="noopener">Open it in a new tab<\/a>/);
  assert.match(p, /\{\{#unless bookOnlineUrl\}\}<a class="btn btn-cta" href="mailto:\{\{email\}\}\?subject=Online%20demo/);
  assert.match(p, /\{\{#if bookVisitUrl\}\}<div class="book-cal-wrap"><p class="book-cal-loading" aria-hidden="true">Loading calendar…<\/p><iframe class="book-cal" src="\{\{bookVisitUrl\}\}\?theme=light/);
  assert.match(p, /<p class="book-alt">Calendar not showing\? <a href="\{\{bookVisitUrl\}\}" target="_blank" rel="noopener">Open it in a new tab<\/a>/);
  assert.match(p, /\{\{#unless bookVisitUrl\}\}<a class="btn btn-soft" href="mailto:\{\{email\}\}\?subject=Cafe%20visit%20demo/);
  assert.match(p, /youtube-nocookie\.com\/embed\/\{\{demoVideoId\}\}/);
  const css = read('src/assets/site.css');
  assert.match(css, /#book-kind-online:checked~\.book-pane--online,#book-kind-visit:checked~\.book-pane--visit\{display:block\}/);
});

test('the build checks the booking links and the video ID', () => {
  const b = read('build.mjs');
  assert.match(b, /bookOnlineUrl", "bookVisitUrl"\]\) if \(cfg\[k\] && new URL\(cfg\[k\]\)\.protocol !== "https:"\)/);
  assert.match(b, /\["demoVideoId", "tourVideoId"\]\) if \(cfg\[k\] && !\/\^\[A-Za-z0-9_-\]\{11\}\$\/\.test/);
  assert.match(b, /file: "book-demo\.html", out: "book-demo\/index\.html", path: "\/book-demo\/"/);
});

test('"Book a demo" buttons go to the booking page, and privacy lists the booking service', () => {
  assert.match(read('src/features.html'), /href="\/book-demo\/">Book a free demo/);
  assert.match(read('src/demo.html'), /href="\/book-demo\/">Book a free demo/);
  assert.match(read('src/index.html'), /href="\/book-demo\/">Book a free demo/);
  assert.match(read('src/privacy.html'), /Cal\.com, if you book a demo/);
  assert.match(read('src/privacy.html'), /booking calendar on our Book a demo page is loaded from Cal\.com/);
});

test('the built page links to the configured booking pages (or the email fallback) and is in the sitemap', () => {
  execFileSync(process.execPath, ['build.mjs'], { cwd: root, stdio: 'ignore' });
  const html = read('dist/book-demo/index.html');
  const cfg = JSON.parse(read('site.config.json'));
  if (cfg.bookOnlineUrl) { assert.ok(html.includes(`href="${cfg.bookOnlineUrl}" target="_blank" rel="noopener">Open it in a new tab`)); assert.ok(html.includes(`src="${cfg.bookOnlineUrl}?theme=light&amp;layout=month_view&amp;utm_source=direct&amp;utm_medium=none&amp;utm_campaign=website"`)); assert.ok(!html.includes(`${cfg.bookOnlineUrl}/embed`)); }
  else assert.match(html, /href="mailto:[^"]+\?subject=Online%20demo/);
  if (cfg.bookVisitUrl) assert.ok(html.includes(`href="${cfg.bookVisitUrl}" target="_blank" rel="noopener">Open it in a new tab`));
  if (cfg.demoVideoId) assert.ok(html.includes(`youtube-nocookie.com/embed/${cfg.demoVideoId}`));
  if (cfg.tourVideoId) assert.ok(html.includes(`youtube.com/watch?v=${cfg.tourVideoId}`));
  assert.match(html, /so you come with your questions ready/);
  assert.match(read('dist/sitemap.xml'), /\/book-demo\//);
});
