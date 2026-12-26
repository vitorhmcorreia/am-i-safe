# Architecture

One core, one interface, three thin shells. There is no server.

```mermaid
flowchart LR
  subgraph shells [Shells]
    web[Website<br>src/web]
    ext[Extension<br>src/extension]
    app[Android app<br>android/ + src/android]
  end
  ui[Interface<br>src/ui]
  core[Core<br>src/core]
  text[Languages<br>src/i18n]
  scan[(Scanner's website)]
  web & ext & app -->|a link or a message| ui
  ui --> core
  ui --> text
  ui -.->|only when a button is pressed| scan
```

| Folder | Job | Knows nothing about |
|---|---|---|
| `src/core` | Reads the link, makes observations, builds scanner addresses. Pure functions. | Pages, languages |
| `src/i18n` | Every sentence shown, per language | Links, pages |
| `src/ui` | The form and the report | Which shell it is in |
| `src/web`, `src/extension`, `src/android` | A page and a few lines each | How links are judged |
| `android/` | Kotlin: receives links from other apps, shows the packed page, opens browsers | How links are judged |

## What happens to a link

1. **In.** `src/ui/html.ts` reads the formatted version of a paste when there is one, because only that holds the real destination behind a
   link's text. `readInput` (`src/core/read.ts`) reads plain text: it finds links, ignores prices and dates, undoes `hxxp` and `[.]`,
   and explains input that isn't a web link. With several links the person chooses from a list; none is picked for them. A
   doubtful link is listed and marked, and a message too long to read whole says so.
   `src/core/find.ts` decides where an address starts and ends, also when it is glued to something; its first comment explains the two rules. What starts like a
   link and can't be read (`https://ev*il.top`, `www.site.unknown`) is reported as such. A bare name with an ending that doesn't exist, such as `report.final`, is just a word.
2. **Parse.** The platform's own `URL` parser decides where the link goes. `tldts` finds the *site*: the part someone had to
   register, such as `evil.co.uk`. `src/core/hosting.ts` lists the services where anyone can have an address, such as `github.io`.
3. **Observe.** `observe` returns facts as `{ id, level, params }`. `look` means "often used to mislead"; `note` means "helps in reading the
   address". There is no score, and no level means safe or unsafe.
4. **Show.** `renderReport` turns each fact into a sentence. Every value from the link goes in as a text node.
5. **Hand over.** Scanner buttons are ordinary links with `rel="noopener noreferrer"`. No script opens windows, so pop-up blockers don't interfere.

## How lookalikes are found

- `src/core/lookalikes.json` is made from Unicode's official list by `npm run lookalikes`: only characters that are allowed in domain names
  *and* can pass for a–z or 0–9. A short list of near-misses used in real fakes is added in the script.
- A word is misleading when it mixes alphabets, or when all its letters can pass for plain ones and the ending isn't in that alphabet too. `правда.рф`, `кот.рф` and
  `münchen.de` are ordinary names and are described as such.
- `src/core/imitation.ts` compares the name with well-known ones (`brands.ts`), strongest statement first: the same to the eye (`аmazon`, `paypa1`), a
  complete address in front (`booking.com-confirm.top`), the name among other words (`ctt-entrega`), the same with another ending, a typing mistake away. Only the
  first may say "this is **not** amazon.com".
