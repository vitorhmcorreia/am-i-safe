# Changelog

## Not released yet (the website has it since 2026-12-26)

- A scanner could receive a different address from the one in the link, when an @ stood later in a link inside the link (new in 0.1.1).
- A message too long to read whole no longer says "there is no web link in that text" when none was found in the part that was read.
- `finanças.top`, `millénium.top`, `bpi.top` and `bcp.top` are pointed out again (lost in 0.1.1). A link written out in full is no longer called doubtful.
- Links inside links: found in more spellings, and also when they lead to a page anyone can publish on the same site. Bing, Google in other countries and mail filters count as redirects.
- Logins in inner links are removed in more spellings. One very long word no longer freezes the page. The extension's box reads formatted links even when it already holds text.

## 0.1.1 (2026-12-26)

- A link written with capitals (`Cgd-Reativar.Top`) was dropped from a message without a word. ~~Nothing is dropped in silence now.~~ *Corrected 2026-12-26: not true. A link glued to an emoji, a bullet, a bracket or another word can still be left out; see the backlog.*
- A link inside a link: each site is named, both addresses are to be checked, and the outer site keeps all its scanners unless it is a well-known one.
- Formatted messages: longer ones are read, `//site` addresses are understood, and a message too long to read whole says so.
- "This is not X" no longer appears for `finanças.gov.pt` (other accented names followed later), nor "almost the same" for the very same name.
- A login inside an inner link is no longer passed on. Corrected advice for short links.

## 0.1.0 (2026-12-26)

First version: website, extension for Chrome and Firefox, Android app. English and European Portuguese.
