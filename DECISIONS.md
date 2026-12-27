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

## D4. No server, and pages that make no requests (2026-12-26)
**Why:** with no server there is nobody to send a link to. `connect-src 'none'` blocks background requests as a second layer (it can't block navigation; corrected 2026-12-26). It also makes hosting free and leaves nothing to attack or maintain.
**Cost:** short links can't be expanded, since that needs a request. The app says so, and points to VirusTotal, which follows them.
For the same reason the tagline promises "a link's real address", no longer "where a link really goes" (changed 2026-12-26).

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
**Why:** a false alarm teaches people to ignore the app. A top-1000 list would flag many innocent neighbours. Everyday words such as "booking" count only in some positions (see D21).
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
**Why:** a key in a CI service is one more place to steal it from, and if it is lost nobody who has the app can be updated.
**Cost:** releases need that machine, or a backup of the key.

## D16. The device tests speak the browser's debugging protocol directly (2026-12-26)
**Why:** Playwright, used for the other browser tests, can't control web views much older than itself, and old phones are where the app is most likely to break. A few dozen lines of our own run the same tests from Android 9 to 17.
**Considered:** Android's own test framework. It needs AndroidX, which would raise the minimum Android version of the test build (see D8).

## D17. The website is published only after its tests pass; the app and extension are released by hand (2026-12-26)
**Why:** a broken page would mislead people straight away, so the tests stand in front of publishing. Releases need the signing key (D15) and a look at the scanners' pages, which robots are often refused.

## D18. No link is picked out of a message for the person (2026-12-26)
When a message holds several links, all are listed with where each goes and what stands out; the ones worth a look come first. The formatted version of a paste is read too.
**Why:** an outside review of the first draft showed that scams mix the bank's real address with the fake one, and the first draft reported on whichever came first, or on the
visible text of a disguised link. That gave a clean report about the wrong link, which is worse than no report.
**Considered:** picking the most suspicious one. It would be a guess presented as an answer.
**Extended the same day:** nothing should be dropped in silence. That is the aim, not yet the fact: links glued to other characters are still missed (see the backlog). *Later that day: found since D22.* Words that may only be a missing space ("retida.Se") are listed last and marked, because a rule that hid them also hid `Cgd-Reativar.Top`.

## D19. Links stay out of page addresses and titles (2026-12-26)
**Why:** the first draft used `#link=…` and removed it at once, believing that was enough. The browser's history file kept it, including password-reset codes.
**Consequences:** the extension hands links over in a message; the website can't be opened with a link already filled in. Tab titles don't name the site.
**Considered:** the history permission to delete the entry (far too much access for this).

## D20. A site-only answer is not the default where it would mislead (2026-12-26)
Refines D9. For forms and files on well-known sites, redirects and short links, the site-only choice starts unticked with a warning, and scanners that know only site names are left out.
For redirects this applies only when the outer site is a well-known one: on an unknown site, that site itself must still be judged, or adding a parameter would be enough to remove four scanners.
**Why:** "docs.google.com is clean" says nothing about a form somebody made there, but reads like an all-clear.
**Cost:** a personal code in such a link is sent unless the person decides otherwise, after being told.

## D21. "This is not X" only when characters were exchanged; hand-written lists for the rest (2026-12-26)
**Why:** false statements about real companies are unfair to them and teach people to ignore the app. The first draft told visitors of a Dutch supermarket that it "is not apple.com", and
called the UK tax office "free hosting" because it trusted the private half of the Public Suffix List.
**Considered:** exempting every popular domain automatically. Popular lists contain fakes too, so exceptions are added by hand after a run over such a list.

## D22. After https:// the browser's parser decides; elsewhere, what a site's name can contain (2026-12-26)
Extends D18. A full link is read by the platform's own parser up to the first slash. Without `https://`, a name starts at the first letter or digit, even inside a word, and ends at the first character no name can have.
What starts like a link and can't be read is mentioned.
**Why:** splitting at spaces and then cleaning each word needed a new exception for every symbol, and each one missed left the person with a report about the bank's real address only.
The first draft used the second rule for full links too. A review showed that it then named another site than the browser opens (`https://www.bank.ptⓧ.top` is `www.bank.ptx.top`).
When the ending of a full link doesn't exist, the shorter name before it is listed as well (`https://evil.top.Caso contrario`), never instead. Endings used only inside private networks, such as `.local`, count as existing: only the name as written is listed.
**Cost:** more is listed than a chat app would make clickable: file names that are also valid addresses (`setup.sh`), account names. An extra entry costs a glance; a missing one can cost the account.
An arrow or emoji right after a link in a sentence is taken as decoration, so a page whose address really ends in one is checked without it; pasted alone, the arrow or emoji is kept.
**Considered:** copying the rules of one chat app (they differ, and people also type what they see); a longer list of symbols to strip; a ready-made link finder (none tried; it would leave things out without saying so).

## D23. The iPhone icon has colours of its own: yellow on navy (2026-12-26)
Everywhere else the icon stays navy on yellow.
**Why:** with home screen icons set to Dark, iOS usually replaces a flat background with black and leaves the rest. The navy letter was then almost invisible (seen on an iPhone).
A yellow letter is readable on navy and on black, so it doesn't matter whether iOS replaces the navy too. *It does: seen on the iPhone the same day, and the letter is easy to read.*
**Considered:** a second icon for dark mode. A [test on an iPad](https://github.com/MacheteBang/pollyanna/issues/118) found that `media` on `apple-touch-icon` is ignored, and no other way is documented for a website.
Navy everywhere, for one look: it would change the extension and the Android app, which don't have the problem.
A background with a pattern: in the same test a checked cloth had one of its colours turned black, which made it worse. Only a grid without a main colour was left alone.
**Cost:** the iPhone icon doesn't match the others. An icon already on a home screen changes only when it is removed and added again.

## D24. A new message takes over the open screen of the Android app: `singleTop` (2026-12-26)
**Why:** with the default launch mode, Android only brought the app forward when a second message was sent straight to it, and dropped the text. The first report then stood for the new message.
**Consequences:** the screen now outlives a message, so what belonged to the previous one is cleared by hand: the question about which browser to use, and what the app knew about being the default browser.
Back leads to the earlier report. A message without text shows "Paste a link first", never the old report.
**Considered:** `singleTask`, which should also cover another screen lying on top of ours, such as Android's "default browser" question (not tried). It changes how the app sits among the screens of the app that called it, which is a lot for a rare case.
**Not solved:** in that case the message is lost, and closing the other screen shows the earlier report (seen on Android 15, 2026-12-26). So the old report can still stand for a new message there.

## D25. Only an app with a home screen icon counts as a browser (2026-12-26)
**Why:** for a while after a start of the phone, Android's setup assistant answers web links ahead of every browser. The app sent it the link, nothing opened, and the report had already closed (seen on an Android 9 emulator).
The assistant can't be started from the home screen; Chrome, Edge and Samsung Internet can (checked on a phone with Android 17).
**Considered:** leaving it out by package name, but other makers have assistants of their own. The category Android has for browsers (`APP_BROWSER`): the same three declare it, but Microsoft Bing, which opens web links too, doesn't, and would be left out. *Corrected 2026-12-26: the first version of this entry said it also needs one more line in the manifest. It shouldn't: Android hides whole apps, not single abilities, and these are visible already.*
**Cost:** a browser without an icon is not used. If it is the only one, the app says that it found no browser.
**Not solved:** while the assistant is active, Android names it as the default, so the app can't see the real one. It uses the browser remembered from before, or the only one there is, or asks.

## D26. No visitor counter; Google Search Console instead (2026-12-27)
The owner wants to know whether the website is used. The page gets a verification tag for Search Console, and nothing that counts.
**Why:** a counter needs a request on each visit, which goes against D4 and "We collect nothing". Search Console shows what Google already knows about its own searches; the tag runs nothing. *Corrected 2026-12-27: not only searches. With enough visitors it also shows anonymous loading times that Chrome measures on the site. Google gathers those with or without Search Console, and the privacy page now names them.*
**Cost:** visits from a shared link, a bookmark or the home screen icon stay unseen. GitHub Pages gives no visitor statistics either.
**Considered:** a counter on the page, such as GoatCounter; hosting that counts requests, such as Cloudflare with a domain of our own (no script, but one more company between the site and its visitors, and a domain to pay for).