- Names that are everyday words (`word`: Apple, Booking, NOS) count only beside a word that scams add, such as *login* or *entrega*.
- None of this makes an address trustworthy. `tests/real-and-fake.test.ts` holds both kinds of mistake: fakes that must be noticed, real sites that must be left alone.
  On 2026-12-26 the rules were also run over the 50,000 most popular domains of the [Tranco list](https://tranco-list.eu/list/ZZ79G/): about 0.2% got a "look closely"
  about their name: most contain a well-known one, the rest are a letter away from one or use the word "gov".

## Passing a link between pages

A link must not end up in a page address: browsers write addresses to their history at once, and replacing the address afterwards doesn't remove the first entry.

- *Extension:* the report page is opened with a random number, which it trades for the link with the background script, once (`src/extension/handover.ts`).
- *Android app:* after `#link=` and `&html=`, with `&cut=1` when the message was too long to hand over whole. The web view belongs to the app and keeps no history on disk.
- *Website:* takes nothing from its address.

What is on screen is kept in the tab's history *state*, so Back and reload work. The page title never names the link, because titles are kept in the history too.

## The Android app

- One activity, no libraries, no permissions. It answers *Share*, *selected text*, and *open link*.
- A message that arrives while a report is open replaces it (`singleTop` and `onNewIntent`); Back returns to the earlier report. Coming back through the app's icon keeps what is on screen.
- The report is the same page as the website, packed in the app and shown in a web view. The web view asks for
  `https://am-i-safe.invalid/…`, and the app answers from its own files. Any other request gets an empty 404.
- There is no script bridge. The page asks for things through links (`amisafe://paste`, `amisafe://open?link=…`, `amisafe://default-browser`) that the app catches.
- Links are always sent to a *named* browser. If the app is the default browser, leaving it to Android would loop back to itself.
  Only apps with an icon on the home screen count as browsers, which leaves out Android's setup assistant (D25).
- `minSdk` is 21 (Android 5.0). The page is compiled for Chrome 69, the web view Android 9 shipped with. Older web views get a notice
  asking for an update. `tests/old-devices.test.ts` guards against functions that are too new.

## Trust boundaries

The link is hostile input. What limits it:

| Risk | Protection |
|---|---|
| Script hidden in a link | No `innerHTML` anywhere; content security policy allows only packed scripts |
| The page leaking a link | The code makes no requests, and the tests fail if one leaves while a link is checked. `connect-src 'none'` and no referrer are a second layer, not a wall: a policy can't stop a page from navigating away |
| The link staying in the browser history | See above; a test reads Chromium's own history file |
| An address that makes the app hold back the scanners | Only a real private address does; `10.evil.com` is an ordinary name |
| A clean answer about Google vouching for a form made on Google | For such links only scanners that take the whole link are offered |
| Opening the link by accident | It is never rendered as a clickable link on the website or in the extension |
| Address parsed differently from the browser | The browser's own parser is used |
| Text direction or odd characters disguising a sentence | Values are isolated in `<bdi>`; invisible characters are removed, or shown as □ when they were encoded in the link |
| A link choosing another scanner's address | Encoded into fixed templates, tested with hostile links |
| Very long input freezing the page | Input is capped, and matching time is tested |
| A compromised build dependency | Lockfile, install scripts off in CI, actions pinned by commit, read-only tokens except for the job that publishes the website. esbuild's own install step is the one that runs |

`web-ext`, used only to check the Firefox package, brings packages with known security advisories. They only ever read our own files
and nothing from them ships. `npm audit --omit=dev` is clean.

## Tests

| Command | Covers |
|---|---|
| `npm test` | Core, languages (same keys and placeholders, no verdict words in either), old-device guard |
| `npm run test:e2e` | Website and extension in Chromium; extension in a real Firefox when installed |
| `npm run test:device` | The app on a phone or emulator |
| `npm run check:scanners` | Whether scanners still accept our addresses (run by hand) |

## Common changes

- **Add a scanner:** an entry in `src/core/scanners.ts`, a `scan.about.<id>` sentence in each language, and a row in [SCANNERS.md](SCANNERS.md) saying what you saw.
- **Add a well-known name:** `src/core/brands.ts`, with every address the company really uses. Mark everyday words with `word`, and add cases to `tests/real-and-fake.test.ts`.
- **Add a language:** copy `src/i18n/en.ts`, translate it, register it in `src/i18n/index.ts` and `savedLanguage` in `src/ui/checker.ts`, and add `android/app/src/main/res/values-<code>`. The tests say what is missing.
