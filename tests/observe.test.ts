import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oneEditApart } from '../src/core/imitation.ts';
import { parseLink } from '../src/core/link.ts';
import { observe } from '../src/core/observe.ts';
import { link, links } from './helpers.ts';

const ids = (input: string, text?: string) => {
  const found = links(input)[0]!;
  return observe(parseLink(found.href)!, { ...found, text }).observations.map((item) => item.id);
};

test('points at what is misleading', () => {
  const cases: [string, string[]][] = [
    ['https://\u0430mazon.com', ['reads-like']],
    ['https://xn--mazon-3ve.com', ['reads-like']],
    ['https://\u0430\u0440\u0440\u04cf\u0435.com', ['reads-like']], // all-Cyrillic "apple"
    ['https://g\u03bf\u03bfgle.com', ['reads-like']],
    ['https://amaz\u00f6n.com', ['reads-like']],
    ['https://p\u0430rk-shop.com', ['lookalike-letters']],
    ['https://paypa1.com', ['reads-like']],
    ['https://rnicrosoft.com', ['reads-like']],
    ['https://paypa1-login.com', ['brand-in-name']],
    ['https://amazon-support.com', ['brand-in-name']],
    ['https://secureamazonlogin.com', ['brand-in-name']],
    ['https://amazon.com.evil.ru', ['brand-in-front']],
    ['https://booking.com.evil.ru', ['brand-in-front']],
    ['https://amazon.evil.ru', ['brand-in-front']],
    ['https://amzaon.com', ['one-letter-off']],
    ['https://amazon.top', ['brand-other-ending']],
    ['https://paypal.github.io', ['brand-other-ending', 'open-hosting']],
    ['https://ctt-entrega.top', ['brand-in-name']],
    ['https://amazon.com@evil.com', ['before-at']],
    ['http://93.184.216.34/a', ['ip-address', 'not-encrypted']],
    ['http://192.168.1.1/', ['local-address', 'not-encrypted']],
    ['http://localhost:3000', ['local-address', 'odd-port', 'not-encrypted']],
    ['https://bit.ly/3x', ['short-link']],
    ['https://example.com/setup.exe', ['download']],
    ['https://docs.google.com/forms/d/e/1/viewform', ['anyone-can-publish']],
    ['https://example.com:8443/', ['odd-port']],
    ['https://exam\u200bple.com', ['hidden-characters']],
  ];
  for (const [input, expected] of cases) assert.deepEqual(ids(input), expected, input);
});

test('stays quiet about ordinary addresses', () => {
  const ordinary = [
    'https://www.amazon.com/dp/B0', 'https://amazon.co.uk', 'https://www.google.pt/search?q=a', 'https://accounts.google.com/', 'https://www.ctt.pt/feapl_2/app/open/objectSearch',
    'https://outlook.office.com/mail', 'https://en.wikipedia.org/wiki/Phishing', 'https://www.publico.pt/2026/01/01/x', 'https://hotel-booking.com', 'https://pineapple.com', 'https://purchase.com',
    'https://www.portaldasfinancas.gov.pt', 'https://startups.com', 'https://otherwise.com', 'https://steamcommunity.com', 'https://news.ycombinator.com/item?id=1', 'https://www.bbc.co.uk/news',
    'https://clickup.com', 'https://revolution.com', 'https://stackoverflow.com/questions/1', 'https://www.nytimes.com', 'https://example.com', 'https://dhl.de', 'https://www.office.com',
  ];
  for (const input of ordinary) assert.deepEqual(ids(input), [], input);
});

test('treats real international names as normal', () => {
  for (const input of ['https://münchen.de', 'https://правда.рф', 'https://café.fr', 'https://日本語.jp', 'https://東京タワー.jp', 'https://ελλάδα.gr', 'https://такси.com', 'https://straße.de']) {
    assert.deepEqual(ids(input), ['foreign-letters'], input);
    assert.equal(observe(link(input)).observations[0]!.level, 'note', input);
  }
});

