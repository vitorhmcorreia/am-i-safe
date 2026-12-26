import table from './lookalikes.json' with { type: 'json' };

const LOOKALIKES = new Map(Object.entries(table as Record<string, string>));

/** Alphabets people may meet in an address. Anything else is reported as "another alphabet". */
export const SCRIPTS = [
  'Latin', 'Cyrillic', 'Greek', 'Armenian', 'Georgian', 'Hebrew', 'Arabic', 'Cherokee', 'Han', 'Hiragana', 'Katakana', 'Hangul', 'Thai', 'Devanagari',
] as const;
export type Script = (typeof SCRIPTS)[number] | 'other';
const SCRIPT_TESTS = SCRIPTS.map((name) => [name, new RegExp(`\\p{Script=${name}}`, 'u')] as const);

export interface Letter {
  char: string;
  script: Script;
  /** The plain letter it can be mistaken for, or null. */
  looksLike: string | null;
  isPlain: boolean;
}

export function describeLetter(char: string): Letter {
  const isPlain = char.codePointAt(0)! < 0x80;
  if (isPlain) return { char, script: 'Latin', looksLike: null, isPlain };
  const script = SCRIPT_TESTS.find(([, test]) => test.test(char))?.[0] ?? 'other';
  return { char, script, looksLike: LOOKALIKES.get(char) ?? withoutMarks(char), isPlain };
}

function withoutMarks(char: string): string | null {
  const base = char.normalize('NFD').replace(/\p{M}/gu, '');
  if (base === char) return null;
  return /^[a-z0-9]$/.test(base) ? base : (LOOKALIKES.get(base) ?? null);
}

/** What a name reads as at a glance, in plain letters. Null when some letter has no plain lookalike. */
export function readsAs(name: string): string | null {
  let result = '';
  for (const char of name.normalize('NFC')) {
    const letter = describeLetter(char);
    if (!letter.isPlain && !letter.looksLike) return null;
    result += letter.looksLike ?? char;
  }
  return result;
}

/**
 * Collapses plain letters that are also easy to confuse (0/o, 1/l/i, rn/m, vv/w), so that
 * `paypa1`, `rnicrosoft` and `g00gle` compare equal to the real names.
 */
export function blur(name: string): string {
  return name
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/cl/g, 'd')
    .replace(/[1|i]/g, 'l')
    .replace(/0/g, 'o')
    .replace(/5/g, 's')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a');
}
