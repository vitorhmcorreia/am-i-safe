import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, BrowserContextOptions, Page } from 'playwright';
import type { Server } from 'node:http';
import { FAKE, launch, serve, watch } from './helpers.ts';

let browser: Browser;
let server: Server;
let url: string;
before(async () => {
  [browser, { server, url }] = await Promise.all([launch(), serve('web')]);
});
after(async () => {
  await browser.close();
  server.close();
});
async function open(hash = '', options: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext({ locale: 'en-US', reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  await page.goto(url + hash);
  return page;
}
const facts = (page: Page) => page.locator('[data-fact]').evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.fact));

test('a fake amazon.com is exposed without anything leaving the page', async () => {
  const page = await open();
  const seen = watch(page, url);
  await page.fill('#link', FAKE);
  await page.keyboard.press('Enter');
  assert.match(await page.locator('.plate').innerText(), /This is not amazon\.com/);
  assert.equal(await page.locator('.plate mark').innerText(), '\u0430');
  assert.match(await page.locator('.plate').innerText(), /xn--mazon-3ve\.com/);
  assert.deepEqual(await facts(page), ['reads-like']);
  assert.deepEqual(seen, { outside: [], errors: [] });
});

test('scanner buttons are plain links that open a new tab and tell the scanner nothing about us', async () => {
  const page = await open();
  await page.fill('#link', 'https://evil.com/a?b=1');
  await page.click('button[type=submit]');
  const links = await page.locator('[data-scanner]').evaluateAll((nodes) => (nodes as HTMLAnchorElement[]).map(({ href, target, rel }) => ({ href, target, rel })));
  assert.equal(links.length, 7);
  for (const link of links) {
    assert.equal(link.target, '_blank');
    assert.equal(link.rel, 'noopener noreferrer');
    assert.match(link.href, /^https:\/\/[a-z.]+\/.*evil\.com/);
  }
  assert.equal(await page.locator('a[href*="evil.com"]:not([data-scanner])').count(), 0, 'the checked link must never be clickable');
});

test('a personal link is reduced to its site until the person decides otherwise', async () => {
  const page = await open(`#link=${encodeURIComponent('https://evil.com/reset?token=abc123def')}`);
  const main = page.locator('[data-scanner=virustotal]');
  assert.doesNotMatch((await main.getAttribute('href'))!, /token/);
  await page.uncheck('#only-site');
  assert.match((await main.getAttribute('href'))!, /token/);
});

test('the link never stays in the address bar, and Back, Forward and reload work', async () => {
  const page = await open(`#link=${encodeURIComponent(FAKE)}`);
  assert.equal(page.url(), url);
  await page.reload();
  assert.equal(await page.locator('.plate').count(), 1);
  await page.click('.again');
  assert.ok(await page.locator('#link').isVisible());
  await page.fill('#link', 'https://example.com');
  await page.keyboard.press('Enter');
  assert.match(await page.locator('.address').innerText(), /example\.com/);
  await page.goBack();
  assert.equal(await page.locator('.plate').count(), 0);
  await page.goForward();
  assert.match(await page.locator('.address').innerText(), /example\.com/);
});

test('pasting a copied link reveals where it really points', async () => {
  const page = await open();
  await page.focus('#link');
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text/plain', 'www.mybank.com');
    data.setData('text/html', '<meta charset="utf-8"><a href="https://evil.com/login">www.mybank.com</a>');
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  assert.match(await page.locator('.address').innerText(), /evil\.com/);
  assert.deepEqual(await facts(page), ['text-mismatch']);
});

test('hostile text is shown, never run', async () => {
  const page = await open(`#link=${encodeURIComponent('https://evil.com/"><img src=x onerror=alert(1)>?next=https://"><script>alert(1)</script>.com')}&text=${encodeURIComponent('<b>x.com</b>')}`);
  page.on('dialog', () => assert.fail('a script ran'));
  assert.equal(await page.locator('#checker img, #checker script, #checker b').count(), 0);
});

test('problems are explained where the person is looking', async () => {
  const page = await open();
  await page.click('button[type=submit]');
  assert.equal(await page.locator('#link-error').innerText(), 'Paste a link first.');
  await page.fill('#link', 'someone@example.com');
  await page.keyboard.press('Enter');
  assert.match(await page.locator('#link-error').innerText(), /email address/);
  assert.equal(await page.evaluate(() => document.activeElement!.id), 'link');
});

test('Portuguese follows the browser and can be switched', async () => {
  const page = await open('', { locale: 'pt-PT' });
  assert.match(await page.locator('h1').innerText(), /Veja para onde/);
  await page.getByRole('button', { name: 'English' }).click();
  await page.waitForLoadState();
  assert.match(await page.locator('h1').innerText(), /See where/);
});

test('fits narrow screens and large text', async () => {
  const long = `https://${'very-long-name-'.repeat(4)}x.${'sub.'.repeat(12)}example.com/${'path'.repeat(60)}`;
  for (const width of [320, 390]) {
    for (const hash of ['', `#link=${encodeURIComponent(FAKE)}`, `#link=${encodeURIComponent(long)}`]) {
      const page = await open(hash, { viewport: { width, height: 700 } });
      await page.addStyleTag({ content: 'html { font-size: 130% }' }).catch(() => {});
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 0, `${width}px ${hash.slice(0, 30)}: ${overflow}px too wide`);
      await page.context().close();
    }
  }
});