test('names each lookalike letter', () => {
  const first = observe(link('https://\u0430m\u0430z\u03bfn.com')).observations.find((item) => item.id === 'reads-like');
  assert.deepEqual(first!.letters!.map(({ char, script, looksLike }) => [char, script, looksLike]), [['\u0430', 'Cyrillic', 'a'], ['\u03bf', 'Greek', 'o']]);
});

test('finds a link inside a link', () => {
  const cases: [string, string | undefined][] = [
    ['https://www.google.com/url?q=https://evil.com/a&sa=D', 'https://evil.com/a'],
    ['https://l.facebook.com/l.php?u=https%3A%2F%2Fevil.com%2Fa%3Fb%3D1&h=x', 'https://evil.com/a?b=1'],
    ['https://eur03.safelinks.protection.outlook.com/?url=https%3A%2F%2Fevil.com%2F&data=05', 'https://evil.com/'],
    ['https://urldefense.com/v3/__https://evil.com/a__;!!abc$', 'https://evil.com/a'],
    ['https://site.com/go?to=https%253A%252F%252Fevil.com', 'https://evil.com/'],
    ['https://site.com/go?to=//evil.com/x', 'https://evil.com/x'],
    ['https://web.archive.org/web/2020/https://evil.com/', 'https://evil.com/'],
    ['https://site.com/go?to=https:evil.com/x', 'https://evil.com/x'],
    ['https://site.com/go?to=%5C%5Cevil.com/x', 'https://evil.com/x'],
    ['https://site.com/go?to=%20https://evil.com/x', 'https://evil.com/x'],
    ['https://www.google.com/url?q=https://sites.google.com/view/evil', 'https://sites.google.com/view/evil'],
    ['https://accounts.google.com/x?continue=https://mail.google.com/', undefined],
    ['https://site.com/login?next=https://www.site.com/home', undefined],
    ['https://site.com/?q=hello', undefined],
  ];
  for (const [input, inner] of cases) {
    const found = observe(link(input)).observations.find((item) => item.id === 'inner-link');
    assert.equal(found?.inner, inner, input);
  }
});

test('compares the visible text with the real destination', () => {
  assert.deepEqual(ids('https://evil.com/a', 'www.mybank.com'), ['text-mismatch']);
  assert.deepEqual(ids('https://evil.com/a', 'https://mybank.com/login'), ['text-mismatch']);
  assert.deepEqual(ids('https://evil.com/a', 'Aceda a www.cgd.pt'), ['text-mismatch']);
  for (const text of ['Click here', 'evil.com', 'www.evil.com/a', 'login.evil.com', 'invoice.pdf', 'Node.js', 'README.md', 'setup.py', 'install.sh', 'ASP.NET', '']) assert.deepEqual(ids('https://evil.com/a', text), [], text);
});

test('notices personal data that a scanner would receive', () => {
  const personal = (input: string) => observe(link(input)).personal;
  assert.deepEqual(personal('https://a.com/unsubscribe?e=someone%40example.com'), ['email']);
  assert.deepEqual(personal('https://a.com/reset?token=abc123def'), ['token']);
  assert.deepEqual(personal('https://a.com/r/4f9d2c1b8a7e6d5c4b3a29181716'), ['token']);
  assert.deepEqual(personal('https://a.com/2026/12/a-perfectly-normal-article-title-with-10-words'), []);
  assert.deepEqual(personal('https://a.com/?q=shoes&page=2'), []);
  for (const input of ['?reset_password_token=abcdEFGHijklMNopQRst', '?resetToken=abc123def456', '?confirmation_token=x9x9x9x9', 'reset/ab12cd34ef56']) assert.deepEqual(personal(`https://a.com/${input}`), ['token'], input);
  assert.deepEqual(personal('https://chat.whatsapp.com/AbCdEfGh1234567'), ['token']);
  assert.deepEqual(personal('https://a.com/?e=john%40example.com&d=100%'), ['email']);
  for (const input of ['10-best-restaurants-in-lisbon', '?utm_campaign=2026_black_friday_newsletter', 'logo@2x.png', '2026/12/20/politica/noticia/governo-aprova-orcamento-2100001']) assert.deepEqual(personal(`https://a.com/${input}`), [], input);
});

