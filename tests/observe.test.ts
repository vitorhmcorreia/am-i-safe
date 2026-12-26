import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readInput, type Link } from '../src/core/link.ts';
import { observe, oneEditApart } from '../src/core/observe.ts';

function link(input: string): Link {
  const result = readInput(input);
  assert.equal(result.kind, 'link', `${input} → ${result.kind}`);
  return (result as { link: Link }).link;
}
const ids = (input: string, text?: string) => observe(link(input), text).observations.map((item) => item.id);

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
    ['https://paypal.github.io', ['brand-other-ending', 'shared-suffix']],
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
  for (const text of ['Click here', 'evil.com', 'www.evil.com/a', 'login.evil.com', 'invoice.pdf', 'Node.js', '']) assert.deepEqual(ids('https://evil.com/a', text), [], text);
});

test('notices personal data that a scanner would receive', () => {
  const personal = (input: string) => observe(link(input)).personal;
  assert.deepEqual(personal('https://a.com/unsubscribe?e=someone%40example.com'), ['email']);
  assert.deepEqual(personal('https://a.com/reset?token=abc123def'), ['token']);
  assert.deepEqual(personal('https://a.com/r/4f9d2c1b8a7e6d5c4b3a29181716'), ['token']);
  assert.deepEqual(personal('https://a.com/2026/12/a-perfectly-normal-article-title-with-10-words'), []);
  assert.deepEqual(personal('https://a.com/?q=shoes&page=2'), []);
});

test('one edit apart', () => {
  for (const [a, b, expected] of [['amazon', 'amzaon', true], ['amazon', 'amazn', true], ['amazon', 'amazoon', true], ['amazon', 'amacon', true], ['amazon', 'amazon', false], ['amazon', 'nozama', false], ['amazon', 'amzzon', true]] as const) {
    assert.equal(oneEditApart(a, b), expected, `${a} ${b}`);
  }
});
