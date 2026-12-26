import { describeLetter, readsAs, type Letter } from './letters.ts';
import { countDisguised, printable } from './hidden.ts';
import { ANYONE_CAN_PUBLISH, isRedirector, SHORTENERS } from './hosting.ts';
import { findImitation, isAccented, type ImitationId } from './imitation.ts';
import { OFFICIAL } from './brands.ts';
import { findAddresses } from './find.ts';
import { parseLink, safeDecode, toShown, type Link } from './link.ts';
import { findPersonal, type Personal } from './personal.ts';

/**
 * An observation is a fact about how the link is written. It never says a site is safe or unsafe.
 *
 * `look`  something that is commonly used to mislead; worth a second look
 * `note`  background that helps in reading the address
 */
export interface Observation {
  id: ObservationId;
  level: 'look' | 'note';
  params: Record<string, string>;
  /** A second link found inside this one, which can be checked on its own. */
  inner?: string;
  letters?: Letter[];
}

export type ObservationId =
  | ImitationId | 'lookalike-letters' | 'foreign-letters' | 'gov-in-name' | 'text-mismatch' | 'before-at' | 'login-in-link' | 'ip-address' | 'local-address'
  | 'inner-link' | 'short-link' | 'hidden-characters' | 'disguised-text' | 'download' | 'anyone-can-publish' | 'open-hosting' | 'odd-port' | 'not-encrypted';

export interface Report {
  observations: Observation[];
  /** Things in the link that identify a person and that a scanner would receive and may publish. */
  personal: Personal[];
  /**
   * The site's name alone says little about this link, because what matters is behind it: a form on Google's site,
   * a redirect, a short link. Sending only the site to a scanner would get an answer about the wrong thing.
   */
  siteAloneMisleads: boolean;
  /** Can be reached only from inside a private network, so online scanners can't help. */
  isPrivate: boolean;
  /** Host letter by letter, for display. */
  letters: Letter[];
}

/** What is known about the link besides its address. */
export interface Context {
  /** The text the person saw in place of the link. */
  text?: string;
  /** Invisible characters that were inside it. */
  hidden?: number;
}

const RISKY_FILES = /\.(?:exe|msi|scr|bat|cmd|ps1|vbs|js|jar|apk|apks|xapk|dmg|pkg|iso|img|lnk|hta|reg|zip|rar|7z|docm|xlsm)$/i;

export function observe(link: Link, context: Context = {}): Report {
  const letters = [...link.shownHost].map(describeLetter);
  const isPrivate = isPrivateAddress(link);
  const items: (Observation | null)[] = [
    textMismatch(link, context.text),
    beforeAt(link),
    imitation(link),
    foreignLetters(link, letters),
    govInName(link),
    isPrivate ? { id: 'local-address', level: 'note', params: { real: link.host } } : link.isIp ? { id: 'ip-address', level: 'look', params: { real: link.host } } : null,
    disguisedText(link),
    context.hidden ? { id: 'hidden-characters', level: 'look', params: { count: String(context.hidden) } } : null,
    ...innerLinks(link),
    shortLink(link),
    download(link),
    published(link),
    link.port ? { id: 'odd-port', level: 'note', params: { port: link.port } } : null,
    link.protocol === 'http:' ? { id: 'not-encrypted', level: 'note', params: {} } : null,
  ];
  const present = withoutRepetition(items.filter((item) => item !== null));
  const observations = [...present.filter((item) => item.level === 'look'), ...present.filter((item) => item.level === 'note')];
  const has = (...ids: ObservationId[]) => observations.some((item) => ids.includes(item.id));
  // A redirect on an unknown site leaves that site worth checking; one on google.com or bing.com would only get Google's good name.
  const siteAloneMisleads = has('short-link', 'anyone-can-publish') || (has('inner-link') && link.site !== null && (OFFICIAL.has(link.site) || isRedirector(link.site)));
  return { observations, personal: findPersonal(link, has('anyone-can-publish')), siteAloneMisleads, isPrivate, letters };
}

