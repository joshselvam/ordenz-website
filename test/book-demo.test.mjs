// Book a demo: online (instant slot) or a cafe visit (requested times), with an email fallback until a booking link is set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');

test('the page offers an online demo and a cafe visit, and says when owners usually book', () => {
  const p = read('src/book-demo.html');
  assert.match(p, /id="book-online"/);
  assert.match(p, /Online · 15 minutes/);
  assert.match(p, /id="book-visit" data-for-country="MY"/);
  assert.match(p, /Klang Valley for now/);
  assert.match(p, /never come during your rush hours/);
  assert.match(p, /3 to 5 pm on a weekday/);
  assert.match(p, /href="\/demo\/">Try the live demo/);
  assert.match(p, /href="\/privacy\/">privacy policy/);
});

test('booking links open the scheduler when set, otherwise a prefilled email', () => {
  const p = read('src/book-demo.html');
  assert.match(p, /\{\{#if bookOnlineUrl\}\}<a class="btn btn-cta" href="\{\{bookOnlineUrl\}\}" target="_blank" rel="noopener">Pick a time<\/a>/);
  assert.match(p, /\{\{#unless bookOnlineUrl\}\}<a class="btn btn-cta" href="mailto:\{\{email\}\}\?subject=Online%20demo/);
  assert.match(p, /\{\{#if bookVisitUrl\}\}<a class="btn btn-soft" href="\{\{bookVisitUrl\}\}"/);
  assert.match(p, /\{\{#unless bookVisitUrl\}\}<a class="btn btn-soft" href="mailto:\{\{email\}\}\?subject=Cafe%20visit%20demo/);
  assert.match(p, /youtube-nocookie\.com\/embed\/\{\{demoVideoId\}\}/);
});

test('the build checks the booking links and the video ID', () => {
  const b = read('build.mjs');
  assert.match(b, /bookOnlineUrl", "bookVisitUrl"\]\) if \(cfg\[k\] && new URL\(cfg\[k\]\)\.protocol !== "https:"\)/);
  assert.match(b, /\["demoVideoId", "tourVideoId"\]\) if \(cfg\[k\] && !\/\^\[A-Za-z0-9_-\]\{11\}\$\/\.test/);
  assert.match(b, /file: "book-demo\.html", out: "book-demo\/index\.html", path: "\/book-demo\/"/);
});

test('"Book a demo" buttons go to the booking page, and privacy lists the booking service', () => {
  assert.match(read('src/features.html'), /href="\/book-demo\/">Book a demo/);
  assert.match(read('src/demo.html'), /href="\/book-demo\/">Book a full walkthrough/);
  assert.match(read('src/index.html'), /href="\/book-demo\/">Book a full walkthrough/);
  assert.match(read('src/privacy.html'), /Cal\.com, if you book a demo/);
});

test('the built page links to the configured booking pages (or the email fallback) and is in the sitemap', () => {
  execFileSync(process.execPath, ['build.mjs'], { cwd: root, stdio: 'ignore' });
  const html = read('dist/book-demo/index.html');
  const cfg = JSON.parse(read('site.config.json'));
  if (cfg.bookOnlineUrl) assert.ok(html.includes(`href="${cfg.bookOnlineUrl}" target="_blank" rel="noopener">Pick a time`));
  else assert.match(html, /href="mailto:[^"]+\?subject=Online%20demo/);
  if (cfg.bookVisitUrl) assert.ok(html.includes(`href="${cfg.bookVisitUrl}" target="_blank" rel="noopener">Request a visit`));
  if (cfg.demoVideoId) assert.ok(html.includes(`youtube-nocookie.com/embed/${cfg.demoVideoId}`));
  if (cfg.tourVideoId) assert.ok(html.includes(`youtube.com/watch?v=${cfg.tourVideoId}`));
  assert.match(html, /so you come with your questions ready/);
  assert.match(read('dist/sitemap.xml'), /\/book-demo\//);
});
