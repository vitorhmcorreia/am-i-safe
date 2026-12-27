/**
 * Redraws the images that are kept in the repository: icons, the link preview and the screenshots.
 * Run it after changing the icon or the look:  npm run build && npm run images
 */
import { chromium, type Page } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launchWithExtension, serve } from '../tests/e2e/helpers.ts';

const root = join(import.meta.dirname, '..');
const svg = await readFile(join(root, 'src/web/icon.svg'), 'utf8');
// With icons set to Dark, iOS replaces a flat background with black and keeps the rest, so the yellow icon became a navy letter on black (D23).
const NAVY: Record<string, string> = { '#ffe14d': '#17233b', '#17233b': '#ffe14d', '#1f4fd8': '#8fb1ff' };
const iphone = svg.replace(' rx="28"', '').replace(/#[0-9a-f]{6}/g, (colour) => NAVY[colour] ?? colour);
const browser = await chromium.launch();

async function icon(size: number, file: string, drawing = svg): Promise<void> {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${drawing}`);
  await page.screenshot({ path: join(root, file), omitBackground: true });
  await page.close();
}
const android = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
await mkdir(join(root, 'src/icons'), { recursive: true });
await Promise.all([
  // iOS rounds the corners itself and fills anything transparent (with black, by some reports; not seen here), so its icon is a full square.
  icon(180, 'src/web/apple-touch-icon-navy.png', iphone),
  ...[16, 32, 48, 128].map((size) => icon(size, `src/icons/icon-${size}.png`)),
  ...Object.entries(android).map(([density, size]) => icon(size, `android/app/src/main/res/mipmap-${density}/ic_launcher.png`)),
]);

const { url, server } = await serve('web');
const FAKE = 'https://\u0430mazon.com/gift-card';

{
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(url);
  await page.evaluate((markup) => {
    document.body.replaceChildren();
    const style = document.body.style;
    style.cssText = 'display:grid;grid-template-columns:1fr;align-content:center;gap:44px;height:630px;padding:0 90px';
    const add = (css: string) => Object.assign(document.body.appendChild(document.createElement('div')), { style: css });
    const brand = add('display:flex;align-items:center;gap:20px;font-size:38px;font-weight:750');
    const logo = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
    logo.setAttribute('width', '64');
    brand.append(logo, 'Am I Safe?');
    const address = add('font-size:120px;font-weight:750;line-height:1.1;letter-spacing:-.02em');
    const mark = document.createElement('mark');
    mark.textContent = '\u0430';
    address.append(mark, 'mazon.com');
    add('font-size:42px;line-height:1.3').textContent = 'This is not amazon.com. See a link’s real address before you open it.';
  }, svg);
  await page.screenshot({ path: join(root, 'src/web/social.png') });
  await page.close();
}

async function screenshot(file: string, width: number, height: number, link = '', phone = false): Promise<void> {
  const context = await browser.newContext({ viewport: { width, height }, locale: 'en-US', reducedMotion: 'reduce', hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
  const page = await context.newPage();
  await page.goto(url);
  if (link) {
    await page.fill('#link', link);
    await page.keyboard.press('Enter');
    await page.mouse.move(0, 0);
  }
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, 'docs/images', file) });
  await context.close();
}
await Promise.all([
  screenshot('report-lookalike.png', 1280, 800, FAKE),
  screenshot('phone-report.png', 390, 780, FAKE, true),
  screenshot('phone-message.png', 390, 780, 'Your account at www.cgd.pt is suspended. Pay 2.99 EUR at https://cgd-pt.account-check.example/pay?id=3', true),
]);
await browser.close();
server.close();

// For the stores: the extension's own pages, not the website's. 1280 × 800 is a size that Chrome, Firefox and Edge all take.
{
  const { context, id, close } = await launchWithExtension({ viewport: { width: 1280, height: 800 }, locale: 'en-US', reducedMotion: 'reduce' });
  const save = async (page: Page, file: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(root, 'docs/images', file) });
    await page.close();
  };
  /** Opens the report the way a right-click does. Playwright can't press items in the browser's own menu. */
  const report = async (link: string, file: string) => {
    const opened = context.waitForEvent('page');
    await context.serviceWorkers()[0]!.evaluate((linkUrl) => {
      (chrome.contextMenus.onClicked as unknown as { dispatch: (info: object) => void }).dispatch({ menuItemId: 'link', linkUrl });
    }, link);
    const page = await opened;
    await page.waitForSelector('.plate');
    await save(page, file);
  };
  // One after the other: each waits for the next page to open.
  await report(FAKE, 'extension-lookalike.png');
  await report('https://amazon.com.account-verify.example/login', 'extension-borrowed-name.png');

  // The window under the extension's button is small, so it is shown enlarged on a plain background. Opened as a tab it
  // finds no web page to offer, so the button that people see on any website is shown by hand.
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.evaluate(() => {
    document.getElementById('page')!.hidden = false;
    document.documentElement.style.cssText = 'height:100%;display:grid;place-items:center;background:#17233b';
    document.body.style.cssText = 'zoom:2;min-height:0;border-radius:10px';
  });
  await save(popup, 'extension-popup.png');
  await close();
}
console.log('Images redrawn');
