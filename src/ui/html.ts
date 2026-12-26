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
}

const MAX_HTML = 500_000;

/**
 * Reads a message copied with its formatting. There, a link's visible text and its real destination are separate, and
 * the plain text alone would show only what the sender wants to be seen.
 *
 * DOMParser builds a dead document: no script runs and nothing is loaded.
 */
export function read({ text, html, seen }: Incoming): ReadResult {
  const plain = () => {
    const found = readInput(text);
    if (seen && found.kind === 'links' && found.links.length === 1) found.links[0]!.text = seen;
    return found;
  };
  if (!html || html.length > MAX_HTML || !/<a\s/i.test(html)) return plain();

  const page = new DOMParser().parseFromString(html, 'text/html');
  const found: Found[] = [];
  for (const anchor of Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
    const href = anchor.getAttribute('href')!.trim();
    const link = /^https?:/i.test(stripHidden(href)) ? parseLink(stripHidden(href)) : null;
    if (!link) continue;
    const label = (anchor.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
    found.push({ href: link.href, text: label || undefined, hidden: countHidden(href) || undefined, explicit: true });
    anchor.textContent = ' ';
  }
  if (!found.length) return plain();

  // What is left may hold more links, written out as text.
  for (const node of Array.from(page.querySelectorAll('style, script, title'))) node.remove();
  for (const node of Array.from(page.querySelectorAll('br, p, div, li, td, tr, h1, h2, h3, h4'))) node.after(' ');
  found.push(...findLinks((page.body.textContent ?? '').slice(0, MAX_INPUT)));
  return result(found);
}
