import { OFFICIAL } from './brands.ts';
import { countHidden, trimRun, withoutHidden } from './hidden.ts';
import { hasTwoPartEnding, parseLink, PRIVATE_ENDING, type Link } from './link.ts';

/** Why something written like an address may not be one. It is listed all the same, with this said beside it. */
export type Doubt = 'sentences' | 'account';

/** An address found in running text. */
export interface Address {
  link: Link;
  /** As it stands in the text, without what surrounds it. */
  written: string;
  /** Starts with http(s)://. */
  explicit: boolean;
  /** What a chat app shows in its place: `[text](address)`. */
  text?: string;
  /** Invisible characters inside it. */
  hidden: number;
  doubt?: Doubt;
  /** The few characters that follow it. */
  after: string;
}

export interface Scan {
  addresses: Address[];
  /** Pieces that start like a link but can't be read as one. The person is told, because one of them may be the link that matters. */
  unread: string[];
}

/*
 * An address is
 *
 *     https://   name@   site.com   :8080   /the/rest?of=it
 *
 * where only the site is required. Two rules find it:
 *
 * - After https:// the browser's own parser decides, because it is what will open the link. Everything up to the first slash is the site.
 *   Only when this reader can't take that as a site is it read as below.
 * - Without https:// the site starts at the first character that a name can start with, even in the middle of a word, and ends at the
 *   first one that no name can have: 👉evil.top— is evil.top. When the name has no known ending, what follows the last full stop, hyphen
 *   or small letter may be the next word: evil.top-click.
 *
 * The rest, when there is any, runs to the next space or quotation mark, as it does in chat apps. A second address behind a comma, a
 * bracket or a symbol in that rest is listed too, because a person would read it as one.
 *
 * Everything moves forward through the text, so the time taken grows with its length and not with its square.
 */
