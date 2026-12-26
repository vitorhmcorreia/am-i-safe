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
async function open(link = '', options: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext({ locale: 'en-US', reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  await page.goto(url);
  if (link) await check(page, link);
  return page;
}
async function check(page: Page, link: string): Promise<void> {
  await page.fill('#link', link);
  await page.keyboard.press('Enter');
}
/** Pastes the way a browser does after copying from an email or a web page. */
async function paste(page: Page, text: string, html: string): Promise<void> {
  await page.focus('#link');
  await page.evaluate(([text, html]) => {
    const data = new DataTransfer();
    data.setData('text/plain', text!);
    data.setData('text/html', html!);
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, [text, html]);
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
  const page = await open('https://evil.com/reset?token=abc123def');
  const main = page.locator('[data-scanner=virustotal]');
  assert.doesNotMatch((await main.getAttribute('href'))!, /token/);
  await page.uncheck('#only-site');
  assert.match((await main.getAttribute('href'))!, /token/);
});

test('a checked link stays out of the page address and title, and Back, Forward and reload work', async () => {
  const page = await open(FAKE);
  assert.equal(page.url(), url);
  assert.doesNotMatch(await page.title(), /mazon/, 'titles are kept in the history too');
  await page.reload();
  assert.equal(await page.locator('.plate').count(), 1);
  await page.click('.again');
  assert.ok(await page.locator('#link').isVisible());
  await check(page, 'https://example.com');
  assert.match(await page.locator('.address').innerText(), /example\.com/);
  await page.goBack();
  assert.equal(await page.locator('.plate').count(), 0);
  await page.goForward();
  assert.match(await page.locator('.address').innerText(), /example\.com/);
});

test('a link in the address of the page is ignored, because it would stay in the history', async () => {
  const page = await open();
  await page.goto(`${url}#link=https%3A%2F%2Fevil.com`);
  await page.reload();
  assert.equal(await page.locator('.plate').count(), 0);
});

test('pasting a copied link reveals where it really points', async () => {
  const page = await open();
  await paste(page, 'www.mybank.com', '<meta charset="utf-8"><a href="https://evil.com/login">www.mybank.com</a>');
  assert.match(await page.locator('.address').innerText(), /evil\.com/);
  assert.deepEqual(await facts(page), ['text-mismatch']);
});

test('a disguised link inside a pasted message is found, not its decoy', async () => {
  const page = await open();
  await paste(page, 'entre em www.cgd.pt para confirmar', 'entre em <a href="https://evil.top/login">www.cgd.pt</a> para confirmar');
  assert.match(await page.locator('.address').innerText(), /evil\.top/);
  assert.deepEqual(await facts(page), ['text-mismatch']);
  await page.click('.again');
  await paste(page, 'Click here to confirm', '<p>Click <a href="https://evil.top/x">here</a> to confirm</p>');
  assert.match(await page.locator('.address').innerText(), /evil\.top/);
});

test('a formatted message is read the way a browser would read it, and never silently ignored', async () => {
  const cases: [string, string][] = [
    ['no scheme', '<a href="//evil.top/login">www.cgd.pt</a>'],
    ['line break in the scheme', '<a href="ht\ntps://evil.top/login">www.cgd.pt</a>'],
    ['same link twice', '<a href="https://evil.top/login">Banco</a> <a href="https://evil.top/login">www.cgd.pt</a>'],
  ];
  for (const [name, html] of cases) {
    const page = await open();
    await page.fill('#link', name === 'no scheme' ? 'https://' : '');
    await page.locator('#link').press('End');
    await paste(page, 'www.cgd.pt', html);
    assert.match(await page.locator('.address').innerText(), /evil\.top/, name);
    assert.ok((await facts(page)).includes('text-mismatch'), name);
    await page.context().close();
  }
  const page = await open();
  await paste(page, 'www.cgd.pt', `<a href="https://evil.top/login">www.cgd.pt</a>${' '.repeat(3_000_000)}`);
  assert.equal(await page.locator('.cut').count(), 1, 'says that part was not read');
  const text = await open();
  await paste(text, 'Clique aqui', `<a href="https://www.cgd.pt/">Banco</a><p>${'palavra '.repeat(40_000)} https://evil.top/x</p>`);
  assert.equal(await text.locator('.cut').count(), 1, 'says so when the text around the links was too long');
  const late = await open();
  await paste(late, 'Clique aqui', `<p>${' '.repeat(2_100_000)}</p><a href="https://evil.top/x">Clique aqui</a>`);
  assert.match(await late.locator('#link-error').innerText(), /too long/, 'does not claim that there is no link');
});

test('several links are listed for the person to choose from', async () => {
  const page = await open('A sua conta em www.cgd.pt foi suspensa. Pague 2.99 EUR em https://cgd-pt.evil.top/a');
  assert.match(await page.locator('h1:visible').innerText(), /2 links/);
  assert.deepEqual(await page.locator('.choice-site').allInnerTexts(), ['cgd-pt.evil.top', 'www.cgd.pt'], 'the one with something to look at comes first');
  await page.locator('.choice-link').first().click();
  assert.match(await page.locator('.address').innerText(), /evil\.top/);
  await page.click('.to-list');
  await page.locator('.choice-link').nth(1).click();
  assert.match(await page.locator('.address').innerText(), /cgd\.pt/);
  await page.goBack();
  assert.equal(await page.locator('.choice-link').count(), 2);
});

test('a form on a well-known site is not vouched for by that site', async () => {
  const page = await open('https://docs.google.com/forms/d/e/1FAIpQLSd0a1b2c3d4e5f6/viewform?token=abc123def');
  assert.deepEqual(await page.locator('[data-scanner]').evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.scanner)), ['virustotal', 'google', 'norton']);
  assert.ok(!(await page.isChecked('#only-site')));
  assert.match((await page.locator('[data-scanner=google]').getAttribute('href'))!, /forms/);
});

