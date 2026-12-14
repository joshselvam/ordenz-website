import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Pins the website to the app's Counter / Grab & Go QR (ordenz-app main 55ca62eb: server/src/grab-go.js,
// public/js/views/house-grab-go.js), table QR modes (src/tableqr.js QR_MODES + table_qr_pay_enabled) and the
// kiosk "Pay on Kiosk before sending to kitchen" switch (migrations/229_kiosk_pay_first.sql).
// 14 Dec 2026 (app ff18e8cf): Grab & Go has its own grabGo plan flag (Free off; Starter, Essentials, Pro on) and
// owner/manager limits (GRAB_GO_LIMIT_SPECS: per phone 3 max 10, unpaid 15, per hour 120, per address/min 25, unpaid in kitchen 30).
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('features page has a Grab & Go QR block that matches the app', () => {
  const html = read('src/features.html');
  const block = html.match(/id="grab-go"[\s\S]*?id="showcase"/)?.[0];
  assert.ok(block, 'Grab & Go QR feature block with id="grab-go"');
  const t = text(block);
  assert.match(t, /Grab & Go QR · Starter/);
  assert.match(t, /Starter, Essentials and Pro/);
  assert.match(t, /Table QR and pickup slots stay on Essentials/);
  assert.doesNotMatch(t, /same plan as pickup slots/);
  assert.match(t, /3 orders in progress per phone/);
  assert.match(t, /House → Delivery & connections/);
  assert.match(t, /Grab & Go order limits/);
  assert.match(t, /place and track several orders/);
  assert.match(t, /off until the owner turns it on in House → Delivery & connections → Counter \/ Grab & Go QR/);
  assert.match(t, /Print QR/);
  assert.match(t, /Pay first is the default: unpaid orders never reach the Kitchen or the Token screen/);
  assert.match(t, /staff accept each order first/);
  assert.match(t, /straight to the kitchen/);
  assert.match(t, /pay at the counter when they collect/);
  assert.match(t, /token/);
  // No pickup slot: Grab & Go is order-now. Never claim a pickup time, an app download or a sign-up.
  assert.doesNotMatch(t, /download|sign-up required|pick a time/i);
  assert.ok(html.includes('href="#grab-go"') || /toc|spotlight/.test(html), 'reachable');
});

test('Grab & Go: India says UPI, Malaysia says DuitNow, never mixed', () => {
  const html = read('src/features.html');
  const inLine = html.match(/<li data-for-country="IN">[^<]*Grab &amp; Go[\s\S]*?<\/li>/)?.[0] || '';
  const myLine = html.match(/<li data-for-country="MY">[^<]*Grab &amp; Go[\s\S]*?<\/li>/)?.[0] || '';
  assert.match(inLine, /UPI/); assert.doesNotMatch(inLine, /DuitNow|RM/);
  assert.match(myLine, /DuitNow/); assert.doesNotMatch(myLine, /UPI|₹/);
});

test('guide has a Grab & Go topic with the three order flows', () => {
  const html = read('src/help.html');
  const topic = html.match(/<article class="g-topic" id="grabgo"[\s\S]*?<\/article>/)?.[0];
  assert.ok(topic, 'help topic id="grabgo"');
  const t = text(topic);
  assert.match(t, /House → Delivery & connections → Counter \/ Grab & Go QR/);
  assert.match(t, /Grab & Go order limits/);
  assert.match(t, /3 orders in progress per phone \(up to 10\)/);
  assert.match(t, /15 unpaid orders waiting/); assert.match(t, /120 orders an hour/); assert.match(t, /25 orders a minute from one Wi.Fi address/); assert.match(t, /30 unpaid orders already in the Kitchen/);
  assert.match(t, /Place another order/);
  assert.match(t, /Pay first/); assert.match(t, /accept/); assert.match(t, /straight to the kitchen/);
  assert.match(t, /Turning it off keeps the same code/);
  assert.match(t, /Starter/); assert.doesNotMatch(topic, /Grab &amp; Go QR at the counter \(Essentials\)/);
});

test('table QR copy matches the app: staff accept or straight to kitchen, optional pay on phone', () => {
  for (const p of ['src/features.html', 'src/help.html']) {
    const t = text(read(p));
    assert.doesNotMatch(t, /Guests pay at the counter\./, p + ': table QR pay-on-phone exists now');
    assert.doesNotMatch(t, /Guests cannot split and pay online yet/, p);
    assert.match(t, /straight to the kitchen/, p);
    assert.match(t, /Guests can pay on their phone/, p);
  }
});

test('kiosk copy mentions the Pay on Kiosk before sending to kitchen switch', () => {
  for (const p of ['src/features.html', 'src/help.html']) {
    const t = text(read(p));
    assert.match(t, /Pay on Kiosk before sending to kitchen/, p);
    assert.match(t, /Pay at counter instead/, p);
  }
});

test('plans, home and privacy list Grab & Go QR', async () => {
  const { renderPricing } = await import('../pricing.mjs').catch(() => ({}));
  const src = read('pricing.mjs');
  assert.match(src, /starter:\[[^\]]*'Grab & Go QR ordering at the counter'/);
  assert.doesNotMatch(src, /essentials:\[[^\]]*Grab & Go/);
  assert.doesNotMatch(src, /pro:\[[^\]]*Grab & Go/);
  const help = text(read('src/help.html'));
  assert.ok((help.match(/Grab & Go QR is on Starter, Essentials and Pro/g) || []).length >= 4, 'plans topic + FAQ, both countries');
  for (const p of ['src/my-pos.html','src/in-pos.html']) { const h = read(p); assert.match(h, /<h3>Starter[^<]*<\/h3>\s*<p>[^<]*Grab &amp; Go QR/, p); assert.doesNotMatch(h, /<h3>Essentials[^<]*<\/h3>\s*<p>[^<]*Grab &amp; Go/, p); }
  assert.match(read('src/index.html'), /<h3>Starter<\/h3>[\s\S]{0,300}Grab &amp; Go QR/);
  assert.doesNotMatch(read('src/index.html'), /catering, pickup and Grab &amp; Go QR/);
  assert.match(read('src/index.html'), /Grab &amp; Go QR/);
  assert.match(read('src/privacy.html'), /Grab &amp; Go QR orders/);
  void renderPricing;
});