const WORD = /[^\s<>"«»“”]+/g;
/** Letters in circles and squares, which browsers read as plain ones: ⓔvil.top. */
const RINGED = '\\u24B6-\\u24E9\\u{1F130}-\\u{1F149}';
/** Numbers in circles and the frame around 1️⃣ stand in front of a link as bullets; they aren't part of it. */
const BULLETS = '\\u2460-\\u249B\\u24EA-\\u24FF\\u2776-\\u2793\\u20E3';
const LETTER = `[\\p{L}\\p{N}${RINGED}]`;
const NAME_LETTER = `(?!https?:[/\\\\]|[${BULLETS}])[\\p{L}\\p{M}\\p{N}_${RINGED}-]`;
const DOTS = '.。．｡';
const START = new RegExp(`https?:|(?![${BULLETS}])${LETTER}`, 'giu');
const SCHEME = /https?:[/\\]*/iy;
/** One full stop may close a name when the address goes on: evil.top./login */
const NAME = new RegExp(`(?:${NAME_LETTER}|[${DOTS}](?=[\\p{L}\\p{N}_${RINGED}-]|:\\d*[/\\\\?#]|[/\\\\]))+`, 'iuy');
const PORT = /:\d*(?=[/\\?#])|:\d{1,5}(?!\d)/y;
const DOT = new RegExp(`[${DOTS}]`);
/**
 * `www.bank.com①.top`: a character that browsers may turn into letters, and the name goes on. Dashes and dots end a name.
 * The two halves must never accept the same character: the time would double with each one.
 */
const GOES_ON = new RegExp(`^(?:[${BULLETS}]|(?![\\0-\\x7F\\p{Pd}…${BULLETS}])[^\\p{L}\\p{N}])+\\.[\\p{L}\\p{N}]`, 'u');
const LOGIN = /^[\p{L}\p{M}\p{N}._~%!$&'*+=:-]+@$/u;
/** Where another address may begin inside the rest of one. */
const BREAK = /(?:[,;|()[\]{}!'*$`^]|(?![\0-\x7F])[\p{P}\p{S}])+|[^](?=https?:[/\\]{2})/giu;

const MAX_NAME = 1000;

export function findAddresses(message: string): Scan {
  const { text, original } = withoutHidden(message);
  const addresses: (Address & { start: number })[] = [];
  const unread = new Set<string>();
  const { length } = text.trim();

  WORD.lastIndex = 0;
  for (let match = WORD.exec(text); match; match = WORD.exec(text)) {
    const word = new Word(match[0], match[0].length === length);
    const offset = match.index;
    let position = 0;
    let problem: string | undefined;
    while (position < word.text.length) {
      START.lastIndex = position;
      const start = START.exec(word.text)?.index;
      if (start === undefined) break;
      const read = readAt(word, start);
      position = read.end;
      problem ??= read.unread; // once per word: its later parts are the same broken link
      for (const { link, written, explicit, at } of read.found) {
        const from = offset + at;
        const label = at === start ? labelBefore(text, from) : null;
        // The text of [www.bank.com](https://evil.com) is what the person sees, not a second link.
        if (label) while (addresses.length && addresses[addresses.length - 1]!.start >= label.start) addresses.pop();
        const after = text.slice(from + written.length, from + written.length + 8);
        const doubt = explicit || label || written.length !== link.shownHost.length ? undefined : doubtAbout(word.text, at, written, after);
        addresses.push({ link, written, explicit, text: label?.text || undefined, hidden: countHidden(original(from, from + written.length)), doubt, after, start: from });
      }
    }
    if (problem) unread.add(problem);
  }
  return { addresses, unread: [...unread] };
}

/** A piece of text without spaces, with what is looked up again and again while reading it. */
class Word {
  readonly text: string;
  readonly #opening: Record<string, number>;
  /** Nothing else was pasted, so an arrow or emoji at its end belongs to it. */
  readonly isAlone: boolean;
  #end = -1;
  #at = -1;

  constructor(text: string, isAlone: boolean) {
    this.text = text;
    this.isAlone = isAlone;
    this.#opening = { ')': text.indexOf('('), ']': text.indexOf('[') };
  }

  /** The bracket was opened before this point, so closing it ends the address. */
  isOpen(closing: string, before: number): boolean {
    const opening = this.#opening[closing]!;
    return opening >= 0 && opening < before;
  }

  /** The first slash, question mark or # from here on. */
  siteEnd(from: number): number {
    if (from > this.#end) {
      const rest = this.text.slice(from);
      const length = rest.search(/[/\\?#]/);
      this.#end = length < 0 ? this.text.length : from + length;
      this.#at = from + this.text.slice(from, this.#end).lastIndexOf('@');
    }
    return this.#end;
  }

  /** The last @ before that. What stands before it is a name, not the site. */
  loginEnd(from: number): number {
    this.siteEnd(from);
    return this.#at >= from ? this.#at + 1 : from;
  }
}

interface Read {
  /** Where to go on looking. */
  end: number;
  found: { link: Link; written: string; explicit: boolean; at: number }[];
  unread?: string;
}

function readAt(word: Word, start: number): Read {
  const { text } = word;
  const scheme = stick(SCHEME, text, start);
  const from = start + scheme.length;
  if (/[/\\]$/.test(scheme)) return readInFull(word, start, from);

  let site = from;
  const login = word.loginEnd(from);
  if (login > from && login - from <= 300 && LOGIN.test(text.slice(from, login))) site = login;
  let name = stick(NAME, text, site);
  if (!name && site > from) name = stick(NAME, text, (site = from));
  const next = Math.max(site + name.length, start + 1);

  if (GOES_ON.test(text.slice(site + name.length, site + name.length + 20))) {
    const slash = word.siteEnd(from);
    const whole = slash - from <= MAX_NAME ? text.slice(from, slash < text.length ? slash : from + trimEnd(text.slice(from), false, false).length) : '';
    if (whole && parseLink(whole)?.hasKnownEnding) return complete(word, start, from + whole.length, false);
  }

  name = trimRun(name, /[-_]/, false);
  // Most words have no dot, and need no more work.
  if (!DOT.test(name) || name.length > MAX_NAME) return { end: next, found: [], unread: isAfterEmoji(text, start, name) ? short(text) : undefined };
  if (!isSite(name)) name = withoutNextWord(name) ?? name;
  const end = site + name.length;
  if (!isSite(name)) {
    const port = stick(PORT, text, end);
    const goesOn = /^[/\\?#][^]/.test(text.slice(end + port.length, end + port.length + 2));
    const looksMeant = !/^[\d.]+$/.test(name) && (/^www\./i.test(name) || (goesOn && /\.\p{L}{2,}\.?$/u.test(name)));
    // `www.ev*il.top`: what follows is part of the same name, not a site of its own.
    const isBroken = /^www\./i.test(name) && /^[!$%&'*+=~^`]+[\p{L}\p{N}]/u.test(text.slice(end, end + 20));
    return { end: isBroken ? endOfRest(word, end, start) : next, found: [], unread: looksMeant ? short(text.slice(start)) : undefined };
  }
  if (site > from && isMail(text.slice(from, site - 1), text.slice(end, end + 200))) return { end: next, found: [] };
  const found = complete(word, start, end, false);
  const first = found.end === end && beforeSentence(name);
  if (first) found.found.unshift(...complete(word, start, site + first.length, false).found);
  return { ...found, end: Math.max(found.end, start + 1) };
}

/** After https://, where the browser decides what the site is. */
function readInFull(word: Word, start: number, from: number): Read {
  const { text } = word;
  const slash = word.siteEnd(from);
  const hasRest = slash < text.length;
  const whole = hasRest ? text.slice(from, slash) : trimEnd(text.slice(from), isItalic(text, start), word.isAlone);
  const link = whole ? parseLink(`https://${whole}`) : null;
  const name = stick(NAME, text, from);
  // An ending that doesn't exist is accepted only for a plain name, such as a machine at work.
  const known = link && (link.hasKnownEnding || link.isIp);
  if (!hasRest && link && whole === name) {
    // `https://evil.top.Caso contrario`: the last part is probably a word, but it is what was written, so both are listed.
    const first = known ? beforeSentence(name) : withoutNextWord(name);
    if (first) {
      return { end: from + name.length, found: [...complete(word, start, from + first.length, true).found, ...complete(word, start, from + name.length, true).found] };
    }
  }
  if (link && (known || /^(?:.*@)?\w[\w.-]*(?::\d*)?$/.test(whole)) && !/https?:$/i.test(whole)) return complete(word, start, from + whole.length, true);

  // `https://bank.com,evil.com`: two addresses were glued together.
  const site = trimRun(name, /[-_]/, false);
  if (site && isSite(site)) {
    const read = complete(word, start, from + site.length, true);
    // A browser would open `https://bank.com❤x.ws` as one name, which is neither of the two.
    return isOneNameToBrowsers(whole) ? { ...read, unread: short(text.slice(start)) } : read;
  }
  if (!/[\p{L}\p{N}]/u.test(text.slice(from, from + 60))) return { end: Math.max(from, start + 1), found: [] };
  // `https://ev*il.top`: il.top would be another site, so the rest isn't searched.
  return { end: Math.max(from, /^https?:/i.test(text.slice(from, from + 6)) ? from : endOfRest(word, from, start)), found: [], unread: short(text.slice(start)) };
}

/** Adds the port and the rest to an address whose site ends here. */
function complete(word: Word, start: number, end: number, explicit: boolean): Read {
  const { text } = word;
  const restStart = end + stick(PORT, text, end).length;
  const hasRest = restStart < text.length && /[/\\?#]/.test(text[restStart]!);
  const restEnd = hasRest ? endOfRest(word, restStart, start) : restStart;
  let rest = hasRest ? trimEnd(text.slice(restStart, restEnd), isItalic(text, start), word.isAlone) : '';
  // "Do you know evil.com?"
  if (!explicit && /^[?#]$/.test(rest)) rest = '';
  const written = text.slice(start, restStart) + rest;
  const link = parseLink(written);
  if (!link) return { end: restEnd, found: [], unread: short(text.slice(start)) };
  return { end: restEnd, found: [{ link, written, explicit, at: start }, ...insideRest(rest, restStart)] };
}

/** The name belongs to a site that can exist. Browsers read 2.99 as the IP address 2.0.0.99; only all four numbers written out count. */
function isSite(name: string): boolean {
  const link = parseLink(name);
  return link !== null && (link.isIp ? name === link.host : link.hasKnownEnding);
}

/** Emoji and symbols are allowed in names, written `xn--`, although this reader doesn't show them. */
function isOneNameToBrowsers(whole: string): boolean {
  try {
    const labels = new URL(`https://${whole}`).hostname.split('.');
    return labels.some((label) => label.startsWith('xn--')) && isSite(`a.${labels[labels.length - 1]}`);
  } catch {
    return false;
  }
}

/**
 * `evil.top.Se nao pagar` is evil.top and a new sentence, or evil.top.se. Gives the first. In WWW.BANK.CO.UK and Www.Google.Com the
 * capitals mean nothing; in evil.com.Do not they do, although com.do exists.
 */
function beforeSentence(name: string): string | null {
  const [, first, last] = /^(.+)\.(\p{Lu}\p{L}*)$/u.exec(name) ?? [];
  if (!first || !last || !DOT.test(first) || !isSite(first)) return null;
  // The capital stands out: evil.top.Se, EVIL.TOP.Se.
  if (/\.\p{Ll}[^.]*$/u.test(first) || (/\.\p{Lu}{2,}$/u.test(first) && /^\p{Lu}\p{Ll}+$/u.test(last))) return first;
  return hasTwoPartEnding(name) || /^www\.[^.]+$/i.test(first) ? null : first;
}

/** `evil.top.Caso contrario`, `evil.top-click` and `evil.topClick`, where the last part is a word of the sentence, or the last few. */
function withoutNextWord(name: string): string | null {
  // jira.bank.local is a machine at work, not bank's website.
  if (PRIVATE_ENDING.test(name)) return null;
  for (let words = 0; words < 4 && DOT.test(name); words++) {
    const last = Math.max(...[...DOTS].map((dot) => name.lastIndexOf(dot)));
    const own = /^(?:[^-_]+(?=[-_])|[\p{Ll}\p{N}]+(?=\p{Lu}))/u.exec(name.slice(last + 1))?.[0];
    for (const shorter of [own && name.slice(0, last + 1) + own, name.slice(0, last)]) if (shorter && DOT.test(shorter) && isSite(shorter)) return shorter;
    name = name.slice(0, last);
  }
  return null;
}

/** Names made of emoji exist (i❤.ws), but this reader doesn't take them apart. */
function isAfterEmoji(text: string, start: number, name: string): boolean {
  return text[start - 1] === '.' && /\p{Extended_Pictographic}$/u.test(text.slice(Math.max(0, start - 3), start - 1)) && name === name.toLowerCase() && isSite(`a.${name}`);
}

/** `https://bank.com/x,evil.com` */
function insideRest(rest: string, offset: number): Read['found'] {
  const found: Read['found'] = [];
  const starts: number[] = [];
  const query = rest.search(/[?#]/);
  BREAK.lastIndex = 0;
  for (let match = BREAK.exec(rest); match; match = BREAK.exec(rest)) {
    const at = match.index + match[0].length;
    const from = Math.max(0, at - 120);
    if (!isDestination(rest.slice(from, at), query < 0 ? Infinity : query - from)) starts.push(at);
  }
  starts.forEach((start, index) => {
    const piece = rest.slice(start, starts[index + 1]);
    const skipped = /^[-_.~/\\]*/.exec(piece)![0].length;
    if (!/^[\p{L}\p{N}]/u.test(piece.slice(skipped, skipped + 2))) return;
    const [first] = readAt(new Word(trimEnd(piece, false, false), false), skipped).found;
    if (first) found.push({ ...first, at: offset + start + first.at });
  });
  return found;
}

/** `?to=https://…`, `/https://…` and `__https://…` are where a redirect leads. The report names those (innerLinks in observe.ts). */
function isDestination(before: string, query: number): boolean {
  if (before.length <= query) return /(?:\/|__)$/.test(before);
  const name = /[?&#][^?&#=/]*=(?:%(?:20|09|0a|0d)|\+)*$/i.exec(before);
  // Only the first question mark starts the names: in ?a=1?b= the second is part of a value.
  return name !== null && (before[name.index] !== '?' || name.index === query);
}

/** The rest of an address ends with the word, at a bracket that was opened before it, or where the next https:// begins after a comma. */
function endOfRest(word: Word, from: number, start: number): number {
  const { text } = word;
  const open: Record<string, number> = { ')': 0, ']': 0 };
  for (let index = from; index < text.length; index++) {
    const char = text[index]!;
    if (char === '(') open[')']!++;
    else if (char === '[') open[']']!++;
    else if (char === ')' || char === ']') {
      if (open[char]! > 0) open[char]!--;
      else if (word.isOpen(char, start)) return index;
    } else if ((char === ',' || char === ';' || char === '|') && stick(SCHEME, text, index + 1).length > 6) return index;
  }
  return text.length;
}

/** `ana@site.com` is an email address. `www.bank.com@evil.com` is a decoy, and so is anything with a page after it. */
function isMail(name: string, after: string): boolean {
  if (/^:\d|^[/\\#]|^\?[^]/.test(after) && !/^mailto:/i.test(name)) return false;
  return !name.split(':').some((part) => /^www\./i.test(part) || OFFICIAL.has(parseLink(part)?.site ?? ''));
}

/** `retida.Se nao pagar`: a small letter, a full stop, a capital, and the sentence goes on. Or `@shop.pt`, a name in an app. */
function doubtAbout(word: string, at: number, written: string, after: string): Doubt | undefined {
  const before = word.slice(Math.max(0, at - 1), at);
  if (before === '@') return 'account';
  const twoSentences = /^\p{Ll}[\p{L}.]*\.\p{Lu}\p{Ll}+$|^\p{L}+\.\p{Lu}\p{Ll}$/u.test(written) && /^[,:;]?\s+\p{L}/u.test(after);
  return twoSentences && /^[('‘[*_~]?$/.test(before) ? 'sentences' : undefined;
}

/** The text in `[text](address)`, as some chat apps write a link. */
function labelBefore(text: string, start: number): { text: string; start: number } | null {
  while (start > 0 && /[/\\]/.test(text[start - 1]!)) start--;
  if (text.slice(Math.max(0, start - 2), start) !== '](') return null;
  const label = /\[([^\][]{0,300})$/.exec(text.slice(Math.max(0, start - 303), start - 2));
  return label ? { text: label[1]!.trim(), start: start - 2 - label[0].length } : null;
}

const CLOSING = '>"\'»”’,;.!?)]…*|';
/** Dashes, arrows, bullets and emoji. A price in euros or a trade mark sign is more likely part of the address. */
const POINTERS = /^(?![\0-\x7F©®™])(?:[\p{P}\p{Extended_Pictographic}\p{Emoji_Modifier}\u2190-\u21FF\u25A0-\u25FF\u27F0-\u27FF\u2900-\u297F]|\p{Regional_Indicator})$/u;

/** Removes the quotes, brackets, full stops, arrows and chat formatting (*bold*, _italic_) that follow a link in running text. */
export function trimEnd(text: string, isItalic: boolean, isAlone: boolean): string {
  let end = text.length;
  // Nobody closes a sentence with a hundred brackets; without a limit, a text made of them would freeze the page.
  while (end > 0 && text.length - end < 100) {
    const last = /[\uDC00-\uDFFF]/.test(text[end - 1]!) ? text.slice(end - 2, end) : text[end - 1]!;
    const isSymbol = !isAlone && !CLOSING.includes(last) && POINTERS.test(last);
    if (!CLOSING.includes(last) && !isSymbol && !(isItalic && (last === '_' || last === '~'))) break;
    // A page whose whole name is a symbol: /👍
    if (isSymbol && /[/=]/.test(text[end - last.length - 1] ?? '')) break;
    // Keep a closing bracket that belongs to the address, as in /wiki/Link_(film)
    const opening = last === ')' ? '(' : last === ']' ? '[' : null;
    if (opening) {
      const from = text.lastIndexOf(opening, end - 2);
      if (from >= 0 && !text.slice(from, end - 1).includes(last)) break;
    }
    end -= last.length;
  }
  return text.slice(0, end);
}

/** Written inside _ or ~, as chat apps mark italics. */
function isItalic(text: string, start: number): boolean {
  return /[_~][*_~]*$/.test(text.slice(Math.max(0, start - 5), start));
}

function stick(pattern: RegExp, text: string, at: number): string {
  pattern.lastIndex = at;
  return pattern.exec(text)?.[0] ?? '';
}

export function short(text: string): string {
  return text.length > 60 ? `${text.slice(0, 58)}…` : text;
}
