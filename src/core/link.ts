import { parse as parseDomain } from 'tldts';
import punycode from 'punycode/punycode.js';
import { OPEN_HOSTING } from './hosting.ts';

export interface Link {
  /** The link exactly as a browser would open it. */
  href: string;
  protocol: 'http:' | 'https:';
  /** Host as computers see it: always plain ASCII, `xn--` where needed. */
  host: string;
  /** Host as people see it, with international letters decoded. */
  shownHost: string;
  /** The part that decides whose page it is, e.g. `evil.co.uk` or `someone.github.io`. Null for IP addresses and bare names. */
  site: string | null;
  shownSite: string | null;
  /** The ending under which that name was registered, e.g. `co.uk` or `github.io`. */
  suffix: string | null;
  /** Everything in front of the site, without the final dot. */
  subdomain: string;
  isIp: boolean;
  /** The ending is one the internet's registries know, so the address can exist in public. */
  hasKnownEnding: boolean;
  /** Anyone can open a page under this ending for little or nothing. */
  isOpenHosting: boolean;
  /** What comes before an `@`, when there is one, decoded. */
  beforeAt: string | null;
  port: string;
}

/** Endings used only inside private networks. */
export const PRIVATE_ENDING = /\.(?:localhost|local|lan|home|internal|intranet|corp|arpa)$/;

export function toShown(host: string): string {
  try {
    return punycode.toUnicode(host);
  } catch {
    return host;
  }
}

/**
 * Parses with the platform's own URL parser on purpose. Tricks such as `https://amazon.com\@evil.com` rely on two
 * parsers disagreeing, so the only right answer is the one the browser itself would give.
 */
export function parseLink(input: string): Link | null {
  const candidate = /^https?:/i.test(input) ? input : `https://${input.replace(/^\/+/, '')}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) return null;

  const host = url.hostname.replace(/\.$/, '');
  if (host.length > 253) return null; // the longest a name can be
  const shownHost = toShown(host);
  // URL accepts hosts such as `evil,com` or `evil.com*`, which can't exist.
  if (!host.startsWith('[') && !/^[\p{L}\p{M}\p{N}._-]+$/u.test(shownHost)) return null;

  const owner = ownerOf(host);
  return {
    href: url.href,
    protocol: url.protocol,
    host,
    shownHost,
    ...owner,
    shownSite: owner.site && toShown(owner.site),
    beforeAt: url.username || url.password ? safeDecode(url.username || url.password) : null,
    port: url.port,
  };
}

/** co.uk and com.br are endings of two parts; in evil.top.se only the last part is. */
export function hasTwoPartEnding(name: string): boolean {
  const { publicSuffix, isIcann } = parseDomain(name.toLowerCase(), { allowPrivateDomains: false, validateHostname: false });
  return Boolean(isIcann && publicSuffix && publicSuffix.includes('.'));
}

function ownerOf(host: string): Pick<Link, 'site' | 'suffix' | 'subdomain' | 'isIp' | 'hasKnownEnding' | 'isOpenHosting'> {
  const info = parseDomain(host, { allowPrivateDomains: true, validateHostname: false });
  if (info.isIp) return { site: null, suffix: null, subdomain: '', isIp: true, hasKnownEnding: false, isOpenHosting: false };

  const labels = host.split('.');
  for (let start = 1; start < labels.length; start++) {
    const ending = labels.slice(start).join('.');
    if (!OPEN_HOSTING.has(ending)) continue;
    // www.wordpress.com is the service itself, not somebody's page.
    if (labels[start - 1] === 'www') break;
    return { site: labels.slice(start - 1).join('.'), suffix: ending, subdomain: labels.slice(0, start - 1).join('.'), isIp: false, hasKnownEnding: true, isOpenHosting: true };
  }
  return {
    site: info.domain,
    suffix: info.publicSuffix,
    subdomain: info.subdomain ?? '',
    isIp: false,
    hasKnownEnding: Boolean(info.domain && (info.isIcann || info.isPrivate)),
    isOpenHosting: false,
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
    // One malformed escape must not hide the rest.
    return text.replace(/(?:%[0-9a-f]{2})+/gi, (escapes) => {
      try {
        return decodeURIComponent(escapes);
      } catch {
        return escapes;
      }
    });
  }
}
