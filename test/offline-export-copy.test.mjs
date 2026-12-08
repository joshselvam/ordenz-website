// Honest offline and export copy: matches what the app really does (offline bills wait on that tablet; the owner export is a full JSON without secrets).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('features and help say offline bills wait on that tablet until they sync', () => {
  const f = read('src/features.html');
  assert.equal((f.match(/Until they sync, they stay on that tablet and it shows how many bills are waiting/g) || []).length, 2, 'IN + MY feature blocks');
  assert.doesNotMatch(f, /<li>They sync automatically when you're back online, never twice<\/li>/);
  const h = read('src/help.html');
  assert.equal((h.match(/Until they sync, only that tablet shows them; the tablet shows how many bills are waiting/g) || []).length, 2, 'IN + MY help steps');
});

test('privacy and home describe the full export without overpromising', () => {
  const p = read('src/privacy.html');
  assert.match(p, /download a full export from the app at any time/);
  assert.match(p, /bills with their items/);
  assert.match(p, /Passwords, keys and private team notes are left out/);
  const i = read('src/index.html');
  assert.match(i, /Download a full export or delete it, any time\./);
  assert.doesNotMatch(i, /Download or delete it all, any time/);
});
