import { parseLink, safeDecode, type Link } from './link.ts';

export type Personal = 'email' | 'token';

/** Parameter names that carry something only the receiver should have. Compared word by word: resetToken, reset_token. */
const SECRET_NAMES = new Set('token jwt key apikey code auth oauth sig signature session sessionid sid otp pin password passwd pwd pass secret ticket invite invitation hash nonce credential'.split(' '));
/** Path words that are usually followed by a personal code. */
const SECRET_PATHS = /^(?:reset|reset-?password|password-?reset|recover|recovery|verify|verification|confirm|confirmation|activate|activation|invite|invites|invitation|join|magic|magic-?link|unsubscribe|optout|token|auth|sso|s|share)$/i;
/** Sites where the path itself is the invitation. */
const INVITES = /^(?:chat\.whatsapp\.com|discord\.gg|t\.me|telegram\.me)$/;

/** Looks for things that identify a person. Errs towards caution, because scanners may publish what they receive. */
export function findPersonal(link: Link, isPublishedPage: boolean): Personal[] {
  const url = new URL(link.href);
  const params = [...url.searchParams, ...new URLSearchParams(url.hash.replace(/^#[/?]*/, ''))].filter(([name]) => !/^(?:utm_|hsa_|gad_)/i.test(name));
  const segments = url.pathname.split('/').filter(Boolean).map(safeDecode);

  const found: Personal[] = [];
  if ([...params.map(([, value]) => safeDecode(value)), ...segments, safeDecode(url.search)].some(hasEmail)) found.push('email');

  const inParams = params.some(([name, value]) => (nameWords(name).some((word) => SECRET_NAMES.has(word)) && value.length >= 6) || looksRandom(value));
  // On Google Forms and the like, the long code is the page's public address, not somebody's secret.
  const inPath = !isPublishedPage && segments.some((segment, index) => looksRandom(segment) || (index > 0 && SECRET_PATHS.test(segments[index - 1]!) && segment.length >= 8 && /\d/.test(segment) && !/-.*-/.test(segment)));
  const isInvite = INVITES.test(link.host) && /^\/(?:\+|joinchat\/|invite\/)?[\w-]{8,}/.test(url.pathname) && (link.host !== 't.me' || /^\/(?:\+|joinchat)/.test(url.pathname));
  if (inParams || inPath || isInvite) found.push('token');
  return found;
}

function nameWords(name: string): string[] {
  return name.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().split(/[^a-z]+/);
}

function hasEmail(text: string): boolean {
  if (text.length > 4000 || !text.includes('@')) return false;
  // A global match instead of matchAll(), which old Android web views don't have.
  for (const address of text.match(/[\w.+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi) ?? []) {
    const domain = address.slice(address.indexOf('@') + 1);
    if (!/\.(?:png|jpe?g|gif|webp|svg|css|js)$/i.test(domain) && parseLink(domain)?.hasKnownEnding) return true;
  }
  return false;
}

/** Machine-made codes switch between digits and letters over and over; titles and product names don't. */
export function looksRandom(text: string): boolean {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text)) return true;
  const core = text.replace(/[=.]+/g, '');
  if (core.length < 20 || /[^\w-]/.test(core) || (core.match(/[-_]/g)?.length ?? 0) > core.length / 8) return false;
  let switches = 0;
  for (let index = 1; index < core.length; index++) if (kind(core[index]!) !== kind(core[index - 1]!)) switches++;
  return switches >= core.length / 5;
}

function kind(char: string): number {
  return char >= '0' && char <= '9' ? 0 : char >= 'a' && char <= 'z' ? 1 : char >= 'A' && char <= 'Z' ? 2 : 3;
}
