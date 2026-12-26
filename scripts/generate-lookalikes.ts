/**
 * Builds src/core/lookalikes.json from the official Unicode data files.
 *
 * Keeps only characters that (a) are allowed in internationalised domain names and (b) can be
 * mistaken for plain a-z / 0-9, which is the only confusion that lets a fake address pass for a real one.
 *
 *   node scripts/generate-lookalikes.ts            downloads the latest files from unicode.org
 *   node scripts/generate-lookalikes.ts <folder>   reads confusables.txt and idna.txt from a folder
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const SOURCES = {
  'confusables.txt': 'https://www.unicode.org/Public/security/latest/confusables.txt',
  'idna.txt': 'https://www.unicode.org/Public/idna/latest/IdnaMappingTable.txt',
} as const;

const folder = process.argv[2];
async function load(name: keyof typeof SOURCES): Promise<string> {
  if (folder) return readFile(join(folder, name), 'utf8');
  const response = await fetch(SOURCES[name]);
  if (!response.ok) throw new Error(`${SOURCES[name]}: HTTP ${response.status}`);
  return response.text();
}

const [confusables, idna] = await Promise.all([load('confusables.txt'), load('idna.txt')]);

const allowed = new Set<number>();
for (const line of idna.split('\n')) {
  const match = /^([0-9A-F]+)(?:\.\.([0-9A-F]+))?\s*;\s*(valid|deviation)\b(?!\s*;\s*;\s*NV8)/.exec(line);
  if (!match) continue;
  const end = parseInt(match[2] ?? match[1]!, 16);
  for (let code = parseInt(match[1]!, 16); code <= end; code++) allowed.add(code);
}

const table: Record<string, string> = {};
for (const line of confusables.replace(/^\uFEFF/, '').split('\n')) {
  const match = /^([0-9A-F]+)\s*;\s*([0-9A-F ]+?)\s*;/.exec(line);
  if (!match) continue;
  const code = parseInt(match[1]!, 16);
  if (code < 0x80 || !allowed.has(code)) continue;
  const looksLike = match[2]!
    .split(' ')
    .map((hex) => String.fromCodePoint(parseInt(hex, 16)))
    .join('')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
  if (/^[a-z0-9]{1,2}$/.test(looksLike)) table[String.fromCodePoint(code)] = looksLike;
}

// Unicode's list is strict about shape. These are not on it, but are used in real fakes because they
// pass at a glance (small caps shapes, one missing or extra stroke).
const AT_A_GLANCE: Record<string, string> = {
  к: 'k', т: 't', м: 'm', н: 'h', в: 'b', ь: 'b', п: 'n', г: 'r', ԝ: 'w', ш: 'w', ѕ: 's', ј: 'j',
  κ: 'k', τ: 't', η: 'n', ω: 'w', ε: 'e', ι: 'i', υ: 'u', ρ: 'p', χ: 'x', μ: 'u', ß: 'b', ŧ: 't', ħ: 'h',
};
for (const [char, looksLike] of Object.entries(AT_A_GLANCE)) table[char] ??= looksLike;

const version = /^# (?:Version|Date): (.+)$/m.exec(confusables)?.[1] ?? 'unknown';
const sorted = Object.fromEntries(Object.entries(table).sort(([a], [b]) => a.codePointAt(0)! - b.codePointAt(0)!));
await writeFile(new URL('../src/core/lookalikes.json', import.meta.url), JSON.stringify(sorted) + '\n');
console.log(`${Object.keys(sorted).length} lookalike characters (Unicode data: ${version})`);
