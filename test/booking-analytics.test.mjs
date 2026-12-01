import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => fs.readFileSync(path.join(dir, p), 'utf8');

function loadBookLinks() {
  const sandbox = { URL, URLSearchParams };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(read('src/assets/book-links.js'), sandbox);
  return sandbox.OrdenzBookLinks;
}

test('booking source: direct visit, Google visit and an ad campaign', () => {
  const { calParams } = loadBookLinks();
  assert.deepEqual({ ...calParams({}, { landing: '/', ref: '' }) }, { utm_source: 'direct', utm_medium: 'none', utm_campaign: 'website', utm_term: '', utm_content: '' });
  assert.deepEqual({ ...calParams({}, { landing: '/pricing/', ref: 'google.com' }) }, { utm_source: 'google.com', utm_medium: 'referral', utm_campaign: 'website', utm_term: '', utm_content: '/pricing/' });
  assert.deepEqual(
    { ...calParams({ utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'my-cafe-pos', utm_term: 'cafe pos' }, { landing: '/my/pos/', ref: 'google.com' }) },
    { utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'my-cafe-pos', utm_term: 'cafe pos', utm_content: '/my/pos/' });
});

test('booking source: odd characters are dropped and values stay short', () => {
  const { calParams } = loadBookLinks();
  const p = calParams({ utm_source: '<script>alert(1)</script>', utm_campaign: 'x'.repeat(300) }, {});
  assert.equal(p.utm_source, 'scriptalert1/script');
  assert.equal(p.utm_campaign.length, 80);
});

test('booking links: only cal.com links change, theme and layout stay, a direct visit does not reload the calendar', () => {
  const { calParams, withParams } = loadBookLinks();
  const html = read('src/book-demo.html').replace(/&amp;/g, '&');
  const cfg = JSON.parse(read('site.config.json'));
  for (const base of [cfg.bookOnlineUrl, cfg.bookVisitUrl]) {
    const src = html.match(new RegExp(`src="\\{\\{${base === cfg.bookOnlineUrl ? 'bookOnlineUrl' : 'bookVisitUrl'}\\}\\}([^"]+)"`))[1];
    const def = base + src;
    assert.equal(withParams(def, calParams({}, { landing: '/', ref: '' })), def, 'direct visit: same URL, so the iframe is not reloaded');
    const ad = withParams(def, calParams({ utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'dec-founding' }, { landing: '/my/pos/' }));
    assert.match(ad, /theme=light&layout=month_view&utm_source=facebook&utm_medium=paid&utm_campaign=dec-founding&utm_content=%2Fmy%2Fpos%2F$/);
  }
  assert.equal(withParams('https://wa.me/60111644186', calParams({}, {})), 'https://wa.me/60111644186');
  assert.equal(withParams('/book-demo/', calParams({}, {})), '/book-demo/');
});

function buildCopyWith(token) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ordenz-site-'));
  for (const f of ['build.mjs', 'pricing.mjs', 'site.config.json']) fs.copyFileSync(path.join(dir, f), path.join(tmp, f));
  fs.cpSync(path.join(dir, 'src'), path.join(tmp, 'src'), { recursive: true });
  const cfg = JSON.parse(fs.readFileSync(path.join(tmp, 'site.config.json'), 'utf8'));
  cfg.cfAnalyticsToken = token;
  fs.writeFileSync(path.join(tmp, 'site.config.json'), JSON.stringify(cfg, null, 2));
  return tmp;
}

test('the booking-source script loads on every page; analytics stay off without a token', () => {
  const tmp = buildCopyWith('');
  execFileSync(process.execPath, ['build.mjs'], { cwd: tmp, stdio: 'ignore' });
  for (const f of ['index.html', 'book-demo/index.html', 'pricing/index.html', 'my/pos/index.html', 'features/index.html']) {
    const h = fs.readFileSync(path.join(tmp, 'dist', f), 'utf8');
    assert.match(h, /<script src="\/assets\/book-links\.js" defer><\/script>/, f);
    assert.doesNotMatch(h, /cloudflareinsights/, f);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(tmp, 'dist/_headers'), 'utf8'), /cloudflareinsights/);
  assert.doesNotMatch(fs.readFileSync(path.join(tmp, 'dist/privacy/index.html'), 'utf8'), /Cloudflare Web Analytics/);
  assert.match(fs.readFileSync(path.join(tmp, 'dist/privacy/index.html'), 'utf8'), /the booking link tells Cal\.com how you found us/);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('the live config: Cloudflare Web Analytics on every page, CSP widened only for it', () => {
  const cfg = JSON.parse(read('site.config.json'));
  assert.match(cfg.cfAnalyticsToken, /^[a-f0-9]{32}$/);
  execFileSync(process.execPath, ['build.mjs'], { cwd: dir, stdio: 'ignore' });
  for (const f of ['index.html', 'book-demo/index.html', 'pricing/index.html', 'guide/index.html', '404.html']) {
    const h = fs.readFileSync(path.join(dir, 'dist', f), 'utf8');
    assert.equal((h.match(/static\.cloudflareinsights\.com\/beacon\.min\.js/g) || []).length, 1, `${f}: exactly one beacon, never counted twice`);
  }
  const headers = fs.readFileSync(path.join(dir, 'dist/_headers'), 'utf8');
  assert.match(headers, /script-src 'self' https:\/\/static\.cloudflareinsights\.com /);
  assert.match(headers, /connect-src 'self' https:\/\/cloudflareinsights\.com /);
});


test('with a Cloudflare token: beacon on every page, CSP allows only Cloudflare Insights, privacy says so', () => {
  const token = '0123456789abcdef0123456789abcdef';
  const tmp = buildCopyWith(token);
  execFileSync(process.execPath, ['build.mjs'], { cwd: tmp, stdio: 'ignore' });
  const home = fs.readFileSync(path.join(tmp, 'dist/index.html'), 'utf8');
  assert.match(home, new RegExp(`<script defer src="https://static\\.cloudflareinsights\\.com/beacon\\.min\\.js" data-cf-beacon='\\{"token":"${token}"\\}'></script>`));
  const headers = fs.readFileSync(path.join(tmp, 'dist/_headers'), 'utf8');
  assert.match(headers, /script-src 'self' https:\/\/static\.cloudflareinsights\.com /);
  assert.match(headers, /connect-src 'self' https:\/\/cloudflareinsights\.com /);
  assert.match(fs.readFileSync(path.join(tmp, 'dist/privacy/index.html'), 'utf8'), /Cloudflare Web Analytics, which sets no cookies/);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('a wrong Cloudflare token stops the build instead of shipping a broken tag', () => {
  const tmp = buildCopyWith('not-a-token"><script>');
  assert.throws(() => execFileSync(process.execPath, ['build.mjs'], { cwd: tmp, stdio: 'pipe' }), /cfAnalyticsToken/);
  fs.rmSync(tmp, { recursive: true, force: true });
});
