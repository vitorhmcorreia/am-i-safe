/**
 * Names that are often imitated, with addresses their owners really use.
 *
 * Used only to say "this is not amazon.com", never to say a site is trustworthy: an address missing from this list
 * may be perfectly official, and the wording shown to people has to allow for that.
 *
 * `word: true` marks names that are everyday words (booking, chase, wise). Those are compared only as a whole name,
 * otherwise `hotel-booking.com` would be reported as an imitation.
 */
export interface Brand {
  /** The address people know it by. */
  main: string;
  others?: string[];
  word?: boolean;
  /** Part of an everyday word (revolution), so only matched when hyphens or dots set it apart. */
  partOfWord?: boolean;
}

export const BRANDS: Brand[] = [
  // Shopping
  { main: 'amazon.com', others: ['amazon.co.uk', 'amazon.de', 'amazon.es', 'amazon.fr', 'amazon.it', 'amazon.nl', 'amazon.pl', 'amazon.se', 'amazon.ie', 'amazon.com.be', 'amazon.com.br', 'amazon.ca', 'amazon.com.mx', 'amazon.co.jp', 'amazon.in', 'amazon.com.au', 'amazon.sg', 'amazon.ae', 'amazon.sa', 'amazon.eg', 'amazon.com.tr', 'amazon.co.za', 'amazon.cn', 'amazon.jobs', 'amazon.science', 'amazonaws.com', 'amazonpay.com', 'amazonmusic.com', 'amazongames.com'] },
  { main: 'ebay.com', others: ['ebay.co.uk', 'ebay.de', 'ebay.es', 'ebay.fr', 'ebay.it', 'ebay.ca', 'ebay.com.au', 'ebay.ie', 'ebay.nl', 'ebay.pl', 'ebay.at', 'ebay.ch', 'ebayinc.com', 'ebaystatic.com', 'ebayimg.com'] },
  { main: 'aliexpress.com', others: ['aliexpress.us', 'aliexpress.ru'] },
  { main: 'temu.com' },
  { main: 'shein.com', others: ['shein.co.uk', 'shein.com.mx'] },
  { main: 'zalando.com', others: ['zalando.pt', 'zalando.es', 'zalando.de', 'zalando.fr', 'zalando.it', 'zalando.co.uk', 'zalando.nl', 'zalando.pl', 'zalando.be', 'zalando.at', 'zalando.ch', 'zalando.ie', 'zalando.se'] },
  { main: 'vinted.com', others: ['vinted.pt', 'vinted.es', 'vinted.fr', 'vinted.de', 'vinted.it', 'vinted.co.uk', 'vinted.nl', 'vinted.be', 'vinted.pl', 'vinted.lt', 'vinted.cz', 'vinted.at'] },
  { main: 'walmart.com', others: ['walmart.ca', 'walmart.com.mx', 'walmartimages.com'] },
  { main: 'etsy.com', others: ['etsystatic.com'] },
  { main: 'worten.pt', others: ['worten.es'] },
  { main: 'continente.pt', word: true },
  { main: 'olx.pt', others: ['olx.com.br', 'olx.pl', 'olx.ro', 'olx.bg', 'olx.ua'] },
  { main: 'standvirtual.com' },
  { main: 'ikea.com', others: ['ikea.pt'] },
  { main: 'decathlon.com', others: ['decathlon.pt', 'decathlon.es', 'decathlon.fr', 'decathlon.co.uk', 'decathlon.it', 'decathlon.de'] },

  // Payments, banks and money
  { main: 'paypal.com', others: ['paypal.me', 'paypalobjects.com', 'paypal-corp.com', 'paypal-community.com'] },
  { main: 'revolut.com', others: ['revolut.me'], partOfWord: true },
  { main: 'wise.com', word: true },
  { main: 'n26.com' },
  { main: 'stripe.com', word: true },
  { main: 'klarna.com' },
  { main: 'visa.com', others: ['visa.pt', 'visa.co.uk'], word: true },
  { main: 'mastercard.com', others: ['mastercard.pt', 'mastercard.us', 'mastercard.co.uk'] },
  { main: 'americanexpress.com' },
  { main: 'westernunion.com' },
  { main: 'mbway.pt' },
  { main: 'multibanco.pt', word: true },
  { main: 'sibs.com', others: ['sibs.pt'] },
  { main: 'cgd.pt' },
  { main: 'millenniumbcp.pt' },
  { main: 'santander.com', others: ['santander.pt', 'santander.co.uk', 'santander.es', 'santander.com.br', 'santander.de', 'santander.pl', 'santanderbank.com', 'santanderconsumer.pt'] },
  { main: 'novobanco.pt' },
  { main: 'bancobpi.pt' },
  { main: 'activobank.pt' },
  { main: 'montepio.pt', others: ['bancomontepio.pt', 'montepio.org'] },
  { main: 'creditoagricola.pt' },
  { main: 'bankinter.com', others: ['bankinter.pt'] },
  { main: 'chase.com', word: true },
  { main: 'bankofamerica.com' },
  { main: 'wellsfargo.com' },
  { main: 'hsbc.com', others: ['hsbc.co.uk', 'hsbc.com.hk'] },
  { main: 'barclays.com', others: ['barclays.co.uk'] },
  { main: 'coinbase.com' },
  { main: 'binance.com', others: ['binance.us'] },
  { main: 'metamask.io' },
  { main: 'kraken.com', word: true },

  // Mail, accounts and work
  { main: 'google.com', others: ['google.pt', 'google.es', 'google.fr', 'google.de', 'google.it', 'google.co.uk', 'google.com.br', 'google.nl', 'google.be', 'google.ch', 'google.at', 'google.ie', 'google.pl', 'google.ca', 'google.co.in', 'google.co.jp', 'google.com.au', 'google.com.mx', 'googleapis.com', 'googleusercontent.com', 'googleblog.com', 'googlesource.com', 'googlevideo.com', 'googletagmanager.com', 'googleadservices.com', 'google.dev'] },
  { main: 'gmail.com' },
  { main: 'youtube.com', others: ['youtube-nocookie.com', 'youtubekids.com'] },
  { main: 'microsoft.com', others: ['microsoftonline.com', 'microsoft365.com', 'microsoftstore.com'] },
  { main: 'office.com', others: ['office365.com', 'office.net'], word: true },
  { main: 'outlook.com', others: ['outlook.office.com', 'outlook.live.com'], word: true },
  { main: 'onedrive.com', others: ['onedrive.live.com'] },
  { main: 'apple.com', others: ['apple.news', 'applemusic.com'] },
  { main: 'icloud.com', others: ['icloud-content.com'] },
  { main: 'dropbox.com', others: ['dropboxusercontent.com', 'dropboxstatic.com'] },
  { main: 'docusign.com', others: ['docusign.net'] },
  { main: 'wetransfer.com' },
  { main: 'adobe.com', others: ['adobe.io', 'adobelogin.com'] },
  { main: 'zoom.us', others: ['zoom.com'], word: true },
  { main: 'github.com', others: ['github.io', 'githubusercontent.com', 'github.blog', 'github.dev', 'githubassets.com'] },
  { main: 'linkedin.com', others: ['linkedin.cn'] },
  { main: 'yahoo.com', others: ['yahoo.co.jp', 'yahoo.co.uk', 'yahoo.net'] },
  { main: 'proton.me', others: ['protonmail.com', 'protonvpn.com'], word: true },
  { main: 'openai.com' },
  { main: 'chatgpt.com' },

  // Social and entertainment
  { main: 'facebook.com', others: ['facebook.net', 'facebookmail.com'] },
  { main: 'instagram.com', others: ['cdninstagram.com'] },
  { main: 'whatsapp.com', others: ['whatsapp.net'] },
  { main: 'messenger.com', word: true },
  { main: 'telegram.org', others: ['telegram.me'], word: true },
  { main: 'tiktok.com', others: ['tiktokcdn.com', 'tiktokv.com'] },
  { main: 'twitter.com' },
  { main: 'snapchat.com' },
  { main: 'reddit.com', others: ['redditmedia.com', 'redditinc.com', 'redditstatic.com'] },
  { main: 'discord.com', others: ['discord.gg', 'discordapp.com', 'discord.gift', 'discordapp.net'], word: true },
  { main: 'netflix.com', others: ['netflix.net'] },
  { main: 'spotify.com', others: ['spotify.link', 'spotifycdn.com'] },
  { main: 'disneyplus.com' },
  { main: 'steampowered.com', others: ['steamcommunity.com'] },
  { main: 'steamcommunity.com', others: ['steampowered.com'] },
  { main: 'epicgames.com' },
  { main: 'roblox.com' },
  { main: 'playstation.com' },
  { main: 'nintendo.com', others: ['nintendo.pt', 'nintendo.co.uk', 'nintendo.es', 'nintendo.de', 'nintendo.co.jp', 'nintendo.eu'] },

  // Parcels and travel
  { main: 'ctt.pt', others: ['cttexpress.com'] },
  { main: 'dhl.com', others: ['dhl.pt', 'dhl.de', 'dhl.co.uk', 'dhlparcel.nl', 'dhl.es'] },
  { main: 'ups.com', word: true },
  { main: 'fedex.com' },
  { main: 'usps.com' },
  { main: 'royalmail.com' },
  { main: 'correos.es' },
  { main: 'dpd.com', others: ['dpd.pt', 'dpd.co.uk', 'dpd.de', 'dpd.ie'] },
  { main: 'booking.com', word: true },
  { main: 'airbnb.com', others: ['airbnb.pt', 'airbnb.es', 'airbnb.fr', 'airbnb.co.uk', 'airbnb.de', 'airbnb.it', 'airbnb.com.br', 'airbnb.ie'] },
  { main: 'ryanair.com' },
  { main: 'flytap.com' },
  { main: 'uber.com', others: ['ubereats.com'] },

  // Portuguese public services, telecoms and utilities
  { main: 'portaldasfinancas.gov.pt' },
  { main: 'seg-social.pt' },
  { main: 'autenticacao.gov.pt' },
  { main: 'viaverde.pt' },
  { main: 'edp.pt', others: ['edp.com', 'edp.es', 'edp.com.br'] },
  { main: 'vodafone.com', others: ['vodafone.pt', 'vodafone.co.uk', 'vodafone.de', 'vodafone.es', 'vodafone.it', 'vodafone.ie'] },
  { main: 'galp.com', others: ['galp.pt'] },
];

