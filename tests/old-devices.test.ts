import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * esbuild rewrites new syntax for old Android web views, but it can't add missing functions. These are newer than
 * Chrome 69, the web view on Android 9, and once broke the app there. Files used only by the website are exempt.
 * It knows only the functions listed here; the run on an Android 9 device is the real proof.
 */
const TOO_NEW = /Object\.(?:hasOwn|fromEntries|groupBy)\(|\.(?:replaceChildren|matchAll|replaceAll|at|findLast|toSorted|toReversed)\(|structuredClone|Promise\.(?:allSettled|any)/;

test('code shared with the Android app avoids functions old phones lack', () => {
  const src = join(import.meta.dirname, '../src');
  for (const file of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.ts') || /^(web|extension)/.test(file)) continue;
    const found = readFileSync(join(src, file), 'utf8').split('\n').findIndex((line) => TOO_NEW.test(line) && !/^\s*(?:\/?\*|\/\/)/.test(line));
    assert.equal(found, -1, `${file}:${found + 1}`);
  }
});
