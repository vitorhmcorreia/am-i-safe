import { siteOnly, type Link } from './link.ts';

export interface Scanner {
  id: string;
  name: string;
  /** `link`: receives the whole link. `site`: receives only the site name. */
  receives: 'link' | 'site';
  address: (target: { href: string; host: string }) => string;
}

const enc = encodeURIComponent;

/**
 * Every address format here was opened in a real browser with an ordinary and a lookalike link; three also with one they had never seen.
 * See docs/SCANNERS.md for results, and for the services that were tried and left out.
 * The first entry is the main button; the first four are always visible.
 */
export const SCANNERS: Scanner[] = [
  {
    id: 'virustotal', name: 'VirusTotal', receives: 'link',
    // Encoded twice because VirusTotal's own router decodes once before it searches. A link it has
    // never seen is submitted for analysis by this address; a hash address would only say "not found".
    address: ({ href }) => `https://www.virustotal.com/gui/search/${enc(enc(href))}`,
  },
  {
    id: 'google', name: 'Google Safe Browsing', receives: 'link',
    address: ({ href }) => `https://transparencyreport.google.com/safe-browsing/search?url=${enc(href)}`,
  },
  {
    id: 'norton', name: 'Norton Safe Web', receives: 'link',
    address: ({ href }) => `https://safeweb.norton.com/report?url=${enc(href)}`,
  },
  {
    id: 'urlscan', name: 'urlscan.io', receives: 'site',
    address: ({ host }) => `https://urlscan.io/domain/${enc(host)}`,
  },
  {
    id: 'sucuri', name: 'Sucuri SiteCheck', receives: 'site',
    address: ({ host }) => `https://sitecheck.sucuri.net/results/${enc(host)}`,
  },
  {
    id: 'scamadviser', name: 'ScamAdviser', receives: 'site',
    address: ({ host }) => `https://www.scamadviser.com/check-website/${enc(host)}`,
  },
  {
    id: 'urlvoid', name: 'URLVoid', receives: 'site',
    address: ({ host }) => `https://www.urlvoid.com/scan/${enc(host)}/`,
  },
];

/**
 * `https://name:password@` in the middle of a link, also when encoded once or more, or written `//name:password@`.
 * It stops wherever a browser would end that address's name (also at a backslash) and at a space. Past that point an @ is
 * something else, and removing the text before it would send the scanner a different address.
 */
const INNER_LOGIN = new RegExp(
  String.raw`(https?(?::|~3A)(?:[/]|~2F){1,2}|(?:=|~3D)(?:[/]|~2F){2})(?:(?:(?!~(?:2F|3F|23|26|5C|20|09|0A|0D|40))[^/?#&@\\\s+])*(?:@|~40))+`.split('~').join('%(?:25){0,3}'),
  'gi',
);

export function scannerAddress(scanner: Scanner, link: Link, onlySite = false): string {
  return scanner.address({ href: onlySite ? siteOnly(link) : withoutLogin(link), host: link.host });
}

/** A name and password written into a link, or into one inside it, are never passed on. */
function withoutLogin(link: Link): string {
  const url = new URL(link.href);
  url.username = '';
  url.password = '';
  return url.href.replace(INNER_LOGIN, '$1');
}
