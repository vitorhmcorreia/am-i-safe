import { countHidden, stripHidden } from '../core/hidden.ts';
import { parseLink } from '../core/link.ts';
import { short } from '../core/find.ts';
import { findLinks, MAX_INPUT, readInput, result, type Found, type ReadResult } from '../core/read.ts';

/** Something to check, as it arrives from a paste, another app or the extension's menu. */
export interface Incoming {
  text: string;
  /** The same piece with its formatting, which holds the real destination of each link. */
  html?: string;
  /** What the link looked like where it was found. */
  seen?: string;
  /** The formatted version exists but was too long to hand over. */
  cut?: boolean;
}

const MAX_HTML = 2_000_000;
/** After so many, the rest is counted without a closer look. */
const MAX_UNREAD = 300;

/** A formatted text that holds a link, or a picture with links in it. */
export const HAS_LINK = /<a(?:rea)?\s/i;

/** Spaces and control characters, which browsers ignore at both ends of an address. */
const AROUND = /^[\0-\x20\s]+|[\0-\x20\s]+$/g;

const ORDINARY = /^(?:mailto|tel|sms|smsto|callto|cid|file|about|x-apple-data-detectors|data:image\/.*|javascript:\s*(?:void\(?\s*0\s*\)?|history\.back\(\)|(?:window\.)?print\(\))?\s*;?$)(?::|$)|^[#?./\\]|^$/i;

/** Behind a link that isn't a web address there may be an app, a script or a page. Email, telephone and empty links are ordinary. */
function isWorthMentioning(address: string): boolean {
  if (ORDINARY.test(address)) return false;
  return /^[a-z][a-z0-9+.-]*:/i.test(address) || findLinks(address.slice(0, 200)).links.length > 0;
}

/**
 * Reads a message copied with its formatting. There, a link's visible text and its real destination are separate, and
 * the plain text alone would show only what the sender wants to be seen.
 *
 * DOMParser builds a dead document: no script runs and nothing is loaded.
 */
export function read(incoming: Incoming): ReadResult {
  const { html } = incoming;
  const isCut = incoming.cut || (html !== undefined && html.length > MAX_HTML);
  const result = readParts({ ...incoming, html: html?.slice(0, MAX_HTML) });
  if (!isCut) return result;
  // "There is no link here" would be untrue of a message that was only read in part.
  return result.kind === 'links' ? { ...result, cut: true } : { kind: 'too-long' };
}

function readParts({ text, html, seen }: Incoming): ReadResult {
  const plain = () => {
    const found = readInput(text);
    if (seen && found.kind === 'links' && found.links.length === 1) found.links[0]!.text = seen;
    return found;
  };
  if (!html || !HAS_LINK.test(html)) return plain();

  const page = new DOMParser().parseFromString(html, 'text/html');
  const found: Found[] = [];
  const unread = new Set<string>();
  // A page can hold the same few addresses thousands of times.
  const ordinary = new Set<string>();
  for (const anchor of Array.from(page.querySelectorAll('a, area'))) {
    // As browsers do: line breaks and tabs inside an address are dropped, so are invisible characters around it, and `//site` takes the scheme of the page.
    const href = (anchor.getAttribute('href') ?? anchor.getAttribute('xlink:href') ?? '').replace(/[\t\n\r]/g, '').replace(AROUND, '');
    const address = stripHidden(href).replace(/^[/\\]{2}/, 'https://');
    const link = /^https?:/i.test(address) ? parseLink(address) : null;
    if (link) {
      const label = (anchor.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
      found.push({ href: link.href, text: label || undefined, hidden: countHidden(href) || undefined, explicit: true });
    } else if (ordinary.has(address)) continue;
    else if (unread.size > MAX_UNREAD || unread.has(short(address)) || isWorthMentioning(address)) unread.add(short(address));
    else {
      ordinary.add(address);
      continue;
    }
    // The text is only what the sender wants to be seen.
    anchor.textContent = ' ';
  }
  if (!found.length && !unread.size) return plain();

  // What is left may hold more links, written out as text.
  for (const node of Array.from(page.querySelectorAll('style, script, title'))) node.remove();
  for (const node of Array.from(page.querySelectorAll('br, p, div, li, td, tr, h1, h2, h3, h4'))) node.after(' ');
  const left = page.body.textContent ?? '';
  const written = findLinks(left.slice(0, MAX_INPUT));
  const all = result([...found, ...written.links], [...unread, ...written.unread]);
  return left.length > MAX_INPUT && all.kind === 'links' ? { ...all, cut: true } : all;
}
