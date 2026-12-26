# Installing

The [website](https://vitorhmcorreia.github.io/am-i-safe/) needs no installation. A shorter version of this page, in English and
Portuguese, is [on the site](https://vitorhmcorreia.github.io/am-i-safe/install.html).

## Browser extension

The extension isn't in the browser stores yet, so for now it is installed by hand.

**Chrome, Edge, Brave**

1. Download `am-i-safe-chrome.zip` from the [latest release](https://github.com/vitorhmcorreia/am-i-safe/releases/latest) and unzip it into a folder you will keep.
2. Open `chrome://extensions` (`edge://extensions` in Edge) and turn on **Developer mode**.
3. Press **Load unpacked** and choose the folder.

**Firefox**

Firefox only keeps extensions signed by Mozilla, so until it is listed you can only try it: open `about:debugging`, choose
**This Firefox**, then **Load Temporary Add-on**, and pick the downloaded `am-i-safe-firefox.zip`. It goes away when Firefox closes.

**Using it:** right-click any link and choose **Check this link**.

## Android app

Needs Android 5.0 or later.

1. On the phone, open the [latest release](https://github.com/vitorhmcorreia/am-i-safe/releases/latest) and download `am-i-safe-android.apk`.
2. Open the file. Android asks whether to allow your browser to install apps: allow it, then press **Install**.
   On a Samsung phone, *Auto Blocker* (Settings, Security and privacy) may have to be off while you install. Turn it back on afterwards.
3. You can take that permission away from the browser again once the app is installed.

**Using it**

- Press and hold a link in any app, tap **Share**, and choose **Am I Safe?**.
- Or select text containing a link and choose **Check link** (Android 6 and later).
- Or press **Set it up** in the app to make it your default browser (Android 7 and later). Links you tap then stop there first and open
  in your usual browser when you say so. To undo it: Settings, Apps, Default apps, Browser app.
  Not every link comes through: apps can claim their own addresses (a YouTube link opens YouTube), and some, such as Instagram and
  Facebook, open links in a browser of their own.

If the app says "Android System WebView" is too old, update that in the Play Store.

**Is the file genuine?** The release page lists each file's SHA-256. The app is signed with the certificate
`B9:34:33:DF:71:88:9F:6C:19:EF:BF:15:E8:B8:CB:5B:00:5D:47:F4:CF:7B:CD:C7:92:5E:B2:C5:D9:DA:B2:D3`.
