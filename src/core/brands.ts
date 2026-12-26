/**
 * Names that are often imitated, with addresses their owners really use.
 *
 * Used only to say "this is not amazon.com", never to say a site is trustworthy: an address missing from this list
 * may be perfectly official, and the wording shown to people has to allow for that.
 */
export interface Brand {
  /** The address people know it by. */
  main: string;
  /** Other addresses of the same owner. */
  others?: string[];
  /** Other names people know it by, compared in the same way as the first part of `main`. */
  alias?: string[];
  /**
   * The name is an everyday word, or part of many (booking, apple, nos). It then counts only next to a word that
   * scams like to add (`booking-confirm`), so that `hotel-booking.com` and `apple-tree.com` are left alone.
   */
  word?: boolean;
  /** An everyday word that contains the name: `revolution` for Revolut. */
  except?: string;
}

export const BRANDS: Brand[] = [
  // Shopping
  { main: 'amazon.com', others: ['amazon.co.uk', 'amazon.de', 'amazon.es', 'amazon.fr', 'amazon.it', 'amazon.nl', 'amazon.pl', 'amazon.se', 'amazon.ie', 'amazon.com.be', 'amazon.com.br', 'amazon.ca', 'amazon.com.mx', 'amazon.co.jp', 'amazon.in', 'amazon.com.au', 'amazon.sg', 'amazon.ae', 'amazon.sa', 'amazon.eg', 'amazon.com.tr', 'amazon.co.za', 'amazon.cn', 'amazon.jobs', 'amazon.science', 'amazonaws.com', 'amazonpay.com', 'amazonmusic.com', 'amazongames.com', 'amazonses.com', 'aboutamazon.com', 'amazontrust.com', 'amazon-adsystem.com', 'amazonvideo.com', 'amazonalexa.com', 'amazoncognito.com', 'media-amazon.com', 'ssl-images-amazon.com', 'images-amazon.com', 'payments-amazon.com', 'assoc-amazon.com'] },
  { main: 'ebay.com', others: ['ebay.co.uk', 'ebay.de', 'ebay.es', 'ebay.fr', 'ebay.it', 'ebay.ca', 'ebay.com.au', 'ebay.ie', 'ebay.nl', 'ebay.pl', 'ebay.at', 'ebay.ch', 'ebayinc.com', 'ebaystatic.com', 'ebayimg.com'] },
  { main: 'aliexpress.com', others: ['aliexpress.us', 'aliexpress.ru'] },
  { main: 'temu.com' },
  { main: 'shein.com', others: ['shein.co.uk', 'shein.com.mx'] },
  { main: 'zalando.com', others: ['zalando.pt', 'zalando.es', 'zalando.de', 'zalando.fr', 'zalando.it', 'zalando.co.uk', 'zalando.nl', 'zalando.pl', 'zalando.be', 'zalando.at', 'zalando.ch', 'zalando.ie', 'zalando.se', 'zalando-lounge.pt', 'zalando-lounge.com', 'zalando-lounge.es', 'zalando-lounge.fr', 'zalando-lounge.de', 'zalando-lounge.it', 'zalando-prive.fr', 'zalando-prive.es', 'zalando-prive.it'] },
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
  { main: 'revolut.com', others: ['revolut.me'], except: 'revolution' },
  { main: 'wise.com', word: true },
  { main: 'n26.com' },
  { main: 'stripe.com', word: true },
  { main: 'klarna.com', others: ['klarnaservices.com', 'klarna.net'] },
  { main: 'visa.com', others: ['visa.pt', 'visa.co.uk'], word: true },
  { main: 'mastercard.com', others: ['mastercard.pt', 'mastercard.us', 'mastercard.co.uk'] },
  { main: 'americanexpress.com' },
  { main: 'westernunion.com' },
  { main: 'mbway.pt', alias: ['mb-way'] },
  { main: 'multibanco.pt', word: true },
  { main: 'sibs.com', others: ['sibs.pt'] },
  { main: 'cgd.pt' },
  { main: 'millenniumbcp.pt', others: ['millenniumbcp.com', 'activobank.pt'], alias: ['millenium', 'milleniumbcp', 'bcp'] },
  { main: 'santander.com', others: ['santander.pt', 'santander.co.uk', 'bancosantander.es', 'santander.com.br', 'santander.de', 'santander.pl', 'santanderbank.com', 'santanderconsumer.pt'] },
  { main: 'novobanco.pt' },
  { main: 'bancobpi.pt', alias: ['bpi'] },
  { main: 'activobank.pt' },
  { main: 'moey.pt' },
  { main: 'unicre.pt' },
  { main: 'montepio.pt', others: ['bancomontepio.pt', 'montepio.org'], alias: ['bancomontepio'] },
  { main: 'creditoagricola.pt' },
  { main: 'bankinter.com', others: ['bankinter.pt'] },
  { main: 'chase.com', word: true },
  { main: 'bankofamerica.com' },
  { main: 'wellsfargo.com', others: ['wellsfargomedia.com'] },
  { main: 'hsbc.com', others: ['hsbc.co.uk', 'hsbc.com.hk'] },
  { main: 'barclays.com', others: ['barclays.co.uk'] },
  { main: 'coinbase.com' },
  { main: 'binance.com', others: ['binance.us'] },
  { main: 'metamask.io' },
  { main: 'kraken.com', word: true },

  // Mail, accounts and work
  { main: 'google.com', others: ['google.pt', 'google.es', 'google.fr', 'google.de', 'google.it', 'google.co.uk', 'google.com.br', 'google.nl', 'google.be', 'google.ch', 'google.at', 'google.ie', 'google.pl', 'google.ca', 'google.co.in', 'google.co.jp', 'google.com.au', 'google.com.mx', 'googleapis.com', 'googleusercontent.com', 'googleblog.com', 'googlesource.com', 'googlevideo.com', 'googletagmanager.com', 'googleadservices.com', 'google.dev', 'google-analytics.com', 'googletagservices.com', 'googlesyndication.com', 'googleusercontent.cn', 'withgoogle.com', 'googlezip.net', 'googleweblight.com'] },
  { main: 'gmail.com', others: ['googlemail.com'] },
  { main: 'youtube.com', others: ['youtube-nocookie.com', 'youtubekids.com'] },
  { main: 'microsoft.com', others: ['microsoftonline.com', 'microsoft365.com', 'microsoftstore.com', 'microsoftedge.com', 'microsofttranslator.com', 'microsoft.net', 'azure.microsoft', 'onmicrosoft.com', 's-microsoft.com', 'microsoftonline-p.com', 'microsoftonline-p.net', 'microsoftonline.us', 'microsoftonline.cn', 'microsoftpersonalcontent.com', 'microsoftazuread-sso.com', 'microsoftapp.net', 'office365.us', 'office365-net.us'], alias: ['office365'] },
  { main: 'office.com', others: ['office365.com', 'office.net'], alias: ['office365'], word: true },
  { main: 'outlook.com', others: ['outlook.office.com', 'outlook.live.com'], word: true },
  { main: 'onedrive.com', others: ['onedrive.live.com'] },
  { main: 'apple.com', others: ['apple.news', 'applemusic.com', 'apple-dns.net', 'apple-dns.cn', 'apple-cloudkit.com', 'apple-mapkit.com', 'apple-livephotoskit.com', 'applepay.com'], alias: ['appleid'], word: true },
  { main: 'icloud.com', others: ['icloud-content.com', 'icloud.com.cn'] },
  { main: 'dropbox.com', others: ['dropboxusercontent.com', 'dropboxstatic.com', 'dropboxapi.com', 'dropbox-dns.com', 'getdropbox.com'] },
  { main: 'docusign.com', others: ['docusign.net'] },
  { main: 'wetransfer.com' },
  { main: 'adobe.com', others: ['adobe.io', 'adobelogin.com', 'adobedtm.com', 'adobedc.net', 'adobess.com', 'adobesign.com', 'adobe.net'], word: true },
  { main: 'zoom.us', others: ['zoom.com'], word: true },
  { main: 'github.com', others: ['github.io', 'githubusercontent.com', 'github.blog', 'github.dev', 'githubassets.com', 'githubstatus.com', 'githubcopilot.com', 'githubapp.com'] },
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
  { main: 'tiktok.com', others: ['tiktokcdn.com', 'tiktokv.com', 'tiktokv.us', 'tiktokv.eu', 'tiktokw.us', 'tiktokw.eu', 'tiktokcdn-us.com', 'tiktok-row.net'] },
  { main: 'twitter.com', others: ['ads-twitter.com'] },
  { main: 'snapchat.com' },
  { main: 'reddit.com', others: ['redditmedia.com', 'redditinc.com', 'redditstatic.com'] },
  { main: 'discord.com', others: ['discord.gg', 'discordapp.com', 'discord.gift', 'discordapp.net'], word: true },
  { main: 'netflix.com', others: ['netflix.net'] },
  { main: 'spotify.com', others: ['spotify.link', 'spotifycdn.com', 'tospotify.com', 'byspotify.com'] },
  { main: 'disneyplus.com' },
  { main: 'steampowered.com', others: ['steamcommunity.com'] },
  { main: 'steamcommunity.com', others: ['steampowered.com'] },
  { main: 'epicgames.com', others: ['epicgamescdn.com', 'epicgames.dev'] },
  { main: 'roblox.com' },
  { main: 'playstation.com' },
  { main: 'nintendo.com', others: ['nintendo.pt', 'nintendo.co.uk', 'nintendo.es', 'nintendo.de', 'nintendo.co.jp', 'nintendo.eu'] },

  // Parcels and travel
  { main: 'ctt.pt', others: ['cttexpress.com', 'ctt.eu'] },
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
  { main: 'uber.com', others: ['ubereats.com', 'uberinternal.com'], word: true },

  // Portuguese public services, telecoms and utilities
  { main: 'portaldasfinancas.gov.pt', others: ['financas.gov.pt', 'at.gov.pt'], alias: ['portalfinancas', 'portal-financas', 'financas', 'portal-das-financas'] },
  { main: 'seg-social.pt', others: ['seg-social.gov.pt', 'segurancasocial.gov.pt'], alias: ['segsocial', 'segurancasocial', 'seguranca-social'] },
  { main: 'autenticacao.gov.pt' },
  { main: 'sns.gov.pt', others: ['sns24.gov.pt', 'min-saude.pt'], alias: ['sns24'], word: true },
  { main: 'eportugal.gov.pt', others: ['gov.pt'] },
  { main: 'viaverde.pt', others: ['viaverde.com'], alias: ['via-verde'] },
  { main: 'meo.pt', others: ['meo.com', 'altice.pt', 'telecom.pt'], word: true },
  { main: 'nos.pt', word: true },
  { main: 'edp.pt', others: ['edp.com', 'edp.es', 'edp.com.br'] },
  { main: 'vodafone.com', others: ['vodafone.pt', 'vodafone.co.uk', 'vodafone.de', 'vodafone.es', 'vodafone.it', 'vodafone.ie'] },
  { main: 'galp.com', others: ['galp.pt'] },
];

