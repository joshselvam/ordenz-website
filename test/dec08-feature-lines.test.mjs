import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const FEATURES = 'src/features.html';

/** @param {string} html @param {string} phrase */
function linesContaining(html, phrase) {
  const out = [];
  for (const m of html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) {
    const text = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (text.includes(phrase)) out.push(text);
  }
  return out;
}

/** @param {string} html @param {string} phrase @param {number} min @param {number} max */
function assertLineCount(html, phrase, min, max) {
  const n = linesContaining(html, phrase).length;
  assert.ok(n >= min && n <= max, `expected ${phrase} in ${min}–${max} <li>, got ${n}`);
}

test('Dec 8 feature lines in features.html are honest and pinned', () => {
  const html = read(FEATURES);

  // Guest loyalty QR copy: kept in sync with the in-app "join rewards / collect
  // points" wording (display-languages.js loyaltyScan). See app loyaltyScan copy.
  assertLineCount(html, 'join your rewards', 1, 1);
  assert.match(html, /A QR to join your rewards/);
  assert.match(html, /collect points on that bill/);

  assertLineCount(html, 'Happy hour: set days and hours', 2, 2);
  assert.match(html, /Happy hour: set days and hours and the discount applies by itself/);
  assert.match(html, /It never stacks with a staff discount, promo code or loyalty points, and it is not applied to offline or delivery-app bills/);

  assertLineCount(html, 'Tips are tracking only, and off until the owner', 1, 1);
  assert.match(html, /bill, tax and payments never change/);
  assert.match(html, /Reports show tips by day and by staff/);

  assertLineCount(html, 'Optional table map in TableTurn settings', 1, 1);
  assert.match(html, /off by default/);
  assert.match(html, /Map tab next to List/);
  const tableTurnBlock = html.match(
    /eyebrow">TableTurn · Essentials[\s\S]*?<\/ul>/
  )?.[0];
  assert.ok(tableTurnBlock, 'TableTurn block');
  assert.doesNotMatch(tableTurnBlock, /Starter/);

  assertLineCount(html, 'Manager PIN is off until the owner sets a staff discount limit in House', 1, 1);
  assert.match(html, /manager or owner PIN, saved with the bill/);
  assert.match(html, /Promo, loyalty and happy hour never ask/);
  assert.match(html, /Offline bills are saved flagged for owner review/);

  assertLineCount(html, 'Message supplier', 1, 1);
  assert.match(html, /The owner taps .{0,10}Message supplier.{0,10}|WhatsApp opens or the text copies/);
  assert.match(html, /OrdenZ does not send the reorder for you/);

  const dec08Phrases = [
    'Happy hour: set days and hours',
    'Tips are tracking only, and off until the owner',
    'Optional table map in TableTurn settings',
    'Manager PIN is off until the owner sets a staff discount limit in House',
    'Message supplier',
  ];
  for (const phrase of dec08Phrases) {
    for (const line of linesContaining(html, phrase)) {
      assert.doesNotMatch(line, /\bfree tips\b/i);
      assert.doesNotMatch(line, /auto-?send/i);
      if (phrase.includes('Message supplier')) {
        assert.match(line, /does not send the reorder for you/);
      }
    }
  }
});