# Changelog

## 0.1.6 (2026-12-27)

- The website's tagline and the extension's summary say "see a link's real address" instead of "see where a link really goes": a shortened link's destination can't be shown.
- Android: nothing changes but the version number. The app doesn't show the tagline.
- *Added after the release, 2026-12-27:* Website: a tag proves to Google Search Console whose site it is, and the privacy page says what Google shows us. The tag sends nothing.
- *Added after the release, 2026-12-27:* Website: "How it works" says that some scanners get only the site's name, not the whole link.

## 0.1.5 (2026-12-26)

- Android: after a start of the phone, the first link opened from the app could disappear without a word, because Android's setup assistant was taken for the browser. Seen on an Android 9 emulator, not on a real phone.

## 0.1.4 (2026-12-26)

- Android: a second message sent to the app while a report was open could leave the first report on screen, as if it were about the new message. Seen when a message is sent straight to the app; Android's own share menu avoids it.
  *Added 2026-12-26: one case is left. While Android's "default browser" screen is open on top of the app, such a message is still lost, and closing that screen shows the first report.*
- Website: the icon for an iPhone's home screen has a new file name, ~~because an iPhone went on showing the old one after it was removed and added again~~. *Corrected 2026-12-26: it was the new icon. With icons set to Dark, iOS replaces the yellow background with black, which leaves a navy letter on black.*
- Website: the icon for an iPhone's home screen is now a yellow letter on navy, which stays readable when the iPhone's icons are set to Dark. Remove the old icon and add it again to get it.

## 0.1.3 (2026-12-26)

- A short text full of the frame sign that makes `1️⃣` froze the page, and so did a very long row of hyphens or invisible characters inside an address, and a large formatted message with thousands of odd links.
  Most of this was new in 0.1.2.
- A full link to a machine inside a company (`https://jira.company.local`) in a sentence was replaced by `jira.company` (new in 0.1.2).
- `CTT-taxa.top.Se nao pagar`: `ctt-taxa.top` is listed also when the address has capitals (`Ctt-Taxa.Top.Se`, `CTT-TAXA.TOP.SE`).
- Links to files on another computer are mentioned. "Back" and "close" buttons in a formatted message are no longer called unreadable.

## 0.1.2 (2026-12-26)

- Links glued to an emoji, a symbol, a bracket or another word are found: `👉evil.top`, `•evil.top`, `evil.top-click`, `evil.top(https://bank.pt)`, `https://bank.pt,evil.top/x`,
  `bank.pt@evil.top/login`, and chat-style links without `https://`. Before, such a link was left out without a word.
- Something that starts like a link and can't be read is mentioned, also when it hides behind a button in a formatted message.
- "It may be two sentences without a space" now also covers `suspensa.Com isto`, and is said in the report too, not only in the list. Account names (`@shop.pt`) get a mark of their own.
- "The text says one site, the link opens another" no longer appears for an address shortened with "…".
- Website: the icon for an iPhone's home screen is a full square, without see-through corners. Remove the old icon and add it again to get it. *Added 2026-12-26: this does not help when the iPhone's icons are set to Dark, see above.*
- A scanner could receive a different address from the one in the link, when an @ stood later in a link inside the link (new in 0.1.1).
- A message too long to read whole no longer says "there is no web link in that text" when none was found in the part that was read.
- `finanças.top`, `millénium.top`, `bpi.top` and `bcp.top` are pointed out again (lost in 0.1.1). A link written out in full is no longer called doubtful.
- Links inside links: found in more spellings, and also when they lead to a page anyone can publish on the same site. Bing, Google in other countries and mail filters count as redirects.
- Logins in inner links are removed in more spellings. One very long word no longer freezes the page. The extension's box reads formatted links even when it already holds text.

## 0.1.1 (2026-12-26)

- A link written with capitals (`Cgd-Reativar.Top`) was dropped from a message without a word. ~~Nothing is dropped in silence now.~~ *Corrected 2026-12-26: not true. A link glued to an emoji, a bullet, a bracket or another word can still be left out (found since 0.1.2).*
- A link inside a link: each site is named, both addresses are to be checked, and the outer site keeps all its scanners unless it is a well-known one.
- Formatted messages: longer ones are read, `//site` addresses are understood, and a message too long to read whole says so.
- "This is not X" no longer appears for `finanças.gov.pt` (other accented names followed later), nor "almost the same" for the very same name.
- A login inside an inner link is no longer passed on. Corrected advice for short links.

## 0.1.0 (2026-12-26)

First version: website, extension for Chrome and Firefox, Android app. English and European Portuguese.