test('hostile text is shown, never run', async () => {
  const page = await open();
  page.on('dialog', () => assert.fail('a script ran'));
  await paste(page, 'x', `<img src=x onerror=alert(1)><a href='https://evil.com/"><img src=x onerror=alert(1)>?next=https://"><script>alert(1)</script>.com'>&lt;b&gt;x.com&lt;/b&gt;</a>`);
  assert.equal(await page.locator('.plate').count(), 1);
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
  const message = `www.cgd.pt ${long} ${FAKE}`;
  const tooWide: string[] = [];
  for (const width of [320, 390]) {
    for (const link of ['', FAKE, long, message, 'install.html']) {
      const page = await open('', { viewport: { width, height: 700 } });
      if (link === 'install.html') await page.goto(url + link);
      else if (link) await check(page, link);
      for (const size of [100, 130, 200]) {
        const overflow = await page.evaluate((size) => {
          document.documentElement.style.fontSize = `${size}%`;
          return { pixels: document.documentElement.scrollWidth - innerWidth, font: parseFloat(getComputedStyle(document.documentElement).fontSize) };
        }, size);
        assert.equal(overflow.font, 0.16 * size, 'the text size must really change');
        if (overflow.pixels > 0) tooWide.push(`${width}px, text ${size}%, ${link.slice(0, 20) || 'home'}: ${overflow.pixels}px`);
      }
      await page.context().close();
    }
  }
  assert.deepEqual(tooWide, []);
});

test('the install page works in both languages', async () => {
  const page = await open('', { locale: 'pt-PT' });
  await page.locator('a[href="install.html#android"]').click();
  assert.match(await page.locator('h1').innerText(), /Obter a aplicação/);
  assert.match((await page.locator('.button-main').getAttribute('href'))!, /releases\/latest\/download\/am-i-safe-android\.apk$/);
});
