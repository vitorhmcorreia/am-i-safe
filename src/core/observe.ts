import { ANYONE_CAN_PUBLISH, BRANDS, OFFICIAL, SHORTENERS, type Brand } from './brands.ts';
import { blur, describeLetter, readsAs, type Letter, type Script } from './letters.ts';
import { parseLink, safeDecode, toShown, type Link } from './link.ts';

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
  | 'lookalike-letters' | 'foreign-letters' | 'reads-like' | 'brand-in-front' | 'brand-in-name' | 'brand-other-ending'
  | 'one-letter-off' | 'text-mismatch' | 'before-at' | 'ip-address' | 'local-address' | 'inner-link' | 'short-link' | 'hidden-characters'
  | 'download' | 'anyone-can-publish' | 'shared-suffix' | 'odd-port' | 'not-encrypted';

export interface Report {
  observations: Observation[];
  /** Things in the link that identify a person and that a scanner would receive and may publish. */
  personal: ('email' | 'token')[];
  /** Host letter by letter, for display. */
  letters: Letter[];
}

const RISKY_FILES = /\.(exe|msi|scr|bat|cmd|ps1|vbs|js|jar|apk|apks|xapk|dmg|pkg|iso|img|lnk|hta|reg|zip|rar|7z|docm|xlsm)$/i;

export function observe(link: Link, linkText?: string): Report {
  const letters = [...link.shownHost].map(describeLetter);
  const observations: (Observation | null)[] = [
    textMismatch(link, linkText),
    beforeAt(link),
    imitation(link),
    ...foreignLetters(link, letters),
    ipAddress(link),
    hiddenCharacters(link),
    innerLink(link),
    shortLink(link),
    download(link),
    published(link),
    oddPort(link),
    link.protocol === 'http:' ? { id: 'not-encrypted', level: 'note', params: {} } : null,
  ];
  const present = withoutRepetition(observations.filter((item) => item !== null));
  return {
    observations: [...present.filter((item) => item.level === 'look'), ...present.filter((item) => item.level === 'note')],
    personal: personalData(link),
    letters,
  };
}

/** "Looks like amazon.com" and "has lookalike letters" describe one trick: say it once, with the letters. */
function withoutRepetition(items: Observation[]): Observation[] {
  const imitation = items.find((item) => item.id === 'reads-like');
  const letters = items.find((item) => item.id === 'lookalike-letters' || item.id === 'foreign-letters');
  if (!imitation || !letters) return items;
  imitation.letters = letters.letters;
  return items.filter((item) => item !== letters);
}

/** The visible text of a link names one site while the link itself opens another. */
function textMismatch(link: Link, text?: string): Observation | null {
  const trimmed = text?.trim();
  if (!trimmed || /\s/.test(trimmed) || !trimmed.includes('.')) return null;
  const shown = parseLink(trimmed);
  if (!shown?.site || !shown.suffix || shown.host === link.host || shown.site === link.site) return null;
  if (!shown.isSharedSuffix && !isKnownEnding(shown)) return null;
  return { id: 'text-mismatch', level: 'look', params: { shown: shown.shownSite!, real: name(link) } };
}

function isKnownEnding(link: Link): boolean {
  return /^[a-z]{2,}$|\.|^xn--/.test(link.suffix ?? '') && !/^(?:html?|php|pdf|docx?|xlsx?|jpe?g|png|txt|js|exe)$/.test(link.suffix ?? '');
}

function beforeAt(link: Link): Observation | null {
  if (!link.beforeAt) return null;
  return { id: 'before-at', level: 'look', params: { before: link.beforeAt, real: name(link) } };
}

function foreignLetters(link: Link, letters: Letter[]): Observation[] {
  const foreign = letters.filter((letter) => !letter.isPlain);
  if (!foreign.length) return [];
  const labels = link.shownHost.split('.');
  // A name written entirely in its own alphabet is ordinary (правда.рф). It misleads when alphabets are mixed inside one
  // name, or when every single letter of it can pass for a plain one (сосо.com).
  const misleading = labels.slice(0, -1).some((label) => {
    const parts = [...label].filter((char) => /[^\d-]/.test(char)).map(describeLetter);
    if (parts.every((letter) => letter.isPlain)) return false;
    const scripts = new Set(parts.map((letter) => letter.script));
    const japanese = [...scripts].every((script) => ['Latin', 'Han', 'Hiragana', 'Katakana', 'other'].includes(script));
    if (scripts.size > 1) return !japanese || parts.some((letter) => !letter.isPlain && letter.script === 'other' && letter.looksLike);
    if (scripts.has('Latin')) return parts.some((letter) => !letter.isPlain && !isAccented(letter.char));
    return readsAs(label) !== null;
  });
  const unique = [...new Map(foreign.map((letter) => [letter.char, letter])).values()];
  const item: Observation = {
    id: misleading ? 'lookalike-letters' : 'foreign-letters',
    level: misleading ? 'look' : 'note',
    params: { real: link.host },
    letters: misleading ? unique.filter((letter) => letter.looksLike) : unique,
  };
  return [item];
}

/** é, ç, ñ and friends: a plain letter plus a visible mark, everyday in many languages. */
function isAccented(char: string): boolean {
  return char.normalize('NFD').length > 1 || 'ßøłđæœþðı'.includes(char);
}

