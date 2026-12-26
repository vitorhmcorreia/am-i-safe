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
  web & ext & app -->|"#link=…"| ui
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

1. **In.** `readInput` accepts a link, a bare address, or a whole message; removes invisible characters (and counts them); undoes
   `hxxp` and `[.]`; and explains input that isn't a web link.
2. **Parse.** The platform's own `URL` parser decides where the link goes. `tldts` finds the *site*: the part someone had to
   register, such as `evil.co.uk`.
3. **Observe.** `observe` returns facts as `{ id, level, params }`. `look` means "often used to mislead"; `note` means "helps in reading the
   address". There is no score, and no level means safe or unsafe.
4. **Show.** `renderReport` turns each fact into a sentence. Every value from the link goes in as a text node.
5. **Hand over.** Scanner buttons are ordinary links with `rel="noopener noreferrer"`. No script opens windows, so pop-up blockers don't interfere.

## How lookalikes are found

- `src/core/lookalikes.json` is made from Unicode's official list by `npm run lookalikes`: only characters that are allowed in domain names
  *and* can pass for a–z or 0–9. A short list of near-misses used in real fakes is added in the script.
- A name is misleading when it mixes alphabets, or when all its letters can pass for plain ones. `правда.рф` and `münchen.de` are ordinary names and are described as such.
- `readsAs` turns the name into what it looks like. That is compared with well-known names in `src/core/brands.ts`, after also
  blurring `0/o`, `1/l`, `rn/m` and similar.
- `brands.ts` only supports "this is **not** amazon.com". It never makes an address trustworthy.

## Passing a link between pages

The extension and the Android app open the page with `#link=…`. Browsers never send what follows `#` to a server. The page reads it and
removes it from the address bar at once. The link is then kept only in that tab's history state, so Back and reload work.

## The Android app

- One activity, no libraries, no permissions. It answers *Share*, *selected text*, and *open link*.
- The report is the same page as the website, packed in the app and shown in a web view. The web view asks for
  `https://am-i-safe.invalid/…`, and the app answers from its own files. Any other request gets an empty 404.
- There is no script bridge. The page asks for things through links (`amisafe://paste`, `amisafe://open?link=…`, `amisafe://default-browser`) that the app catches.
- Links are always sent to a *named* browser. If the app is the default browser, leaving it to Android would loop back to itself.
- `minSdk` is 21 (Android 5.0). The page is compiled for Chrome 69, the web view Android 9 shipped with. Older web views get a notice
  asking for an update. `tests/old-devices.test.ts` guards against functions that are too new.

## Trust boundaries

The link is hostile input. What limits it:

| Risk | Protection |
|---|---|
| Script hidden in a link | No `innerHTML` anywhere; content security policy allows only packed scripts |
| The page leaking a link | `connect-src 'none'`; no referrer; the tests fail if any request leaves the page |
| Opening the link by accident | It is never rendered as a clickable link on the website or in the extension |
| Address parsed differently from the browser | The browser's own parser is used |
| Text direction or odd characters disguising a sentence | Values are isolated in `<bdi>`, and invisible characters are removed first |
| A link choosing another scanner's address | Encoded into fixed templates, tested with hostile links |
| Very long input freezing the page | Input is capped, and matching time is tested |
| A compromised build dependency | Lockfile, install scripts off in CI, actions pinned by commit, read-only tokens |

`web-ext`, used only to check the Firefox package, brings packages with known denial-of-service advisories. They only ever read our own files
and nothing from them ships. `npm audit --omit=dev` is clean.

## Tests

| Command | Covers |
|---|---|
| `npm test` | Core, languages (same keys and placeholders, no verdict words), old-device guard |
| `npm run test:e2e` | Website and extension in Chromium; extension in a real Firefox when installed |
| `npm run test:device` | The app on a phone or emulator |
| `npm run check:scanners` | Whether scanners still accept our addresses (run by hand) |

## Common changes

- **Add a scanner:** an entry in `src/core/scanners.ts`, a `scan.about.<id>` sentence in each language, and a row in [SCANNERS.md](SCANNERS.md) saying what you saw.
- **Add a well-known name:** `src/core/brands.ts`, with every address the company really uses. Mark everyday words with `word`.
- **Add a language:** copy `src/i18n/en.ts`, translate it, register it in `src/i18n/index.ts` and `savedLanguage` in `src/ui/checker.ts`, and add `android/app/src/main/res/values-<code>`. The tests say what is missing.
