# Releasing

The website is published on every push to `main` whose tests pass. The rest is released by hand.

1. Raise `version` in `package.json` (the extension and the app take it from there) and describe the change in `CHANGELOG.md`.
2. `npm ci && npm test && npm run build && npm run test:e2e && npm run lint:firefox`
3. `npm run check:scanners`, and look at the pictures.
4. `cd android && ./gradlew lintRelease assembleRelease assembleDebug`, install `app-debug.apk` on a phone or emulator, then `npm run test:device`.
   Include an Android 9 emulator straight after a cold start (`-no-snapshot`), while `setupwizard` still answers web links: only then do the tests notice a link lost to the setup assistant (D25).
   `adb shell cmd package query-activities --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d https://example.com/` shows whether it does.
5. `npm run package` puts everything in `dist/packages/`, with checksums. It refuses an app or extension of another version, a missing
   app, and an app whose pages differ from `dist/android`.
   Install that APK over the previous version on a phone and open a link with it.
6. `gh release create v<version> dist/packages/* --title "<version>" --notes-file <notes>`

## Signing the Android app

The build reads `~/.config/am-i-safe/signing.properties` (or the file named in `AMISAFE_SIGNING`): `storeFile`, `storePassword`,
`keyAlias`, `keyPassword`. **A lost key can't be replaced.** Without it, people who have the app can never be given an update. Keep a copy of
that folder somewhere safe and never in this repository.

## Stores

The packages are ready: `gh release download v<version> -D <a folder outside this repository>` fetches the published files (`npm run build` empties `dist/`, `dist/packages/` included). Submitting needs the owner's accounts. Text and answers: [STORE-LISTING.md](STORE-LISTING.md).

| Store | Upload | Notes |
|---|---|---|
| [Chrome Web Store](https://chrome.google.com/webstore/devconsole) | `am-i-safe-chrome.zip` | One-time developer fee. Also serves Brave, and Edge users can install from it |
| [Firefox Add-ons](https://addons.mozilla.org/developers/) | `am-i-safe-firefox.zip` | Free. The code is minified, so upload the source too: `git archive -o source.zip v<version>` (the tag of the uploaded release), built with `npm ci && npm run build` on Node 24 |
| [Edge Add-ons](https://partner.microsoft.com/dashboard/microsoftedge/) | The Chrome file | Free |
| Google Play, F-Droid | | See the [backlog](../BACKLOG.md) |