/** Words that fake addresses put next to a well-known name. */
export const BAIT = new Set(
  `login logon signin sign entrar acesso aceder access account accounts conta contas cliente clientes client customer customers user
  verify verification verificacao verificar verifica validar validacao validate confirm confirmar confirmacao confirmation
  secure security seguro segura seguranca safe protect auth id my web app apps online portal service services servico servicos
  support suporte apoio ajuda help helpdesk care update atualizar atualizacao upgrade renew renovar billing bill fatura faturas factura invoice
  pay payment payments pagamento pagamentos pagar pagos pago refund reembolso devolucao cobranca divida multa penhora irs iva taxa taxas tax alfandega customs
  delivery deliver entrega entregas encomenda encomendas parcel parcels package pacote track tracking rastreio rastrear envio envios shipping express
  reserva reservas reservation reservations bookings checkin alert alerta alertas aviso notice notification notificacao info
  bonus gift gifts giftcard promo promocao promocoes oferta ofertas premio premios prize reward rewards win winner free gratis
  wallet unlock desbloquear recover recovery recuperar reset suspended blocked bloqueio bloqueado limited pt gov com net`
    .split(/\s+/),
);

export const OFFICIAL = new Set(BRANDS.flatMap((brand) => [brand.main, ...(brand.others ?? [])]));