/** "Looks like amazon.com" and "has lookalike letters" describe one trick: say it once, with the letters. */
function withoutRepetition(items: Observation[]): Observation[] {
  const alike = items.find((item) => item.id === 'reads-like');
  const letters = items.find((item) => item.id === 'lookalike-letters' || item.id === 'foreign-letters');
  if (!alike || !letters) return items;
  alike.letters = letters.letters;
  return items.filter((item) => item !== letters);
}

/** The visible text of a link names one site while the link itself opens another. */
function textMismatch(link: Link, text?: string): Observation | null {
  for (const { link: shown, written: seen, doubt, after } of findAddresses((text ?? '').slice(0, 300)).addresses) {
    if (doubt || seen.includes('@')) continue;
    // `document.open()` is code, and `www.example.co…` is this very address, shortened.
    if (/^[(=]/.test(after) && !/^(?:https?:|www\.)/i.test(seen)) continue;
    if (/^(?:…|\.\.)/.test(after) && shown.site && link.site?.startsWith(shown.site)) continue;
    // README.md, setup.py and ASP.NET end like addresses, but nobody reads them as one.
    const saysAddress = /^https?:|^www\.|\//i.test(seen);
    if (!saysAddress && (/\.(?:md|py|sh|rs|pl|ps|so|zip|mov|cc|ml|app|page)$/i.test(seen) || /^(?:asp|ado|vb|ml)\.net$/i.test(seen))) continue;
    if (!shown.shownSite || !shown.hasKnownEnding || shown.host === link.host || shown.site === link.site) continue;
    return { id: 'text-mismatch', level: 'look', params: { shown: shown.shownSite, real: name(link) } };
  }
  return null;
}

function beforeAt(link: Link): Observation | null {
  if (!link.beforeAt) return null;
  const pretends = link.beforeAt.includes('.');
  return { id: pretends ? 'before-at' : 'login-in-link', level: pretends ? 'look' : 'note', params: { before: printable(link.beforeAt), real: name(link) } };
}

function imitation(link: Link): Observation | null {
  const found = findImitation(link);
  if (!found) return null;
  const real = found.id === 'reads-like' ? link.site! : name(link);
  return { id: found.id, level: found.id === 'brand-other-ending' || found.isShort ? 'note' : 'look', params: { brand: found.brand, real } };
}

function foreignLetters(link: Link, letters: Letter[]): Observation | null {
  const foreign = [...new Map(letters.filter((letter) => !letter.isPlain).map((letter) => [letter.char, letter])).values()];
  if (!foreign.length) return null;
  const ending = [...toShown(link.suffix ?? '')].map(describeLetter).find((letter) => !letter.isPlain)?.script;
  const names = link.shownHost.slice(0, link.suffix ? -(toShown(link.suffix).length + 1) : undefined);
  const misleading = names.split(/[.-]/).some((word) => misleads(word, ending));
  return {
    id: misleading ? 'lookalike-letters' : 'foreign-letters',
    level: misleading ? 'look' : 'note',
    params: { real: link.host },
    letters: misleading ? foreign.filter((letter) => letter.looksLike) : foreign,
  };
}

/**
 * A word written in its own alphabet is ordinary. It misleads when alphabets are mixed inside one word, or when every
 * letter of it can pass for a plain one (сосо.com) and the ending isn't in that alphabet too (кот.рф is just "cat").
 */
function misleads(word: string, endingScript: string | undefined): boolean {
  const parts = [...word].filter((char) => /[^\d_]/.test(char)).map(describeLetter);
  if (parts.every((letter) => letter.isPlain)) return false;
  const scripts = new Set(parts.map((letter) => letter.script));
  if (scripts.size > 1) {
    const japanese = [...scripts].every((script) => ['Latin', 'Han', 'Hiragana', 'Katakana', 'other'].includes(script));
    return !japanese || parts.some((letter) => letter.script === 'other' && letter.looksLike);
  }
  if (scripts.has('Latin')) return parts.some((letter) => !letter.isPlain && !isAccented(letter.char));
  return !scripts.has(endingScript as never) && readsAs(word) !== null;
}

/** Names such as `financas-gov.pt`, which borrow the word that only public bodies can have as an ending. */
function govInName(link: Link): Observation | null {
  if (!link.site || !link.suffix || /(?:^|\.)gov?(?:\.|$)/.test(link.suffix)) return null;
  const words = link.site.slice(0, -(link.suffix.length + 1)).split('-');
  return words.length > 1 && words.some((word) => word === 'gov' || word === 'govpt') ? { id: 'gov-in-name', level: 'look', params: { real: name(link) } } : null;
}

/** Only the numeric address itself counts. `10.evil.com` is an ordinary public name chosen to look like one. */
function isPrivateAddress(link: Link): boolean {
  const { host } = link;
  if (host.startsWith('[')) {
    const mapped = /^\[::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})\]$/.exec(host);
    if (mapped) {
      const [high, low] = [parseInt(mapped[1]!, 16), parseInt(mapped[2]!, 16)];
      return isPrivateIp4([high >> 8, high & 255, low >> 8, low & 255]);
    }
    return /^\[(?:::1?\]|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/.test(host);
  }
  if (link.isIp) return isPrivateIp4(host.split('.').map(Number));
  return !link.hasKnownEnding && (!host.includes('.') || /\.(?:localhost|local|lan|home|internal|intranet|corp|arpa)$/.test(host));
}

