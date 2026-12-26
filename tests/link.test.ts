import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteOnly } from '../src/core/link.ts';
import { MAX_LINKS, readInput } from '../src/core/read.ts';
import { link, links } from './helpers.ts';

test('finds the site that really owns the address', () => {
  const cases: [string, string | null][] = [
    ['https://www.amazon.com/dp/1', 'amazon.com'],
    ['amazon.com', 'amazon.com'],
    ['AMAZON.COM/x', 'amazon.com'],
    ['amazon.com:8080/x', 'amazon.com'],
    ['//amazon.com/x', 'amazon.com'],
    ['https://amazon.com.evil.co.uk/login', 'evil.co.uk'],
    ['https://amazon.com@evil.com/', 'evil.com'],
    ['https://amazon.com\\@evil.com/', 'amazon.com'],
    ['https:/\\evil.com', 'evil.com'],
    ['https:evil.com', 'evil.com'],
    ['https://foo.github.io/a', 'foo.github.io'],
    ['https://amazon.com./', 'amazon.com'],
    ['http://0x7f.1/', null],
    ['http://3232235777/', null],
    ['https://ａｍａｚｏｎ.com', 'amazon.com'],
    ['https://amazon。com', 'amazon.com'],
  ];
  for (const [input, site] of cases) assert.equal(link(input).site, site, input);
});

test('decodes international addresses for display and keeps the real one', () => {
  const fake = link('https://\u0430mazon.com');
  assert.equal(fake.host, 'xn--mazon-3ve.com');
  assert.equal(fake.shownHost, '\u0430mazon.com');
  assert.equal(link('https://правда.рф').shownSite, 'правда.рф');
});

test('accepts what people really paste', () => {
  assert.equal(link('  <https://evil.com/a>  ').href, 'https://evil.com/a');
  assert.equal(link('"https://evil.com/a".').href, 'https://evil.com/a');
  assert.equal(link('hxxps://evil[.]com/a').href, 'https://evil.com/a');
  assert.equal(link('evil(.)com').href, 'https://evil.com/');
  assert.equal(link('https://en.wikipedia.org/wiki/Link_(film)').href, 'https://en.wikipedia.org/wiki/Link_(film)');
  assert.equal(link('CTT: a sua encomenda está retida. Pague em ctt-entrega.top/pt?id=3, obrigado.').href, 'https://ctt-entrega.top/pt?id=3');
  assert.equal(link('Veja (https://evil.com/a) já').href, 'https://evil.com/a');
  assert.equal(link('Link:evil.com/a hoje').href, 'https://evil.com/a');
  assert.equal(link('Go to https://evil.com/a\nnow').href, 'https://evil.com/a');
});

test('lists every link in a message, written-out ones first', () => {
  const cases: [string, string[]][] = [
    ['First https://a-site.com then b-site.com/x and https://a-site.com again', ['https://a-site.com/', 'https://b-site.com/x']],
    ['A sua conta em www.cgd.pt foi suspensa. Reative em https://cgd-pt.evil.top/a', ['https://cgd-pt.evil.top/a', 'https://www.cgd.pt/']],
    ['https://a.com,https://b.com', ['https://a.com/', 'https://b.com/']],
    ['[https://amazon.com](https://evil.com/x)', ['https://evil.com/x']],
  ];
  for (const [input, expected] of cases) assert.deepEqual(links(input).map((item) => item.href), expected, input);
  assert.equal(links('[https://amazon.com](https://evil.com/x)')[0]!.text, 'https://amazon.com');
});

test('says how many links were left out', () => {
  const result = readInput(Array.from({ length: MAX_LINKS + 3 }, (_, index) => `https://site${index}.com`).join(' '));
  assert.ok(result.kind === 'links' && result.links.length === MAX_LINKS && result.leftOut === 3);
});

test('prices, dates, versions and missing spaces are not links', () => {
  const only = 'https://ctt-entrega.top/x';
  for (const text of ['CTT: Pague a taxa de 2.99 EUR em', 'Ate 26.12.2026 pague 1.250 EUR em', 'Versao 1.2.3 em']) {
    assert.deepEqual(links(`${text} ${only}`).map((item) => item.href), [only], text);
  }
  for (const text of ['2.99', '26.12.2026', 'pague 24.99 hoje', 'evil,com']) assert.equal(readInput(text).kind, 'not-a-link', text);
  assert.equal(link('open 93.184.216.34/a now').host, '93.184.216.34');
});

