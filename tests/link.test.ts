import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readInput, siteOnly, type Link } from '../src/core/link.ts';

function link(input: string): Link {
  const result = readInput(input);
  assert.equal(result.kind, 'link', `${input} → ${result.kind}`);
  return (result as { link: Link }).link;
}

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

test('lists every link in a message', () => {
  const result = readInput('First https://a-site.com then b-site.com/x and https://a-site.com again');
  assert.equal(result.kind, 'link');
  assert.deepEqual((result as { others: string[] }).others, ['https://b-site.com/x']);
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

test('counts and removes characters nobody can see', () => {
  const dirty = link('https://exa\u200bmple.com/\u202egpj.exe');
  assert.equal(dirty.hiddenCharacters, 2);
  assert.equal(dirty.host, 'example.com');
});

test('survives very long and hostile input quickly', () => {
  const started = performance.now();
  for (const text of ['a.'.repeat(200_000), 'https://' + 'a'.repeat(300_000), '('.repeat(50_000) + ')'.repeat(50_000), 'a-'.repeat(50_000) + '.com', 'x@'.repeat(50_000), ('a'.repeat(60) + '.').repeat(3000) + ' x']) readInput(text);
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 300, `took ${Math.round(elapsed)} ms`);
});

test('site-only address drops everything personal', () => {
  assert.equal(siteOnly(link('https://me:pw@evil.com:8443/reset?token=abc#x')), 'https://evil.com:8443/');
  assert.equal(siteOnly(link('http://[2001:db8::1]:81/x')), 'http://[2001:db8::1]:81/');
});
