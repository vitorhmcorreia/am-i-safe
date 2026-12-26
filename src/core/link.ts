import { parse as parseDomain } from 'tldts';
import punycode from 'punycode/punycode.js';

export interface Link {
  /** The link exactly as a browser would open it. */
  href: string;
  protocol: 'http:' | 'https:';
  /** Host as computers see it: always plain ASCII, `xn--` where needed. */
  host: string;
  /** Host as people see it, with international letters decoded. */
  shownHost: string;
  /** The part that decides who owns the site, e.g. `evil.co.uk`. Null for IP addresses and bare names. */
  site: string | null;
  shownSite: string | null;
  /** Public ending of the address, e.g. `co.uk` or `github.io`. */
  suffix: string | null;
  /** Everything in front of the site, without the final dot. */
  subdomain: string;
  isIp: boolean;
  /** Anyone can register a name under this suffix for free (github.io, web.app, ...). */
  isSharedSuffix: boolean;
  /** The name part before an `@`, when there is one. */
  beforeAt: string | null;
  port: string;
  /** Characters nobody can see that were present in what was pasted. */
  hiddenCharacters: number;
}

export type ReadResult =
  | { kind: 'link'; link: Link; others: string[] }
  | { kind: 'empty' }
  | { kind: 'not-a-link' }
  | { kind: 'email'; address: string }
  | { kind: 'other-scheme'; scheme: string };

/** Zero-width, bidirectional-override and other characters that render as nothing. */
const HIDDEN = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g;
export const MAX_INPUT = 20_000;
const MAX_OTHERS = 5;

export function toShown(host: string): string {
  try {
    return punycode.toUnicode(host);
  } catch {
    return host;
  }
}

/** Reads whatever the person pasted: a link, a bare address, or a whole message with links in it. */
export function readInput(raw: string): ReadResult {
  const limited = raw.slice(0, MAX_INPUT);
  const hiddenCharacters = limited.match(HIDDEN)?.length ?? 0;
  const text = refang(limited.replace(HIDDEN, '')).trim();
  if (!text) return { kind: 'empty' };

  if (!/\s/.test(text)) {
    const bare = unwrap(text);
    const scheme = schemeOf(bare);
    if (scheme && scheme !== 'http' && scheme !== 'https') return { kind: 'other-scheme', scheme };
    if (!scheme && isEmail(bare)) return { kind: 'email', address: bare };
    const link = parseLink(bare, hiddenCharacters);
    if (link && (scheme || looksLikeHost(link))) return { kind: 'link', link, others: [] };
  }

  const found = findLinks(text);
  const first = found[0] && parseLink(found[0], hiddenCharacters);
  if (first) return { kind: 'link', link: first, others: found.slice(1, 1 + MAX_OTHERS) };
  const email = text.split(/\s+/).map(unwrap).find((word) => word.length < 320 && isEmail(word));
  if (email) return { kind: 'email', address: email };
  return { kind: 'not-a-link' };
}

/**
 * Parses with the platform's own URL parser on purpose. Tricks such as `https://amazon.com\@evil.com` rely on two
 * parsers disagreeing, so the only right answer is the one the browser itself would give.
 */
export function parseLink(input: string, hiddenCharacters = 0): Link | null {
  const candidate = schemeOf(input) ? input : `https://${input.replace(/^\/+/, '')}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) return null;

  const host = url.hostname.replace(/\.$/, '');
  const info = parseDomain(host, { allowPrivateDomains: true, validateHostname: false });
  const isIp = info.isIp ?? false;
  const site = isIp ? null : info.domain;
  return {
    href: url.href,
    protocol: url.protocol,
    host,
    shownHost: toShown(host),
    site,
    shownSite: site && toShown(site),
    suffix: info.publicSuffix,
    subdomain: info.subdomain ?? '',
    isIp,
    isSharedSuffix: info.isPrivate ?? false,
    beforeAt: url.username || url.password ? safeDecode(url.username || url.password) : null,
    port: url.port,
    hiddenCharacters,
  };
}

/** The same site with everything after the address removed. */
export function siteOnly(link: Link): string {
  return `${link.protocol}//${link.host}${link.port ? `:${link.port}` : ''}/`;
}

export function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Security people write dangerous links as `hxxps://evil[.]com` so nobody clicks by accident. */
function refang(text: string): string {
  return text
    .replace(/\bh(?:xx|\*\*)p(s?)(?=:|\[:\])/gi, 'http$1')
    .replace(/\[:\]|\[:\/\/\]/g, (match) => (match === '[:]' ? ':' : '://'))
    .replace(/\s?(?:\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\))\s?/gi, '.');
}

/** A scheme, unless it is really `host:port` such as `localhost:3000`. */
function schemeOf(text: string): string | null {
  const match = /^([a-z][a-z0-9+-]*):(?!\d+(?:[/?#]|$))/i.exec(text);
  return match ? match[1]!.toLowerCase() : null;
}

/** Removes the quotes, brackets and full stops that surround a link in running text. */
function unwrap(text: string): string {
  const start = /^[<("'«“‘[]*/.exec(text)![0].length;
  let end = text.length;
  while (end > start) {
    const last = text[end - 1]!;
    if (!`>"'»”’,;.!?)]`.includes(last)) break;
    // Keep a closing bracket that belongs to the address, as in /wiki/Link_(film)
    const opening = last === ')' ? '(' : last === ']' ? '[' : null;
    if (opening && text.lastIndexOf(opening, end - 2) >= start && !text.slice(text.lastIndexOf(opening, end - 2), end - 1).includes(last)) break;
    end--;
  }
  return text.slice(start, end);
}

function isEmail(text: string): boolean {
  return /^[^\s@/:?#]+@[^\s@/:?#]+\.[^\s@/:?#]+$/.test(text);
}

function looksLikeHost(link: Link): boolean {
  if (link.isIp || link.host === 'localhost') return true;
  const info = parseDomain(link.host, { allowPrivateDomains: true, validateHostname: false });
  return Boolean(info.domain && (info.isIcann || info.isPrivate));
}

const BARE_ADDRESS = /^(?:\p{L}+:)?((?:[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]{0,61}[\p{L}\p{M}\p{N}])?\.){1,10}[\p{L}\p{N}-]{2,63}(?::\d+)?(?:[/?#].*)?)$/u;

/** Works word by word, so the time taken grows with the length of the text and not with its square. */
function findLinks(text: string): string[] {
  const found: string[] = [];
  for (const word of text.split(/[\s<>"«»“”]+/)) {
    const start = word.search(/https?:\/\//i);
    const bare = start < 0 && word.length <= 2048 ? BARE_ADDRESS.exec(unwrap(word))?.[1] : undefined;
    const candidate = start < 0 ? bare : unwrap(word.slice(start));
    const link = candidate && parseLink(candidate);
    if (!link || !(start >= 0 || looksLikeHost(link)) || found.includes(link.href)) continue;
    found.push(link.href);
    if (found.length > MAX_OTHERS) break;
  }
  return found;
}