test('a link with capitals is listed, and a missing space is marked', () => {
  const bank = 'https://www.cgd.pt/';
  for (const [text, href] of [['Cgd-Reativar.Top/x', 'https://cgd-reativar.top/x'], ['Seguro-Conta.Info/login', 'https://seguro-conta.info/login'], ['Evilbank.Top', 'https://evilbank.top/']]) {
    const found = links(`A sua conta em www.cgd.pt foi suspensa. Reative em ${text}`);
    assert.deepEqual(found.map((item) => item.href).sort(), [bank, href!].sort(), text);
    assert.ok(!found.some((item) => item.doubtful), text);
  }
  const found = links('A encomenda foi retida.Se nao pagar: https://ctt-entrega.top/x');
  assert.deepEqual(found.map((item) => [item.href, Boolean(item.doubtful)]), [['https://ctt-entrega.top/x', false], ['https://retida.se/', true]], 'a missing space is listed last, and marked');
});

test('a link written out properly once is never called doubtful', () => {
  assert.deepEqual(links('Banco.Pt escreve. Entre em https://banco.pt/').map((item) => [item.href, item.explicit, Boolean(item.doubtful)]), [['https://banco.pt/', true, false]]);
});

test('says when a text was too long to read whole', () => {
  const result = readInput(`https://a.com ${'palavra '.repeat(40_000)} https://evil.top`);
  assert.ok(result.kind === 'links' && result.cut);
  assert.equal(readInput(`${'palavra '.repeat(40_000)} https://evil.top`).kind, 'too-long');
});

test('sees through chat formatting', () => {
  for (const text of ['*https://evil.com*', '_https://evil.com_', '~https://evil.com~', 'https://evil.com…', '*evil.com*', 'Olá,evil.com', 'CTT:https://evil.com', '|https://evil.com|', '\u26a0\ufe0f CTT: https://evil.com']) {
    assert.equal(link(text).href, 'https://evil.com/', text);
  }
  assert.equal(link('https://evil.com/a_').href, 'https://evil.com/a_', 'an underscore that belongs to the link stays');
});

test('explains input that is not a web link', () => {
  assert.equal(readInput('').kind, 'empty');
  assert.equal(readInput(' \u200b ').kind, 'empty');
  assert.equal(readInput('hello').kind, 'not-a-link');
  assert.equal(readInput('hello there. how are you').kind, 'not-a-link');
  assert.equal(readInput('report.finalversion').kind, 'not-a-link');
  assert.equal(readInput('someone@example.com').kind, 'email');
  assert.equal(readInput('Write to someone@example.com please').kind, 'email');
  assert.deepEqual(readInput('javascript:alert(1)'), { kind: 'other-scheme', scheme: 'javascript' });
  assert.deepEqual(readInput('tel:+351123'), { kind: 'other-scheme', scheme: 'tel' });
  assert.equal(readInput('https://').kind, 'not-a-link');
});

test('counts invisible characters inside the link only', () => {
  const [dirty] = links('https://exa\u200bmple.com/\u202egpj.exe');
  assert.equal(dirty!.hidden, 2);
  assert.equal(dirty!.href, 'https://example.com/gpj.exe');
  for (const text of ['\u2764\ufe0f olha isto https://example.com', '\u200ehttps://example.com\u200e']) assert.ok(!links(text)[0]!.hidden, text);
});

test('survives very long and hostile input quickly', () => {
  const started = performance.now();
  for (const text of ['a.'.repeat(200_000), 'https://' + 'a'.repeat(300_000), '('.repeat(50_000) + ')'.repeat(50_000), 'a-'.repeat(50_000) + '.com', 'x@'.repeat(50_000), `a@${'.'.repeat(190_000)}/`, ('a'.repeat(60) + '.').repeat(3000) + ' x']) readInput(text);
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 300, `took ${Math.round(elapsed)} ms`);
});

test('site-only address drops everything personal', () => {
  assert.equal(siteOnly(link('https://me:pw@evil.com:8443/reset?token=abc#x')), 'https://evil.com:8443/');
  assert.equal(siteOnly(link('http://[2001:db8::1]:81/x')), 'http://[2001:db8::1]:81/');
});
