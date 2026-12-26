import { countHidden, stripHidden } from './hidden.ts';
import { parseLink, type Link } from './link.ts';

/** A link found in what was pasted, with what the person saw in its place when that is known. */
export interface Found {
  href: string;
  /** Visible text of the link, when the message was copied with its formatting. */
  text?: string;
  /** Invisible characters inside the link. */
  hidden?: number;
  /** Written with http(s):// or as a real link; not just a word with a dot in it. */
  explicit: boolean;
  /** Looks like the end of one sentence and the start of the next with no space between them ("retida.Se"). Shown, but marked. */
  doubtful?: boolean;
}

export type ReadResult =
  | { kind: 'links'; links: Found[]; leftOut: number; /** Part of the text was too long to read. */ cut?: boolean }
  | { kind: 'too-long' }
  | { kind: 'empty' }
  | { kind: 'not-a-link' }
  | { kind: 'email'; address: string }
  | { kind: 'other-scheme'; scheme: string };

export const MAX_INPUT = 200_000;
export const MAX_LINKS = 25;

/** Addresses that open something other than a website. Unknown words before a colon ("CTT:") are just words. */
const OTHER_SCHEMES = /^(javascript|data|vbscript|file|blob|intent|mailto|tel|sms|smsto|ftp|about|chrome|geo|market|facetime|bitcoin|magnet|ms-[a-z-]+|[a-z][a-z0-9+-]*(?=:\/\/)):/i;

/** Reads whatever the person pasted: a link, a bare address, or a whole message with links in it. */
export function readInput(raw: string): ReadResult {
  if (raw.length <= MAX_INPUT) return readWhole(raw);
  const result = readWhole(raw.slice(0, MAX_INPUT));
  return result.kind === 'links' ? { ...result, cut: true } : { kind: 'too-long' };
}

function readWhole(limited: string): ReadResult {
  const text = refang(limited).trim();
  const visible = stripHidden(text).trim();
  if (!visible) return { kind: 'empty' };

  const oneWord = !/\s/.test(visible);
  if (oneWord) {
    const word = unwrap(visible);
    const scheme = OTHER_SCHEMES.exec(word)?.[1]?.toLowerCase();
    if (scheme && scheme !== 'http' && scheme !== 'https') return { kind: 'other-scheme', scheme };
    if (isEmail(word)) return { kind: 'email', address: word };
    // Typed on purpose, so forgive more than in running text: `localhost:3000`, `AMAZON.COM`, `//site.com`.
    if (!/[,;|]\s*https?:\/\//i.test(word)) {
      const start = word.search(/https?:/i);
      const link = parseLink(start > 0 && !/[/?=]/.test(word.slice(0, start)) ? word.slice(start) : word);
      if (link && (/^https?:/i.test(word) || start > 0 || link.hasKnownEnding || isWrittenIp(word, link) || /^localhost\b/i.test(word))) {
        return result([{ href: link.href, hidden: countHidden(text), explicit: true }]);
      }
    }
  }

  const found = findLinks(text);
  if (found.length) return result(found);
  const email = visible.split(/\s+/).map((word) => unwrap(word)).find(isEmail);
  return email ? { kind: 'email', address: email } : { kind: 'not-a-link' };
}

/** Joins links that name the same address; the entry that shows a different text is the one worth keeping. */
export function result(found: Found[]): ReadResult {
  const unique = new Map<string, Found>();
  for (const item of found) {
    const known = unique.get(item.href);
    // The text that names a site is the one that can be compared with the destination.
    const better = !known || (!known.text && item.text) || (!known.text?.includes('.') && item.text?.includes('.')) ? item : known;
    // Written out as a real link once is enough to be one.
    unique.set(item.href, { ...better, explicit: item.explicit || Boolean(known?.explicit), doubtful: (item.doubtful && (!known || known.doubtful)) || undefined });
  }
  const all = [...unique.values()];
  if (!all.length) return { kind: 'not-a-link' };
  const ordered = [...all.filter((item) => item.explicit), ...all.filter((item) => !item.explicit && !item.doubtful), ...all.filter((item) => item.doubtful)];
  return { kind: 'links', links: ordered.slice(0, MAX_LINKS), leftOut: Math.max(0, ordered.length - MAX_LINKS) };
}

