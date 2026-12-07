// Site rework (Dec 2026): Book a demo is the main call to action, a dedicated /pricing/ page, and a home page
// that says the price and walks from the problem to the demo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  assert.match(home, /From <b>\{\{priceStarterMy\}\}<\/b> a month\. No contract\./);
  assert.match(home, /From <b>\{\{priceStarterIn\}\}<\/b> a month/);
  for (const h of ['Queue at the counter?', 'Shouting orders to the kitchen?', 'Drawer never matches?', 'Internet down at lunch?']) assert.ok(home.includes(`<h3>${h}</h3>`), h);
  assert.match(home, /Cash is rounded to 5 sen/);
  assert.match(home, /On Starter, Essentials and Pro the counter keeps billing offline/);
  assert.match(home, /<b data-for-country="MY">\{\{priceProMy\}\}<\/b>/);
  assert.match(home, /\{\{priceEssentialsMy\}\}/);
  assert.match(home, /href="\/pricing\/">Compare plans/);
  assert.match(home, /<li><b>Go live<\/b><span>30-day Pro trial from your first real bill<\/span><\/li>/);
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
  assert.match(p, /If you pick none, your cafe moves to Free: one paired device and 50 orders a day/);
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

test('no built page shows raw template code (nested {{#if}} is not supported by build.mjs)', () => {
  const dir = fileURLToPath(root);
  execFileSync(process.execPath, ['build.mjs'], { cwd: dir, stdio: 'ignore' });
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []);
  const bad = walk(path.join(dir, 'dist')).filter(f => /\{\{[#/>]?\s*[A-Za-z]/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad.map(f => path.relative(dir, f)), []);
});

test('pricing cards: the Recommended badge does not push the Pro title down', () => {
  const css = fs.readFileSync(new URL('src/assets/site.css', root), 'utf8');
  assert.match(css, /\.card\.plan\{position:relative\}\.card\.plan \.plan-flag\{position:absolute;top:-12px;right:18px;margin:0\}/);
});

test('every internal link and image on the built site points to a file that exists', () => {
  const dir = fileURLToPath(root);
  execFileSync(process.execPath, ['build.mjs'], { cwd: dir, stdio: 'ignore' });
  const dist = path.join(dir, 'dist');
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const files = new Set(walk(dist).map(f => '/' + path.relative(dist, f).split(path.sep).join('/')));
  const ok = u => { u = u.split('#')[0].split('?')[0]; return !u || files.has(u) || files.has(u.replace(/\/?$/, '/index.html')) || files.has(u + '.html'); };
  const broken = [];
  for (const f of [...files].filter(f => f.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(dist, f), 'utf8');
    for (const [, u] of html.matchAll(/(?:href|src)="(\/[^"/][^"]*|\/)"/g)) if (!ok(u)) broken.push(`${f} -> ${u}`);
  }
  assert.deepEqual(broken, []);
});

test('every page title carries the OrdenZ name', () => {
  const b = fs.readFileSync(new URL('build.mjs', root), 'utf8');
  for (const [, t] of b.matchAll(/title: "([^"]+)"/g)) assert.match(t, /OrdenZ/, t);
});

test('single-column grids on small screens can shrink (guide topic strip and booking facts stayed off screen)', () => {
  const css = fs.readFileSync(new URL('src/assets/site.css', root), 'utf8');
  // A plain 1fr column cannot get narrower than its widest child: the guide's one-row topic strip
  // (about 6,700px) pushed the whole guide off screen on phones and tablets (live on main until Dec 2026).
  assert.match(css, /\.g-layout\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.book-main\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.book-facts\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.doesNotMatch(css, /\.g-layout\{grid-template-columns:1fr\}|\.book-main\{grid-template-columns:1fr\}/);
});

test('no doubled phrases in the page copy (e.g. "with your own menu with your own menu")', () => {
  const dir = fileURLToPath(root);
  const bad = [];
  for (const f of fs.readdirSync(path.join(dir, 'src')).filter(f => f.endsWith('.html'))) {
    const text = fs.readFileSync(path.join(dir, 'src', f), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    for (const m of text.matchAll(/\b((?:\w+ ){3}\w+) \1\b/g)) bad.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual(bad, []);
});

test('features page leads to a demo: short buying FAQ, one mid-page prompt, ends on Book a free demo; the long FAQ lives in the guide', () => {
  const f = fs.readFileSync(new URL('src/features.html', root), 'utf8');
  const g = fs.readFileSync(new URL('src/help.html', root), 'utf8');
  const faq = f.slice(f.indexOf('<section id="faq">'), f.indexOf('</section>', f.indexOf('<section id="faq">')));
  const asked = [...faq.matchAll(/<summary>([^<]+)<\/summary>/g)].map((m) => m[1]);
  assert.equal(new Set(asked).size, 10, 'ten buying questions on Features');
  for (const q of ['Does it work without internet?', 'Which payments are supported?', 'How do the Pro trial and billing work?', 'What should I budget beyond the plan?', 'Can I move from another POS?']) assert.ok(asked.includes(q), q);
  assert.match(faq, /href="\/guide\/#faq"/);
  const moved = g.slice(g.indexOf('<article class="g-topic" id="faq"'), g.indexOf('</article>', g.indexOf('<article class="g-topic" id="faq"')));
  assert.equal((moved.match(/<details/g) || []).length, 27, 'the other 27 answers moved, none lost');
  for (const q of ['Which licences do I need to open a cafe?', 'What is TableTurn?', 'Can I take bulk and catering orders?', 'Which connections need extra setup?']) assert.ok(moved.includes(q), q);
  for (const q of asked) assert.ok(!moved.includes(`<summary>${q}</summary>`), `not in both places: ${q}`);
  assert.equal((f.match(/class="feature-cta"/g) || []).length, 1);
  const last = f.slice(f.lastIndexOf('<section'));
  assert.match(last, /<h2>See OrdenZ at your cafe<\/h2>[\s\S]*Book a free demo/, 'page ends on the demo');
  assert.doesNotMatch(f, /<p class="trial">/, 'trial rule is said once, in the FAQ, not again in the hero');
});
