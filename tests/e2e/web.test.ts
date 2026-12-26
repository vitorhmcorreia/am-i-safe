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

test('what could not be read is mentioned, and what may not be a link is marked in the report too', async () => {
  const page = await open('A sua conta em www.cgd.pt foi suspensa. Entre em https://ev*il.xyzzy/a');
  assert.match(await page.locator('.address').innerText(), /cgd\.pt/);
  assert.match(await page.locator('.cut').innerText(), /couldn.t read it: https:\/\/ev\*il\.xyzzy\/a/);
  await page.click('.again');
  await paste(page, 'Pague aqui', '<a href="intent://evil.top/#Intent;scheme=https;end">Pague aqui</a>');
  assert.match(await page.locator('#link-error').innerText(), /couldn.t read it: intent:\/\/evil\.top/);
  const bank = '<a href="https://www.cgd.pt/">Banco</a> ';
  for (const [html, seen] of [['<a href="intent:#Intent;S.url=evil;end">Pagar</a>', /intent:#Intent/], ['<a href="data:text/html,x">Pagar</a>', /data:text/], ['<a href="evil.top/x">Pagar</a>', /evil\.top/], ['<a href="file://evil.top/share/x.lnk">Pagar</a>', /file:\/\/evil/], ['<a href="file:////evil.top/share/x.lnk">Pagar</a>', /evil/], ['<a href="webcal://evil.top/x.ics">Pagar</a>', /webcal:\/\/evil/], [`<a href="javascript:${' '.repeat(300)}location='//evil.top'">Pagar</a>`, /javascript/], ['<a href="javascript:void(location=\'//evil.top\')">Pagar</a>', /javascript:/]] as const) {
    await page.evaluate(() => (document.querySelector('.again') as HTMLElement).click());
    await paste(page, 'x', bank + html);
    assert.match(await page.locator('.cut').innerText(), seen, html);
  }
  for (const html of ['<a href="&#1;https://evil.top/x">Pagar</a>', '<svg><a xlink:href="https://evil.top/x"><text>Pagar</text></a></svg>', 'hxxps://evil[.]top/x', '<map><area href="https://evil.top/x"></map>']) {
    await page.click('.again');
    await paste(page, 'x', bank + html);
    assert.deepEqual((await page.locator('.choice-site').allInnerTexts()).sort(), ['evil.top', 'www.cgd.pt'], html);
  }
  await page.click('.again');
  await paste(page, 'www.cgd.pt', '<a href="https://ev il.top/x">www.cgd.pt</a>');
  assert.equal(await page.locator('.address').count(), 0, 'the text of a broken link is not the link');
  await page.fill('#link', '');
  await paste(page, 'x', `${bank}<a href="javascript:void(0)">menu</a> <a href="javascript:void(0);">menu</a> <a href="x-apple-data-detectors://1">sexta</a> <a href="javascript:;">x</a> <a href="javascript:window.history.go(-1)">voltar</a> <a href="javascript:return false;">x</a> <a href="file:///C:/a.docx">x</a> <a href="mailto:a@b.pt">email</a> <a href="#top">topo</a> <a href="/ajuda">ajuda</a>`);
  assert.equal(await page.locator('.cut').count(), 0, 'ordinary links that open no website are not mentioned');
  await page.click('.again');
  // Spaces inside an address: a pattern that looks for them at its end starts again at each one.
  for (const start of ['x', 'javascript:']) {
    const took = await page.evaluate((start) => {
      const data = new DataTransfer();
      data.setData('text/plain', 'x');
      data.setData('text/html', `<a href="https://www.cgd.pt/">Banco</a><a href="${start}${' '.repeat(1_000_000)}x">x</a>${`<a href="${start}${' '.repeat(3000)}x">x</a>`.repeat(200)}`);
      const started = performance.now();
      document.querySelector('#link')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      return performance.now() - started;
    }, start);
    assert.ok(took < 3000, `${start} and spaces took ${Math.round(took)} ms`);
    await page.evaluate(() => (document.querySelector('.again') as HTMLElement).click());
  }
  for (const piece of [',a.pt/', ',a.zz', '.zz', 'a.b@']) {
    const took = await page.evaluate((piece) => {
      const data = new DataTransfer();
      data.setData('text/plain', 'x');
      const size = 200;
      data.setData('text/html', `<a href="https://www.cgd.pt/">Banco</a>${Array.from({ length: 9000 }, (_, index) => `<a href="${index}${piece.repeat(size / piece.length)}">x</a>`).join('')}`);
      const start = performance.now();
      document.querySelector('#link')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      return performance.now() - start;
    }, piece);
    assert.ok(took < 3000, `2 MB of ${piece} took ${Math.round(took)} ms`);
    assert.match((await page.locator('.cut').allInnerTexts()).join(), /too long to read/, 'says that not every link was looked into');
    await page.evaluate(() => (document.querySelector('.again') as HTMLElement).click());
  }
  await check(page, 'A encomenda foi retida.Se nao pagar');
  assert.match(await page.locator('.cut').innerText(), /two sentences/);
});

test('the icon for the iPhone home screen has no transparent parts, which iOS would fill in itself, and is the same on both pages', async () => {
  const page = await open();
  const icon = await page.evaluate(async () => {
    const image = new Image();
    image.src = document.querySelector<HTMLLinkElement>('link[rel=apple-touch-icon]')!.href;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    return { size: [image.width, image.height], solid: data.every((value, index) => index % 4 !== 3 || value === 255) };
  });
  assert.deepEqual(icon, { size: [180, 180], solid: true });
  const address = () => page.locator('link[rel=apple-touch-icon]').evaluate((link) => (link as HTMLLinkElement).href);
  const home = await address();
  await page.goto(url + 'install.html');
  assert.equal(await address(), home);
});

test('the icon for the iPhone home screen stays readable when iOS replaces its background with black', async () => {
  const page = await open();
  const { ground, drawn } = await page.evaluate(async () => {
    const image = new Image();
    image.src = document.querySelector<HTMLLinkElement>('link[rel=apple-touch-icon]')!.href;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const counts = new Map<string, number>();
    for (let index = 0; index < data.length; index += 4) {
      const colour = data.slice(index, index + 3).join();
      counts.set(colour, (counts.get(colour) ?? 0) + 1);
    }
    const ground = data.slice(0, 3).join();
    // Colours on less than 2% of the picture are the blended edges of the shapes.
    return { ground, drawn: [...counts].filter(([colour, count]) => colour !== ground && count > (data.length / 4) * 0.02).map(([colour]) => colour) };
  });
  const light = (colour: string): number => {
    const [red, green, blue] = colour.split(',').map((part) => Number(part) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
  };
  const contrast = (one: string, other: string): number => (Math.max(light(one), light(other)) + 0.05) / (Math.min(light(one), light(other)) + 0.05);
  assert.equal(drawn.length, 2, `the letter and the bar, found ${drawn.join(' and ')}`);
  for (const colour of drawn) for (const behind of [ground, '0,0,0']) assert.ok(contrast(colour, behind) >= 4.5, `${colour} on ${behind}: ${contrast(colour, behind).toFixed(1)}`);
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
  assert.match(await page.locator('h1').innerText(), /Veja o endereço verdadeiro/);
  await page.getByRole('button', { name: 'English' }).click();
  await page.waitForLoadState();
  assert.match(await page.locator('h1').innerText(), /See a link’s real address/);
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
