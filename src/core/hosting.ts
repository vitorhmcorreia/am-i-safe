/**
 * Services where anyone can open a page under the service's own address. The part in front of these endings decides
 * who made the page.
 *
 * Written by hand on purpose. The Public Suffix List has a longer private section, but it also holds
 * endings that are closed to the public, such as service.gov.uk, and calling those "free hosting" would be false.
 */
export const OPEN_HOSTING = new Set(
  `github.io gitlab.io codeberg.page pages.dev workers.dev r2.dev trycloudflare.com web.app firebaseapp.com
  netlify.app vercel.app now.sh herokuapp.com onrender.com railway.app fly.dev glitch.me replit.app repl.co replit.dev surge.sh deno.dev
  azurewebsites.net azurestaticapps.net cloudfront.net ngrok.io ngrok.app ngrok-free.app loca.lt
  blogspot.com wordpress.com weebly.com weeblysite.com wixsite.com wixstudio.com wixstudio.io webflow.io framer.app framer.website carrd.co
  square.site godaddysites.com mystrikingly.com jimdosite.com jimdofree.com webnode.page webnode.pt webnode.com yolasite.com tumblr.com
  notion.site gitbook.io blogs.sapo.pt altervista.org 000webhostapp.com infinityfreeapp.com byethost.com
  typeform.com jotform.com formstack.com hsforms.com sharepoint.com myshopify.com bigcartel.com itch.io neocities.org substack.com
  duckdns.org ddns.net hopto.org zapto.org sytes.net lovable.app bolt.host`
    .split(/\s+/),
);

/** Addresses on well-known sites where anyone can publish a page, so the famous name proves nothing. */
export const ANYONE_CAN_PUBLISH: { host: string; path?: RegExp }[] = [
  { host: 'docs.google.com', path: /^\/(?:a\/[^/]+\/)?(?:forms|presentation|document|spreadsheets|drawings)\// },
  { host: 'drive.google.com' },
  { host: 'sites.google.com' },
  { host: 'script.google.com' },
  { host: 'storage.googleapis.com' },
  { host: 'forms.office.com' },
  { host: 'forms.microsoft.com' },
  { host: 'forms.cloud.microsoft' },
  { host: 'sway.office.com' },
  { host: 'sway.cloud.microsoft' },
  { host: '1drv.ms' },
  { host: 'onedrive.live.com' },
  { host: 'dropbox.com', path: /^\/(?:s|scl|sh|sc|t)\// },
  { host: 'www.dropbox.com', path: /^\/(?:s|scl|sh|sc|t)\// },
  { host: 'www.canva.com', path: /^\/design\// },
  { host: 'form.jotform.com' },
  { host: 'telegra.ph' },
  { host: 'linktr.ee' },
  { host: 'tr.ee' },
  { host: 'mailchi.mp' },
];

/** Services whose links only forward to an address that can't be seen beforehand. */
export const SHORTENERS = new Set(
  `bit.ly tinyurl.com t.co goo.gl maps.app.goo.gl ow.ly is.gd v.gd buff.ly rebrand.ly cutt.ly shorturl.at rb.gy t.ly tiny.cc
  lnkd.in s.id bl.ink shorturl.gg urlz.fr clck.ru qrco.de qr.codes amzn.to a.co amzn.eu amzn.asia fb.me fb.watch g.co
  forms.gle ift.tt dlvr.it soo.gd surl.li adf.ly ouo.io shorte.st trib.al wp.me msft.it aka.ms ebay.us etsy.me
  encurtador.com.br cli.re tny.im u.to snip.ly l1nk.dev tinu.be reurl.cc shrtco.de han.gl vk.cc hubs.ly hubs.li eepurl.com
  page.link app.link onelink.me share.google search.app vm.tiktok.com vt.tiktok.com`
    .split(/\s+/),
);

/** Search engines and mail filters that forward to the address inside the link. Their own good name says nothing about it. */
const REDIRECTORS = new Set('bing.com duckduckgo.com yahoo.com yandex.ru yandex.com baidu.com urldefense.com proofpoint.com mimecast.com mimecastprotect.com barracudanetworks.com'.split(' '));

export function isRedirector(site: string): boolean {
  return REDIRECTORS.has(site) || /^google\.(?:com?\.)?[a-z]{2}$/.test(site);
}
