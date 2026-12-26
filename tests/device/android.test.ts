/**
 * Drives the debug build on a connected phone or emulator:  npm run test:device [-- serial]
 *
 * Needs the debug build installed, because only that one lets a computer look inside its web view.
 * Nothing on the device is changed; pages opened in the browser use example.com.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chromium, type Browser, type Page } from 'playwright';

const PACKAGE = 'io.github.vitorhmcorreia.amisafe.debug';
const ACTIVITY = `${PACKAGE}/io.github.vitorhmcorreia.amisafe`;
const ADB = `${process.env.ANDROID_HOME ?? `${process.env.HOME}/Android/Sdk`}/platform-tools/adb`;
const serial = process.env.DEVICE;
const adb = (...args: string[]) => execFileSync(ADB, [...(serial ? ['-s', serial] : []), ...args], { encoding: 'utf8' }).trim();
const shell = (command: string) => adb('shell', command);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const PORT = 9300 + Math.floor(Math.random() * 500);
const FAKE = 'https://xn--mazon-3ve.com/gift';

let browser: Browser | undefined;

/** Connects to the app's web view and returns the page currently on screen. */
async function page(ready: string): Promise<Page> {
  await browser?.close().catch(() => {});
  for (let attempt = 0; attempt < 20; attempt++) {
    await sleep(400);
    try {
      const pid = shell(`pidof ${PACKAGE}`).split(' ')[0];
      adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`, { timeout: 5000 });
      for (const candidate of browser.contexts().flatMap((context) => context.pages())) {
        if (await candidate.locator(ready).first().isVisible({ timeout: 500 }).catch(() => false)) return candidate;
      }
      await browser.close();
    } catch {
      // The app or its web view is still starting.
    }
  }
  throw new Error(`The app never showed ${ready}`);
}

const start = (args: string) => {
  shell(`am force-stop ${PACKAGE}`);
  shell(`am start -W ${args}`);
};
const inFront = () => shell('dumpsys activity activities').match(/(?:ResumedActivity|mFocusedActivity)[^\n]*? ([\w.]+)\//)?.[1] ?? '';
async function waitForBrowser(): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const name = inFront();
    if (name && name !== PACKAGE) return name;
    await sleep(300);
  }
  return inFront();
}

before(() => assert.match(shell(`pm path ${PACKAGE}`), /package:/, 'install the debug build first'));
after(async () => {
  await browser?.close().catch(() => {});
  shell(`am force-stop ${PACKAGE}`);
  adb('forward', '--remove', `tcp:${PORT}`);
});

test('asks for no permissions', () => {
  const requested = shell(`dumpsys package ${PACKAGE}`).match(/requested permissions:([\s\S]*?)(?:install permissions|runtime permissions|User 0)/)?.[1] ?? '';
  assert.doesNotMatch(requested, /android\.permission\./);
});

test('a shared message is searched for its link', async () => {
  start(`-a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Your parcel is waiting https://example.com/pay?id=3 thanks' -n ${ACTIVITY}.MainActivity`);
  const view = await page('.plate');
  assert.match(await view.locator('.address').innerText(), /^example\.com$/);
});

test('an opened lookalike link is exposed', async () => {
  start(`-a android.intent.action.VIEW -d '${FAKE}' -n ${ACTIVITY}.OpenLink`);
  const view = await page('.plate');
  assert.match(await view.locator('.plate').innerText(), /amazon\.com[\s\S]*xn--mazon-3ve\.com/);
  assert.equal(await view.locator('.plate mark').innerText(), '\u0430');
});

test('Back goes through the page first, then leaves the app', async () => {
  start(`-n ${ACTIVITY}.MainActivity`);
  const view = await page('#link');
  await view.fill('#link', 'example.com');
  await view.click('button[type=submit]');
  await view.waitForSelector('.plate');
  shell('input keyevent KEYCODE_BACK');
  await view.waitForSelector('.plate', { state: 'detached' });
  assert.equal(inFront(), PACKAGE);
  shell('input keyevent KEYCODE_BACK');
  assert.notEqual(await waitForBrowser(), PACKAGE);
});

test('a scanner opens in the real browser, and the report is still there afterwards', async () => {
  start(`-a android.intent.action.VIEW -d 'https://example.com/' -n ${ACTIVITY}.OpenLink`);
  const view = await page('.plate');
  await view.evaluate(() => document.querySelector<HTMLElement>('[data-scanner=google]')!.click());
  assert.notEqual(await waitForBrowser(), PACKAGE);
  await sleep(1500);
  shell('input keyevent KEYCODE_BACK');
  assert.equal(await view.locator('.plate').count(), 1);
});

test('"Open in browser" opens the link itself and closes the check', async () => {
  start(`-a android.intent.action.VIEW -d 'https://example.com/' -n ${ACTIVITY}.OpenLink`);
  const view = await page('.plate');
  await view.evaluate(() => document.querySelector<HTMLElement>('[data-open]')!.click());
  assert.notEqual(await waitForBrowser(), PACKAGE);
});
