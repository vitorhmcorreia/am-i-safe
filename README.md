<img src="src/web/icon.svg" width="72" alt="">

# Am I Safe?

**See where a link really goes before you open it. Then ask reputable scanners about it. You decide.**

**[Open the website](https://vitorhmcorreia.github.io/am-i-safe/)** · [Get the browser extension or the Android app](https://vitorhmcorreia.github.io/am-i-safe/install.html)

![A fake amazon.com, with its Cyrillic first letter highlighted](docs/images/report-lookalike.png)

One of these is not Amazon: `amazon.com`, `аmazon.com`. The second starts with a Cyrillic letter and leads somewhere else.
On 2026-12-26 we gave that address to well-known scanners. Norton Safe Web rated it "Safe", Google Safe Browsing found "no
unsafe content", and 1 of VirusTotal's 93 engines flagged it. So this tool does two things:

1. **It reads the address and points at what is odd**: letters from other alphabets, borrowed names (`amazon.com.evil.ru`),
   decoys (`amazon.com@evil.ru`), links hidden inside links, shortened links, and more.
2. **It hands the link to scanners people already trust**, one press each: VirusTotal, Google Safe Browsing, Norton Safe
   Web, urlscan.io, Sucuri, ScamAdviser and URLVoid.

It never says "safe" or "unsafe". It shows facts and where to ask; the decision stays with the person.

| | What it adds |
|---|---|
| **Website** | Paste a link or the whole message. The links in it are listed, and one copied from an email shows its real destination even when its text names another site. |
| **Extension** (Chrome, Edge, Brave, Firefox) | Right-click a link and choose "Check this link". No access to the pages you visit. |
| **Android app** (5.0 and later) | Share a link to it, or make it the default browser so most links stop there first ([exceptions](docs/INSTALL.md#android-app)). It has no internet permission. |

In English and European Portuguese.

## Privacy

Everything is worked out on your device. There is no server, account, cookie, statistic or advert. A link leaves only when
you press a scanner's button, and then it goes to that scanner, which may keep or publish it. If a link holds an email
address or a personal code, only the site's address is sent unless you choose otherwise. Details: [PRIVACY.md](PRIVACY.md).

## For developers

Needs Node 24 or later. The Android app also needs JDK 21 and the Android SDK (platform 36).

```sh
npm ci
npm run dev                       # website at http://localhost:8099
npm test                          # unit tests
npm run build                     # website, both extensions and the app's page, into dist/
npx playwright install chromium   # once
npm run test:e2e                  # website and extension in real browsers
cd android && ./gradlew assembleDebug
npm run test:device               # drives the app on a connected phone or emulator
```

| Document | |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pieces fit, and what protects what |
| [DECISIONS.md](DECISIONS.md) | What was decided, why, and what else was considered |
| [SCANNERS.md](docs/SCANNERS.md) | Every scanner tested, with results, and why some were left out |
| [RESEARCH.md](docs/RESEARCH.md) | The three existing tools studied, and what we took from each |
| [RELEASING.md](docs/RELEASING.md) | Making a release, and submitting to the stores |
| [BACKLOG.md](BACKLOG.md) | What could come next |

Found a fake address it should have pointed at, or a real one it was unfair to?
[Open an issue](https://github.com/vitorhmcorreia/am-i-safe/issues). To add a scanner, a name or a language, see
[ARCHITECTURE.md](docs/ARCHITECTURE.md#common-changes).

[MIT licence](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · Not affiliated with any scanner or company named here.