function imitation(link: Link): Observation | null {
  if (!link.site || !link.shownSite || !link.suffix) return null;
  if (OFFICIAL.has(link.site)) return null;
  const label = link.shownSite.slice(0, -(toShown(link.suffix).length + 1));
  const real = link.shownSite;
  const seen = readsAs(label) ?? label;
  const front = readsAs(toShown(link.subdomain)) ?? link.subdomain;

  let best: { rank: number; item: Observation } | null = null;
  const offer = (rank: number, id: ObservationId, brand: Brand, level: 'look' | 'note' = 'look') => {
    if (!best || rank < best.rank) best = { rank, item: { id, level, params: { brand: brand.main, real: id === 'reads-like' ? link.site! : real } } };
  };

  for (const brand of BRANDS) {
    const key = keyOf(brand.main);
    if (label !== key && (seen === key || blur(seen) === blur(key))) offer(0, 'reads-like', brand);
    if (`.${front}.`.includes(`.${brand.main}.`)) offer(1, 'brand-in-front', brand);
    if (label === key) offer(5, 'brand-other-ending', brand, 'note');
    if (brand.word) continue;

    const words = seen.split('-');
    if (words.length > 1 && words.some((word) => word === key || (key.length > 4 && blur(word) === blur(key)))) offer(2, 'brand-in-name', brand);
    else if (key.length >= 6 && !brand.partOfWord && seen !== key && seen.includes(key)) offer(3, 'brand-in-name', brand);
    if (front.split(/[.-]/).some((word) => word === key || (key.length > 4 && blur(word) === blur(key)))) offer(4, 'brand-in-front', brand);
    if (key.length >= 6 && seen !== key && oneEditApart(seen, key)) offer(3, 'one-letter-off', brand);
  }
  return (best as { item: Observation } | null)?.item ?? null;
}

function keyOf(domain: string): string {
  return domain.slice(0, domain.indexOf('.'));
}

/** One letter added, removed, changed, or two neighbours swapped. */
export function oneEditApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) endA--, endB--;
  const restA = a.slice(start, endA);
  const restB = b.slice(start, endB);
  if (restA.length <= 1 && restB.length <= 1) return true;
  return restA.length === 2 && restB.length === 2 && restA[0] === restB[1] && restA[1] === restB[0];
}

function ipAddress(link: Link): Observation | null {
  if (link.host === 'localhost' || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[::1\]|\[f[cde])/.test(link.host) || (!link.isIp && !link.host.includes('.')) || /\.(local|lan|home\.arpa|internal)$/.test(link.host)) {
    return { id: 'local-address', level: 'note', params: { real: link.host } };
  }
  return link.isIp ? { id: 'ip-address', level: 'look', params: { real: link.host } } : null;
}

function hiddenCharacters(link: Link): Observation | null {
  if (!link.hiddenCharacters) return null;
  return { id: 'hidden-characters', level: 'look', params: { count: String(link.hiddenCharacters) } };
}

/** Finds another web address carried inside the link, which is how most redirects and mail filters work. */
function innerLink(link: Link): Observation | null {
  const url = new URL(link.href);
  const values = [...url.searchParams.values(), ...new URLSearchParams(url.hash.replace(/^#\??/, '')).values()];
  const embedded = /(?:\/|__)(https?:\/\/?[^/].*?)(?:__;|$)/i.exec(safeDecode(url.pathname))?.[1]?.replace(/^(https?:\/)(?!\/)/i, '$1/');
  if (embedded) values.push(embedded);
  for (const value of values) {
    const text = /^https?%3a/i.test(value) ? safeDecode(value) : value;
    if (!/^(?:https?:)?\/\/[^/]/i.test(text)) continue;
    const inner = parseLink(text.startsWith('//') ? `https:${text}` : text);
    if (!inner || inner.host === link.host || (inner.site && inner.site === link.site)) continue;
    return { id: 'inner-link', level: 'look', params: { inner: name(inner), real: name(link) }, inner: inner.href };
  }
  return null;
}

function shortLink(link: Link): Observation | null {
  if (!SHORTENERS.has(link.host) && !(link.site && SHORTENERS.has(link.site)) && !(link.suffix && SHORTENERS.has(link.suffix))) return null;
  return { id: 'short-link', level: 'look', params: { real: name(link) } };
}

function download(link: Link): Observation | null {
  const file = safeDecode(new URL(link.href).pathname.split('/').pop() ?? '');
  return RISKY_FILES.test(file) ? { id: 'download', level: 'look', params: { file: file.length > 60 ? `…${file.slice(-58)}` : file } } : null;
}

function published(link: Link): Observation | null {
  const path = new URL(link.href).pathname;
  if (ANYONE_CAN_PUBLISH.some((place) => place.host === link.host && (!place.path || place.path.test(path)))) {
    return { id: 'anyone-can-publish', level: 'look', params: { real: link.shownHost } };
  }
  if (link.isSharedSuffix && link.suffix && !SHORTENERS.has(link.suffix)) {
    return { id: 'shared-suffix', level: 'note', params: { suffix: link.suffix, real: name(link) } };
  }
  return null;
}

function oddPort(link: Link): Observation | null {
  return link.port ? { id: 'odd-port', level: 'note', params: { port: link.port } } : null;
}

function personalData(link: Link): Report['personal'] {
  const url = new URL(link.href);
  const rest = safeDecode(url.pathname + url.search + url.hash);
  const found: Report['personal'] = [];
  if (/[^\s/=&?#]+@[^\s/=&?#]+\.[a-z]{2,}/i.test(rest)) found.push('email');
  const named = /[?&#](?:token|key|auth|code|sig|signature|session|sid|otp|password|pwd|secret|access_token|ticket|invite)=[^&]{6,}/i.test(url.search + url.hash);
  const long = rest.split(/[/?&=#]/).some((part) => part.length >= 24 && /\d/.test(part) && /[a-z]/i.test(part) && !/[\s,]|-.*-.*-.*-.*-.*-/.test(part));
  if (named || long) found.push('token');
  return found;
}

function name(link: Link): string {
  return link.shownSite ?? link.shownHost;
}

export type { Letter, Script };
