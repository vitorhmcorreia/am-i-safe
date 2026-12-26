# Scanners

A scanner can be included only if it accepts a link through its address, needs no account, and shows an answer people can
read. All were opened in a real browser on 2026-12-26 with an ordinary link (`example.com`) and a lookalike
(`xn--mazon-3ve.com`, "аmazon.com" with a Cyrillic а).

## Included

| Scanner | Receives | Ordinary link | Lookalike link |
|---|---|---|---|
| **VirusTotal** (main button) | Whole link | 0 of 93 engines | **1 of 93**: ESET, "Phishing" |
| **Google Safe Browsing** | Whole link | No unsafe content found | No unsafe content found |
| **Norton Safe Web** | Whole link | Safe | **"Safe"** |
| **urlscan.io** | Site name | History and screenshots | Not observed |
| **Sucuri SiteCheck** | Site name | No malware found | Scan failed, host not found |
| **ScamAdviser** | Site name | Trust score 100 | Asks for a button press first |
| **URLVoid** | Site name | 0 of 36 lists | No report yet |

That table is why the app describes the address itself instead of relying on scanners alone.

VirusTotal is the main button because it combines the most sources, and because its search address makes it *analyse* a link
it has never seen. The link must be encoded twice in that address: VirusTotal's own page decodes it once before searching. An address made up for the test, which
nobody had checked before, was opened on VirusTotal, Google and Norton too.

**Short links** (`aka.ms/windows`, 2026-12-26): VirusTotal follows them and names the "Final URL" under *Details*. Norton rates only the short link itself.

## Left out

| Service | Why |
|---|---|
| NordVPN, ESET, Bitdefender, F-Secure link checkers | Ignore a link given in the address, or block automated opening so it couldn't be confirmed |
| Trend Micro Site Safety | Drops the link and shows an empty form |
| Cisco Talos, Cloudflare Radar | Showed only an anti-robot page in testing, so results couldn't be confirmed |
| FortiGuard | Refused the request |
| Kaspersky OpenTIP | Works, but the company's products are banned or advised against by some governments, so it isn't a neutral default |
| PhishTank | No address for looking up a link was found |
| WhereGoes, CheckShortURL | Ignore a link given in the address |

## Keeping it working

Scanners change without notice. `npm run check:scanners` opens every one with both links and saves pictures in
`dist/scanner-check/`. Run it before a release and when a button is reported broken.
