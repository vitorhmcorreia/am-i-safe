import { Checker } from '../ui/checker.ts';

/**
 * The page and the app talk only through addresses: links starting with `amisafe:` are caught by the app
 * (see MainActivity), and the app passes what it knows in the page address. There is no script bridge.
 */
const canBecomeDefault = new URLSearchParams(location.search).get('offer') === '1';

new Checker(document.getElementById('checker')!, {
  fromAddress: true,
  pasteWith: 'amisafe://paste',
  openWith: (href) => `amisafe://open?link=${encodeURIComponent(href)}`,
}).t.page();
document.getElementById('always')!.hidden = !canBecomeDefault;
document.getElementById('share')!.hidden = false;
