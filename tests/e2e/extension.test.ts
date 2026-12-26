import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { BrowserContext } from 'playwright';
import { FAKE, launchWithExtension, watch } from './helpers.ts';

let context: BrowserContext;
let id: string;
let close: () => Promise<void>;
let historyMentions: (text: string) => Promise<string[]>;
before(async () => {
  ({ context, id, close, historyMentions } = await launchWithExtension());
});
after(() => close());

test('right-click opens a report next to the current tab', async () => {
  const worker = context.serviceWorkers()[0]!;
  const opened = context.waitForEvent('page');
  // Playwright can't press items in the browser's own menu, so the menu event is raised directly.
  await worker.evaluate((link) => {
    (chrome.contextMenus.onClicked as unknown as { dispatch: (info: object, tab?: object) => void }).dispatch({ menuItemId: 'link', linkUrl: link }, undefined);
  }, FAKE);
  const page = await opened;
  await page.waitForSelector('.plate');
  assert.match(await page.locator('.plate').innerText(), /not amazon\.com/);
  assert.equal(page.url(), `chrome-extension://${id}/check.html`);
});

test('the report page makes no requests of its own', async () => {
  const page = await context.newPage();
  const seen = watch(page, `chrome-extension://${id}/`);
  await page.goto(`chrome-extension://${id}/check.html`);
  await page.fill('#link', 'https://evil.com/a');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-scanner]');
  assert.deepEqual(seen, { outside: [], errors: [] });
});

test('a checked link is not written to the browser history', async () => {
  const worker = context.serviceWorkers()[0]!;
  const opened = context.waitForEvent('page');
  await worker.evaluate(() => {
    (chrome.contextMenus.onClicked as unknown as { dispatch: (info: object) => void }).dispatch({ menuItemId: 'link', linkUrl: 'https://bank.example/reset?token=SECRET123' });
  });
  const page = await opened;
  await page.waitForSelector('.plate');
  await page.reload();
  assert.match(await page.locator('.address').innerText(), /bank\.example/, 'reload keeps the report');
  assert.deepEqual(await historyMentions('SECRET123'), []);
});

test('the popup checks pasted text and explains mistakes', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/popup.html`);
  await page.fill('#link', 'hello');
  await page.keyboard.press('Enter');
  assert.match(await page.locator('#error').innerText(), /no web link/);
  await page.fill('#link', 'paypa1.com');
  const opened = context.waitForEvent('page');
  // The popup closes itself as soon as the report opens, sometimes before the key press is acknowledged.
  await page.keyboard.press('Enter').catch((error: Error) => assert.match(error.message, /closed/));
  const report = await opened;
  await report.waitForSelector('.plate');
  assert.match(await report.locator('.plate').innerText(), /not paypal\.com/);
});

test('asks for the two permissions it needs and no access to websites', async () => {
  const manifest = await context.serviceWorkers()[0]!.evaluate(() => chrome.runtime.getManifest());
  assert.deepEqual(manifest.permissions, ['contextMenus', 'activeTab']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
});