export const OFFICIAL = new Set(BRANDS.flatMap((brand) => [brand.main, ...(brand.others ?? [])]));

/** Services whose links hide where they lead until they are opened. */
export const SHORTENERS = new Set(
  `bit.ly bitly.com tinyurl.com t.co goo.gl ow.ly is.gd v.gd buff.ly rebrand.ly cutt.ly shorturl.at rb.gy t.ly tiny.cc
  lnkd.in s.id bl.ink short.io shorturl.gg urlz.fr clck.ru qrco.de qr.codes amzn.to a.co amzn.eu fb.me youtu.be g.co
  maps.app.goo.gl forms.gle ift.tt dlvr.it soo.gd x.gd surl.li adf.ly ouo.io shorte.st linktr.ee trib.al
  spoti.fi wp.me redd.it msft.it aka.ms ebay.us etsy.me 1drv.ms encurtador.com.br cli.re tny.im u.to snip.ly l1nk.dev
  tinu.be reurl.cc shrtco.de han.gl vk.cc hubs.ly hubs.li mailchi.mp eepurl.com page.link app.link onelink.me`
    .split(/\s+/),
);

/** Addresses on well-known sites where anyone can publish a page, so the famous name proves nothing. */
export const ANYONE_CAN_PUBLISH: { host: string; path?: RegExp }[] = [
  { host: 'docs.google.com', path: /^\/(forms|presentation|document|spreadsheets|drawings)\// },
  { host: 'drive.google.com' },
  { host: 'sites.google.com' },
  { host: 'script.google.com' },
  { host: 'storage.googleapis.com' },
  { host: 'forms.office.com' },
  { host: 'forms.microsoft.com' },
  { host: 'sway.office.com' },
  { host: 'sway.cloud.microsoft' },
  { host: 'dropbox.com', path: /^\/(s|scl|sh|sc|t)\// },
  { host: 'www.dropbox.com', path: /^\/(s|scl|sh|sc|t)\// },
  { host: 'www.canva.com', path: /^\/design\// },
  { host: 'telegra.ph' },
  { host: 'linktr.ee' },
];
