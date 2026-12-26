import { countHidden, stripHidden } from '../core/hidden.ts';
import { parseLink } from '../core/link.ts';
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
  if (!html || !/<a\s/i.test(html)) return plain();

  const page = new DOMParser().parseFromString(html, 'text/html');
  const found: Found[] = [];
  for (const anchor of Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
    // As browsers do: line breaks and tabs inside an address are dropped, and `//site` takes the scheme of the page.
    const href = anchor.getAttribute('href')!.replace(/[\t\n\r]/g, '').trim();
    const address = stripHidden(href).replace(/^[/\\]{2}/, 'https://');
    const link = /^https?:/i.test(address) ? parseLink(address) : null;
    if (!link) continue;
    const label = (anchor.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
    found.push({ href: link.href, text: label || undefined, hidden: countHidden(href) || undefined, explicit: true });
    anchor.textContent = ' ';
  }
  if (!found.length) return plain();

  // What is left may hold more links, written out as text.
  for (const node of Array.from(page.querySelectorAll('style, script, title'))) node.remove();
  for (const node of Array.from(page.querySelectorAll('br, p, div, li, td, tr, h1, h2, h3, h4'))) node.after(' ');
  const left = page.body.textContent ?? '';
  found.push(...findLinks(left.slice(0, MAX_INPUT)));
  const all = result(found);
  return left.length > MAX_INPUT && all.kind === 'links' ? { ...all, cut: true } : all;
}
