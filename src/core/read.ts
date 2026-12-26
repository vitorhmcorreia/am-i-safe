import { findAddresses, trimEnd, type Doubt, type Scan } from './find.ts';
import { countHidden, stripHidden } from './hidden.ts';
import { parseLink } from './link.ts';

/** A link found in what was pasted, with what the person saw in its place when that is known. */
export interface Found {
  href: string;
  /** Visible text of the link, when the message was copied with its formatting. */
  text?: string;
  /** Invisible characters inside the link. */
  hidden?: number;
  /** Written with http(s):// or as a real link; not just a word with a dot in it. */
  explicit: boolean;
  /** It may not be a link at all ("retida.Se" is probably a missing space). Shown, but marked. */
  doubt?: Doubt;
}

export type ReadResult =
  | {
      kind: 'links';
      links: Found[];
      leftOut: number;
      /** Part of the text was too long to read. */
      cut?: boolean;
      /** Pieces that look like a link and couldn't be read. */
      unread?: string[];
      /** How many more of those there are. */
      unreadMore?: number;
    }
  | { kind: 'unreadable'; text: string }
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

  const word = /\s/.test(visible) ? null : unwrap(visible);
  const scheme = word && OTHER_SCHEMES.exec(word)?.[1]?.toLowerCase();
  if (scheme && scheme !== 'http' && scheme !== 'https') return { kind: 'other-scheme', scheme };

  const { links, unread } = findLinks(text);
  if (links.length) return result(links, unread);
  // Typed on purpose, by someone who runs a site on their own computer.
  const local = word && /^localhost\b/i.test(word) ? parseLink(word) : null;
  if (local) return result([{ href: local.href, hidden: countHidden(text), explicit: true }]);
  if (unread.length) return result([], unread);
  const email = visible.split(/\s+/).map((part) => unwrap(part)).find(isEmail);
  return email ? { kind: 'email', address: email } : { kind: 'not-a-link' };
}

/** Every link written out in a text, and the pieces that look like one but couldn't be read. */
export function findLinks(text: string): { links: Found[]; unread: Scan['unread'] } {
  const { addresses, unread } = findAddresses(refang(text));
  return { links: addresses.map(({ link, explicit, text, hidden, doubt }) => ({ href: link.href, explicit, text, hidden: hidden || undefined, doubt })), unread };
}

/** Joins links that name the same address; the entry that shows a different text is the one worth keeping. */
export function result(found: Found[], unread: string[] = []): ReadResult {
  const unique = new Map<string, Found>();
  for (const item of found) {
    const known = unique.get(item.href);
    // The text that names a site is the one that can be compared with the destination.
    const better = !known || (!known.text && item.text) || (!known.text?.includes('.') && item.text?.includes('.')) ? item : known;
    // Written out as a real link once is enough to be one.
    unique.set(item.href, { ...better, explicit: item.explicit || Boolean(known?.explicit), doubt: known && !known.doubt ? undefined : item.doubt });
  }
  const all = [...unique.values()];
  if (!all.length) return unread.length ? { kind: 'unreadable', text: unread[0]! } : { kind: 'not-a-link' };
  const ordered = [...all.filter((item) => item.explicit), ...all.filter((item) => !item.explicit && !item.doubt), ...all.filter((item) => item.doubt)];
  return { kind: 'links', links: ordered.slice(0, MAX_LINKS), leftOut: Math.max(0, ordered.length - MAX_LINKS), unread: unread.length ? unread.slice(0, 3) : undefined, unreadMore: Math.max(0, unread.length - 3) || undefined };
}

/** Security people write dangerous links as `hxxps://evil[.]com` so nobody clicks by accident. */
function refang(text: string): string {
  return text
    .replace(/\bh(?:xx|\*\*)p(s?)(?=:|\[:\])/gi, 'http$1')
    .replace(/\[:\/\/\]/g, '://')
    .replace(/\[:\]/g, ':')
    .replace(/\s?(?:\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\))\s?/gi, '.');
}

/** Without the quotes, brackets and formatting around it. */
function unwrap(text: string): string {
  return trimEnd(text.replace(/^[<("'«“‘[*_~|]+/, ''), false, false);
}

function isEmail(text: string): boolean {
  // Also keeps a hostile text from freezing the page: this pattern is slow on a very long word.
  return text.length < 320 && /^[^\s@/:?#]+@[^\s@/:?#]+\.[^\s@/:?#]+$/.test(text);
}
