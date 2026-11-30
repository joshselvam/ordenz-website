// Privacy policy and terms follow Malaysian PDPA practice (amended 2024): roles, DPO, transfers, rights, breach notice, BM notice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('privacy policy names roles, DPO, hosting outside Malaysia and the providers', () => {
  const p = read('src/privacy.html');
  assert.match(p, /The cafe is the data controller/);
  assert.match(p, /Our data protection officer is <b>Joshua Selvam<\/b>/);
  assert.match(p, /mailto:privacy@ordenz\.com/);
  assert.match(p, /Google Cloud in Singapore/);
  assert.match(p, /transferred outside Malaysia/);
  for (const v of ['Cloudflare', 'Sentry', 'Meta (WhatsApp)', 'Fiuu', 'Delivery apps and aggregators']) assert.ok(p.includes(v), v);
});

test('privacy policy gives rights (21 days), breach notice (72 hours) and delivery-partner data', () => {
  const p = read('src/privacy.html');
  assert.match(p, /We answer within 21 days/);
  assert.match(p, /Data portability/);
  assert.match(p, /Personal Data Protection Commissioner within 72 hours/);
  assert.match(p, /only where the partner sends them for that order/);
  assert.match(p, /does not use these details for marketing/);
});

test('privacy policy has a Bahasa Melayu notice', () => {
  const p = read('src/privacy.html');
  assert.match(p, /<h2 id="ringkasan-bm" lang="ms">Ringkasan notis privasi \(Bahasa Melayu\)<\/h2>/);
  assert.match(p, /Pegawai Perlindungan Data/);
  assert.match(p, /dalam masa 72 jam/);
});

test('terms say how OrdenZ handles a cafe\'s customer data', () => {
  const t = read('src/terms.html');
  assert.match(t, /4A\. How we handle your customers' data/);
  assert.match(t, /never for our own marketing/);
  assert.match(t, /tell you without undue delay if your cafe's data is involved in a breach/);
  assert.match(t, /Last updated: 30 November 2026/);
});