function isPrivateIp4([a, b]: number[]): boolean {
  return a === 0 || a === 10 || a === 127 || (a === 100 && b! >= 64 && b! < 128) || (a === 169 && b === 254) || (a === 172 && b! >= 16 && b! < 32) || (a === 192 && b === 168);
}

function disguisedText(link: Link): Observation | null {
  const count = countDisguised(safeDecode(link.href));
  return count ? { id: 'disguised-text', level: 'look', params: { count: String(count), sign: '\u25A1' } } : null;
}

/** Finds another web address carried inside the link, which is how most redirects and mail filters work. */
function innerLinks(link: Link): Observation[] {
  const url = new URL(link.href);
  const values = [...url.searchParams.values(), ...new URLSearchParams(url.hash.replace(/^#\??/, '')).values()];
  const embedded = /(?:\/|__)(https?:\/\/?[^/].*?)(?:__;|$)/i.exec(safeDecode(url.pathname))?.[1]?.replace(/^(https?:\/)(?!\/)/i, '$1/');
  if (embedded) values.push(embedded);
  const found = new Map<string, Observation>();
  for (const value of values) {
    const text = (/^\s*https?%3a/i.test(value) ? safeDecode(value) : value).trim();
    // Browsers also accept `https:site`, `https:\\site` and `\\site`.
    if (!/^(?:https?:[/\\]*|[/\\]{2})[^/\\]/i.test(text)) continue;
    const inner = parseLink(/^[/\\]/.test(text) ? `https:${text}` : text);
    if (!inner || inner.host === link.host) continue;
    // Moving between pages of one site is ordinary, unless anyone can publish on the other one (sites.google.com).
    if (inner.site && inner.site === link.site && !canAnyonePublish(inner)) continue;
    if (!found.has(inner.host)) found.set(inner.host, { id: 'inner-link', level: 'look', params: { inner: name(inner), real: name(link) }, inner: inner.href });
  }
  return [...found.values()];
}

function shortLink(link: Link): Observation | null {
  const known = [link.host, link.site, link.suffix].some((part) => part && SHORTENERS.has(part));
  return known && new URL(link.href).pathname !== '/' ? { id: 'short-link', level: 'look', params: { real: name(link) } } : null;
}

function download(link: Link): Observation | null {
  const file = printable(safeDecode(new URL(link.href).pathname.split('/').pop() ?? ''));
  return RISKY_FILES.test(file) ? { id: 'download', level: 'look', params: { file: file.length > 60 ? `…${file.slice(-58)}` : file } } : null;
}

function canAnyonePublish(link: Link): boolean {
  const path = new URL(link.href).pathname;
  return ANYONE_CAN_PUBLISH.some((place) => place.host === link.host && (!place.path || place.path.test(path)));
}

function published(link: Link): Observation | null {
  if (canAnyonePublish(link)) {
    return { id: 'anyone-can-publish', level: 'look', params: { real: link.shownHost } };
  }
  return link.isOpenHosting ? { id: 'open-hosting', level: 'note', params: { suffix: link.suffix!, real: name(link) } } : null;
}

function name(link: Link): string {
  return link.shownSite ?? link.shownHost;
}

export type { Letter };
