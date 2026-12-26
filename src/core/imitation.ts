import { BAIT, BRANDS, OFFICIAL, type Brand } from './brands.ts';
import { describeLetter, readsAs } from './letters.ts';
import { toShown, type Link } from './link.ts';

export type ImitationId = 'reads-like' | 'brand-in-front' | 'brand-in-name' | 'one-letter-off' | 'brand-other-ending';
export interface Imitation {
  id: ImitationId;
  /** The well-known address it resembles or mentions. */
  brand: string;
  /** The name is so short (bpi, bcp) that others may well use it too. */
  isShort?: true;
}

/** Well-known sites that happen to resemble another well-known name (minted.com and Vinted). Found by running the rules over a ranking of popular domains. */
const NEIGHBOURS = new Set(
  `appie.nl minted.com paypay.ne.jp revolt.tv correios.com.br klara.com lithub.com zoominfo.com seg-social.es seg-social.gob.es wal-mart.com
  unice.fr unice.com nintendolife.com ebay-kleinanzeigen.de`.split(/\s+/),
);

/** Everyday words one letter away from a well-known name. */
const EVERYDAY = new Set(['cloud', 'finance', 'finances', 'minted', 'revolt', 'pcloud', 'qcloud', 'ucloud', 'hicloud', 'portugal', 'bportugal']);

/** Endings that belong to one company, so everything under them is theirs. */
const OWN_ENDINGS = new Set('google youtube gmail android chrome microsoft azure office skype xbox bing apple amazon netflix'.split(' '));

interface Name {
  key: string;
  brand: Brand;
  /** Matches the name with look-alike digits and letter pairs in place of the right ones. */
  disguised: RegExp;
}

/** Only swaps that hold in lower case, the way addresses are shown. */
const SWAPS: Record<string, string> = { o: '[o0]', l: '[l1i]', i: '[i1l]', e: '[e3]', a: '[a4]', s: '[s5]', t: '[t7]', m: '(?:m|rn)', w: '(?:w|vv)', d: '(?:d|cl)' };

const NAMES: Name[] = BRANDS.flatMap((brand) =>
  [keyOf(brand.main), ...(brand.alias ?? [])].map((key) => ({ key, brand, disguised: new RegExp(`^${[...key].map((char) => SWAPS[char] ?? char).join('')}$`) })),
);

/** Every official address with its own dots, to find it used in front of another site. */
const FULL_NAMES = [...OFFICIAL].filter((name) => name.length > 5).sort((a, b) => b.length - a.length);

export function findImitation(link: Link): Imitation | null {
  if (!link.site || !link.shownSite || !link.suffix || OFFICIAL.has(link.site) || OFFICIAL.has(link.host)) return null;
  if (OWN_ENDINGS.has(link.suffix) || NEIGHBOURS.has(link.site)) return null;

  const label = link.shownSite.slice(0, -(toShown(link.suffix).length + 1));
  const subdomain = toShown(link.subdomain);
  const seen = readsAs(label) ?? label;
  const foreign = [...label].some((char) => !describeLetter(char).isPlain && !isAccented(char));

  // Only the state hands out .gov names, so one with its proper accents (finanças.gov.pt) can't be a stranger's.
  if (!foreign && seen !== label && /(?:^|\.)gov(?:\.|$)/.test(link.suffix) && NAMES.some(({ key }) => key === seen)) return null;

  // 1. The very same name to the eye, with other characters behind it.
  for (const { key, brand, disguised } of NAMES) {
    if (label === key) continue;
    // An umlaut on a short name is another word (über); on a long one it is a disguise (amazön).
    // Our own spellings without accents (financas) are not a disguise either.
    const altered = foreign || (seen !== label && key.length >= 5 && key === keyOf(brand.main));
    if (altered ? seen === key || disguised.test(seen) : key.length > 3 && seen === label && disguised.test(label)) return { id: 'reads-like', brand: brand.main };
  }

  // 2. A complete well-known address in front of the real one: amazon.com.evil.ru, booking.com-confirm.top
  const names = link.shownHost.slice(0, -(toShown(link.suffix).length + 1));
  const host = `.${readsAs(names) ?? names}`;
  const front = FULL_NAMES.find((name) => host.includes(`.${name}.`) || host.includes(`.${name}-`) || host.includes(`-${name}.`));
  if (front) return { id: 'brand-in-front', brand: front };

  // 3. The name among other words.
  const inName = NAMES.find((name) => mentions(seen, name));
  if (inName) return { id: 'brand-in-name', brand: inName.brand.main };
  const inFront = NAMES.find((name) => subdomain.split('.').some((part) => (name.brand.word ? false : part === name.key) || (part !== name.key && mentions(part, name))));
  // Companies do run pages for their products on other sites, so this stays silent on open hosting and one-word services.
  if (inFront && !link.isOpenHosting) return { id: 'brand-in-front', brand: inFront.brand.main };

  // 4. Exactly the name, or another name of the same owner, under a different ending.
  const same = NAMES.find((name) => (name.key === label || name.key === seen) && !(name.brand.word && name.key.length < 5));
  if (same && same.key === keyOf(same.brand.main)) return { id: 'brand-other-ending', brand: same.brand.main };
  if (same) return { id: 'brand-in-name', brand: same.brand.main, ...(same.key.length < 5 && { isShort: true }) };

  // 5. A typing mistake away.
  const near = NAMES.find((name) => isNear(seen, name) || (seen.includes('-') && seen.split('-').some((part, _, all) => isNear(part, name) && all.some((other) => other !== part && BAIT.has(other)))));
  return near ? { id: 'one-letter-off', brand: near.brand.main } : null;
}