test('a public name that looks like a private address is still a public name', () => {
  for (const input of ['https://10.evil.com/', 'https://192.168.1.1.evil.com/login', 'https://127.evil.com']) {
    const report = observe(link(input));
    assert.equal(report.isPrivate, false, input);
    assert.ok(!report.observations.some((item) => item.id === 'local-address'), input);
  }
  for (const input of ['http://10.0.0.1', 'http://172.16.0.1', 'http://100.64.1.1', 'http://0.0.0.0', 'http://[::1]', 'http://[fd00::1]', 'http://[::ffff:192.168.1.1]', 'http://router.local']) assert.equal(observe(parseLink(input)!).isPrivate, true, input);
  for (const input of ['http://172.32.0.1', 'http://100.128.0.1', 'http://[::ffff:8.8.8.8]', 'http://8.8.8.8']) assert.equal(observe(parseLink(input)!).isPrivate, false, input);
});

test('sending only the site is no answer for forms, redirects and short links', () => {
  for (const input of ['https://docs.google.com/forms/d/e/1/viewform', 'https://www.google.com/url?q=https://evil.com/', 'https://www.bing.com/ck/a?u=https://evil.com/', 'https://google.gr/url?q=https://evil.com/', 'https://bit.ly/3x', 'https://linktr.ee/x']) assert.equal(observe(link(input)).siteAloneMisleads, true, input);
  assert.equal(observe(link('https://example.com/a')).siteAloneMisleads, false);
});

test('every link inside a link is named, and the outer site still counts', () => {
  const inner = (input: string) => observe(link(input)).observations.filter((item) => item.id === 'inner-link').map((item) => item.inner);
  assert.deepEqual(inner('https://www.google.com/url?x=https://www.cgd.pt&q=https://evil.top/'), ['https://www.cgd.pt/', 'https://evil.top/']);
  // Only a well-known outer site makes a site-only answer misleading; evil.top must still be judged.
  assert.equal(observe(link('https://evil.top/login?u=https://www.cgd.pt/')).siteAloneMisleads, false);
});

test('a disguised file name is shown for what it is', () => {
  const report = observe(link('https://evil.com/fatura%E2%80%AEfdp.exe'));
  assert.deepEqual(report.observations.map((item) => item.id), ['disguised-text', 'download']);
  assert.equal(report.observations[1]!.params.file, 'fatura\u25a1fdp.exe');
});

test('a user name in a link is a decoy only when it pretends to be a site', () => {
  assert.deepEqual(ids('https://jenkins:tok@ci.example.com/'), ['login-in-link']);
});

test('one edit apart', () => {
  for (const [a, b, expected] of [['amazon', 'amzaon', true], ['amazon', 'amazn', true], ['amazon', 'amazoon', true], ['amazon', 'amacon', true], ['amazon', 'amazon', false], ['amazon', 'nozama', false], ['amazon', 'amzzon', true]] as const) {
    assert.equal(oneEditApart(a, b), expected, `${a} ${b}`);
  }
});

test('shortened text and code are not another address', () => {
  const mismatch = (href: string, text: string) => observe(parseLink(href)!, { text }).observations.some((item) => item.id === 'text-mismatch');
  for (const text of ['www.example.co…', 'example.co...', 'document.open()', 'user.name=1', 'joao.silva@cgd.pt/Lisboa', 'foi retida.Se nao']) assert.ok(!mismatch('https://www.example.com/a/b', text), text);
  for (const text of ['www.cgd.pt…', '👉www.cgd.pt', 'Conta:cgd.pt', 'https://www.cgd.pt/…', 'cgd.pt|Login']) assert.ok(mismatch('https://evil.top/a', text), text);
  assert.ok(mismatch('https://paypal.com.evil.top/a', 'www.paypal.com/log…'), 'a longer name that starts the same is still another site');
});
