# Backlog

Ideas, roughly in order of value. Nothing here is promised.

## Next
- **Publish in the stores.** Chrome, Firefox and Edge: packages and [text](docs/STORE-LISTING.md) are ready, accounts are needed.
- **F-Droid**, then Google Play. F-Droid builds from source, which suits a tool that asks for trust. Play asks for an account, an app bundle and a testing period.
- **Test with non-technical people.** Watch five of them check a suspicious message. Everything below should be re-ordered by what they stumble on.

## Reading links better
- Read site names that contain emoji (`i❤.ws`), and pictures of buttons that send a form. Today the first is reported as unreadable, and the second isn't noticed.
- Small gaps left in finding links in a message: `evil.top.se nao pagar` without a capital is read as `evil.top.se` only; `www.bank.pt/help,or call` keeps `,or` in the address;
  `www.bank.pt①x.top` without `https://` is listed as two sites, though a browser would open one. File names in link-like shapes (`doc.de-test`) are listed too.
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
