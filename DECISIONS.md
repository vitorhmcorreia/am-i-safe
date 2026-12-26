# Decisions

What was decided, why, and what else was considered. Newest last. A reversed decision stays here and gets a new entry.

## D1. Hand over to scanners; never give a verdict (2026-12-26)
The project opens other companies' scanners with the link filled in and leaves the judgement to the person.
**Why:** a small project can't keep up a threat database, and a wrong "safe" does real harm. The owner set this as a founding principle.
**Consequences:** no score, no green or red, and a test that fails if a message calls something safe or dangerous.
**Considered:** calling scanner APIs and showing a combined result. That needs keys, a server that would see every link, and turns their answers into our verdict.

## D2. Describe the address ourselves, as facts (2026-12-26)
Before any scanner, the app says what it can see in the link: which letter is Cyrillic, whose site it is, what is hidden.
**Why:** the motivating example fails without it. A Cyrillic "аmazon.com" was rated "Safe" by Norton and clean by Google ([results](docs/SCANNERS.md)). Facts can be checked by anyone, so this doesn't break D1.
**Considered:** showing only the decoded address (people don't know what `xn--` means), or scanners only.

## D3. One main button, others beside it (2026-12-26)
VirusTotal is the large button; three more are visible and three are behind "More scanners".
**Why:** browsers block several tabs opened by one press, and several reports at once overwhelm. Ordinary links always work.
**Considered:** opening a set together. Could return as an option.

## D4. No server, and no way for the pages to call one (2026-12-26)
**Why:** the strongest privacy promise is one the browser enforces: `connect-src 'none'`. It also makes hosting free and leaves nothing to attack or maintain.
**Cost:** short links can't be expanded, since that needs a request. The app says so, and points to scanners that follow them.

## D5. One core and one interface for three products (2026-12-26)
TypeScript, bundled with esbuild. No framework.
**Why:** a fix to link reading must reach all three at once. The interface is one form and one report, so a framework would add weight and updates without helping.

## D6. The Android app shows the packed web page in a web view (2026-12-26)
Kotlin handles links from other apps, browsers and system settings. The report is the shared page.
**Why:** the reading of a link must match what the browser will do with it. Android's own `Uri` class reads some hostile links differently from Chrome; the web view uses Chrome's parser. It also avoids a second copy of the lookalike logic that would drift. The web view is locked down: packed files only, no script bridge.
**Considered:** a fully native interface with the logic rewritten in Kotlin (two parsers, two sets of bugs); a cross-platform framework (large, and needs a newer Android).

## D7. No internet permission on Android (2026-12-26)
**Why:** "we don't send your link anywhere" becomes something anyone can check in the app's permission list.
**Cost:** nothing can be fetched, so known names and lookalike data change only with app updates.

## D8. Android 5.0 and later (2026-12-26)
**Why:** the owner asked for the lowest version possible. Below 5.0 the web view is part of the system, frozen at 2014, can't run the page and has unfixed security holes. From 5.0 it is updated through the Play Store.
**Consequences:** no AndroidX libraries (they need newer versions), and page code limited to what Chrome 69 has.

## D9. Personal links send only the site address by default (2026-12-26)
If a link seems to hold an email address or a personal code, scanners get `https://site/` unless the person unticks it.
**Why:** VirusTotal and others publish what they receive, and a scanner opening a password-reset link may use it up. People can't be expected to know that.
**Cost:** a weaker check for those links; the text beside the choice says so.
**Considered:** only warning. Most people would press the button anyway.

## D10. A short, hand-made list of well-known names (2026-12-26)
About 100 names often imitated, with their real addresses, including Portuguese banks, parcel services and public services.
**Why:** a false alarm teaches people to ignore the app. A top-1000 list would flag many innocent neighbours. Everyday words such as "booking" are compared only as a whole name.
**Cost:** imitations of other companies are described only by their letters and structure.

## D11. The extension asks for almost nothing (2026-12-26)
`contextMenus` and `activeTab` only.
**Why:** an extension that can "read all your data on all websites" is what this project tells people to be wary of.
**Cost:** in Chrome the visible text of a link can't be compared with its destination. Firefox supplies the text without extra permission, so it works there.

## D12. A highlighter, not a traffic light (2026-12-26)
Yellow marks what deserves a look. The typeface is Atkinson Hyperlegible, made so that `I`, `l`, `1`, `O` and `0` can't be confused.
**Why:** green would be read as "safe", which D1 forbids.

## D13. English and European Portuguese (2026-12-26)
Chosen by the owner. Brazilian visitors get the Portuguese text for now. Tests keep languages in step.

## D14. MIT licence (2026-12-26)
Chosen by the owner. **Considered:** GPL-3.0, to discourage closed copies filled with adverts.

## D15. The signing key stays on the owner's machine (2026-12-26)
Releases of the app are signed locally, and CI builds an unsigned one.
**Why:** a key in a CI service is one more place to steal it from, and it can never be replaced.
**Cost:** releases need that machine, or a backup of the key.

## D16. The device tests speak the browser's debugging protocol directly (2026-12-26)
**Why:** Playwright, used for the other browser tests, can't control web views much older than itself, and old phones are where the app is most likely to break. A few dozen lines of our own run the same tests from Android 9 to 17.
**Considered:** Android's own test framework. It needs AndroidX, which would raise the minimum Android version of the test build (see D8).

## D17. The website is published only after its tests pass; the app and extension are released by hand (2026-12-26)
**Why:** a broken page would mislead people straight away, so the tests stand in front of publishing. Releases need the signing key (D15) and a look at the scanners' pages, which robots are often refused.
