// Honest offline and export copy: matches what the app really does (offline bills wait on that tablet; the owner export is requested, then downloaded when ready, and leaves credentials out).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('features and help say offline bills wait on that tablet until they sync', () => {
  const f = read('src/features.html');
  assert.equal((f.match(/Until they sync, they stay on that tablet and it shows how many bills are waiting/g) || []).length, 2, 'IN + MY feature blocks');
  assert.equal((f.match(/If a bill cannot be saved, the tablet tells you/g) || []).length, 2, 'IN + MY failed-bill line');
  assert.doesNotMatch(f, /<li>They sync automatically when you're back online, never twice<\/li>/);
  const h = read('src/help.html');
  assert.equal((h.match(/Until they sync, only that tablet shows them; the tablet shows how many bills are waiting, and tells you if one cannot be saved/g) || []).length, 2, 'IN + MY help steps');
});

test('privacy, home and pricing describe the full export as a request, without overpromising', () => {
  const p = read('src/privacy.html');
  assert.match(p, /ask for a full export from the app and download it when it is ready/);
  assert.match(p, /bills with their items/);
  assert.match(p, /Passwords, keys and private team notes are left out/);
  assert.doesNotMatch(p, /download a full export from the app at any time/);
  const i = read('src/index.html');
  assert.match(i, /Ask for a full export, or delete it, any time\./);
  assert.doesNotMatch(i, /Download (a full export )?or delete it/);
  assert.match(read('src/pricing.html'), /ask for a full export or delete it any time/);
});