/** Works word by word, so the time taken grows with the length of the text and not with its square. */
export function findLinks(message: string): Found[] {
  const found: Found[] = [];
  const add = (candidate: string, explicit: boolean, text?: string, doubtful?: true) => {
    const link = parseLink(stripHidden(candidate));
    if (link) found.push({ href: link.href, hidden: countHidden(candidate) || undefined, explicit, text, doubtful });
    return link;
  };

  // [what you see](https://where.it/goes), as used by some chat apps
  const rest = message.replace(/\[([^\][]{0,300})\]\((https?:\/\/[^\s)]{1,2000})\)/gi, (_, text: string, href: string) => {
    add(href, true, text);
    return ' ';
  });

  for (const word of rest.split(/[\s<>"«»“”]+|[,;|](?=https?:\/\/)/i)) {
    const start = word.search(/https?:\/\//i);
    if (start >= 0) {
      add(unwrap(word.slice(start), word[start - 1]), true);
      continue;
    }
    if (word.length > 2048 || !word.includes('.')) continue;
    for (const part of word.split(/[,;!|]+/)) {
      const bare = BARE_ADDRESS.exec(unwrap(stripHidden(part)))?.[1];
      const link = bare ? parseLink(bare) : null;
      if (bare && link && isPlausible(bare, link)) add(bare, false, undefined, MISSING_SPACE.test(bare) || undefined);
    }
  }
  return found;
}

const BARE_ADDRESS = /^(?:\p{L}+:)?((?:[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}_-]{0,61}[\p{L}\p{M}\p{N}])?\.){1,10}[\p{L}\p{N}-]{2,63}(?::\d+)?(?:[/?#].*)?)$/u;

/** A capital after the full stop, a two-letter ending and nothing else that an address would have. */
const MISSING_SPACE = /^\p{L}+\.\p{Lu}\p{Ll}$/u;

/** Tells addresses from prices (2.99) and dates (26.12.2026). */
function isPlausible(written: string, link: Link): boolean {
  return link.isIp ? isWrittenIp(written, link) : link.hasKnownEnding;
}

/** Browsers read `2.99` as the IP address 2.0.0.99. Only all four numbers written out count as one here. */
function isWrittenIp(written: string, link: Link): boolean {
  return link.isIp && (written === link.host || written.startsWith(`${link.host}/`) || written.startsWith(`${link.host}:`));
}

/** Security people write dangerous links as `hxxps://evil[.]com` so nobody clicks by accident. */
function refang(text: string): string {
  return text
    .replace(/\bh(?:xx|\*\*)p(s?)(?=:|\[:\])/gi, 'http$1')
    .replace(/\[:\/\/\]/g, '://')
    .replace(/\[:\]/g, ':')
    .replace(/\s?(?:\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\))\s?/gi, '.');
}

const CLOSING = '>"\'»”’,;.!?)]…*|';

/** Removes the quotes, brackets, full stops and chat formatting (*bold*, _italic_) that surround a link in running text. */
function unwrap(text: string, before = ''): string {
  const start = /^[<("'«“‘[*_~|]*/.exec(text)![0].length;
  const italic = /[_~]/.test(before + text.slice(0, start));
  let end = text.length;
  // Nobody closes a sentence with a hundred brackets; without a limit, a text made of them would freeze the page.
  while (end > start && text.length - end < 100) {
    const last = text[end - 1]!;
    if (!CLOSING.includes(last) && !(italic && (last === '_' || last === '~'))) break;
    // Keep a closing bracket that belongs to the address, as in /wiki/Link_(film)
    const opening = last === ')' ? '(' : last === ']' ? '[' : null;
    if (opening) {
      const from = text.lastIndexOf(opening, end - 2);
      if (from >= start && !text.slice(from, end - 1).includes(last)) break;
    }
    end--;
  }
  return text.slice(start, end);
}

function isEmail(text: string): boolean {
  // Also keeps a hostile text from freezing the page: this pattern is slow on a very long word.
  return text.length < 320 && /^[^\s@/:?#]+@[^\s@/:?#]+\.[^\s@/:?#]+$/.test(text);
}
