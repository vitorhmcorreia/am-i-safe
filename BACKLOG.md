# Backlog

Ideas, roughly in order of value. Nothing here is promised.

## Next
- **Find links inside words, not only between spaces.** A link glued to something else is left out of a message without a word: `👉evil.top`, `•evil.top`, `evil.top—clique`,
  a chat-style link (text in square brackets, address in round ones) without `https://`, `evil.top(https://bank.pt)`, `https://bank.pt,evil.top/x`, `bank.pt@evil.top/login` in a sentence. Beside a real bank address, only the bank is shown. The reader needs one
  rule for where an address starts and ends, and a way to say "something here looks like a link but couldn't be read". The same rule should decide when "retida.Se" or "suspensa.Com" is a missing space,
  and the report should carry that mark too, not only the list.
- **Publish in the stores.** Chrome, Firefox and Edge: packages and [text](docs/STORE-LISTING.md) are ready, accounts are needed.
- **F-Droid**, then Google Play. F-Droid builds from source, which suits a tool that asks for trust. Play asks for an account, an app bundle and a testing period.
- **Test with non-technical people.** Watch five of them check a suspicious message. Everything below should be re-ordered by what they stumble on.

## Reading links better
- Compare a link's visible text with its destination in Chrome too, using `activeTab` with the `scripting` permission at the moment of the right-click.
- Recognise redirects whose destination has no `https://`: `google.com/amp/s/…`, `google.com/url?q=site.com`, `translate.goog`. Today they are described as ordinary Google links.
- On Android, a scanner button does nothing in the first moments after the phone starts: the system's setup assistant is then the default browser. Skip it when choosing where to open links.
- On Android, a shared message with very long non-Latin text may be too long for the page's address (seen in a desktop browser, not tried in the app).
- Recognise more wrappers: Proofpoint v1/v2, Mimecast, Barracuda, base64-encoded destinations.
- Read a link from a QR code, from a picture or the phone's camera. Fake parking and parcel codes are common.
- Mention well-known names found in the path (`evil.com/amazon.com/login`).
- Rerun the comparison with popular domains before each release, as a script.
- More names from other countries, contributed with their real addresses.
- Explain hosting on `ipfs`, `translate.goog` and other look-through services.

## Reaching people
- Brazilian Portuguese, Spanish, French, German.
- Offline use and installing the website as an app.
- Safari extension (needs a Mac and a paid Apple account), and an iOS share action.
- A short page for each trick, to send to a relative.

## Scanners
- Let people choose and order scanners, or open a chosen set together.
- Check the scanner addresses automatically once a month and open an issue when one changes. Anti-robot pages make this unreliable from a data centre.

## Android
- "Open with": let a link go to its own app (maps, video) as well as to the browser.
- Test on an emulator in CI.
- Ignore touches while another app draws over this one. Android 12 and later already do; on older versions it would also block people who use a screen dimmer.
- A quick settings tile that checks what was copied.

## Engineering
- Smaller scripts: most of the weight is the public suffix list, which could be shared by the extension's pages.
- Property-based tests comparing our reading of random links with the browser's.