function mentions(text: string, { key, brand, disguised }: Name): boolean {
  if (text === key) return false;
  const words = text.split('-');
  const has = (word: string) => word === key || (key.length > 3 && disguised.test(word));
  if (words.length > 1) {
    const others = words.filter((word) => !has(word));
    if (others.length < words.length && (!brand.word || others.some((word) => BAIT.has(word)))) return true;
    if (key.includes('-') && `-${text}-`.includes(`-${key}-`)) return true;
  }
  // The name run together with bait words: secureamazonlogin, mbwaypagamento
  if (words.some((word) => isGlued(word, key))) return true;
  return key.length >= 7 && !brand.word && words.some((word) => word.replace(brand.except ?? '', '').includes(key));
}

function isGlued(word: string, key: string): boolean {
  if (key.length < 3) return false;
  const at = word.indexOf(key);
  if (at < 0 || word === key) return false;
  const before = word.slice(0, at);
  const after = word.slice(at + key.length);
  // Two-letter bait is too easily part of a longer word when nothing separates it.
  const fits = (part: string) => part === '' || (BAIT.has(part) && (part.length > 3 || key.length > 4));
  return fits(before) && fits(after);
}

function isNear(text: string, { key, brand }: Name): boolean {
  if (text === key || EVERYDAY.has(text) || (brand.word && key.length < 5)) return false;
  if (key.length >= 6 && !brand.word) return oneEditApart(text, key);
  // In short names almost everything is one letter from something; only slips that keep the same letters count.
  return key.length === 5 && (isSwapped(text, key) || isMissingDouble(text, key));
}

function keyOf(domain: string): string {
  return domain.slice(0, domain.indexOf('.'));
}

/** é, ç, ñ and friends: a plain letter plus a visible mark, everyday in many languages. */
export function isAccented(char: string): boolean {
  return char.normalize('NFD').length > 1 || 'ßøłđæœþðı'.includes(char);
}

/** One letter added, removed, changed, or two neighbours swapped. */
export function oneEditApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) endA--, endB--;
  return (endA - start <= 1 && endB - start <= 1) || isSwapped(a, b);
}

function isSwapped(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const first = [...a].findIndex((char, index) => char !== b[index]);
  return first >= 0 && a[first] === b[first + 1] && a[first + 1] === b[first] && a.slice(first + 2) === b.slice(first + 2);
}

function isMissingDouble(text: string, key: string): boolean {
  return text.length === key.length - 1 && key.replace(/(.)\1/, '$1') === text;
}
