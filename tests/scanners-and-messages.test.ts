import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLink } from '../src/core/link.ts';
import { SCANNERS, scannerAddress } from '../src/core/scanners.ts';
import { MESSAGES, pickLanguage, pieces, plain } from '../src/i18n/index.ts';

const byId = (id: string) => SCANNERS.find((scanner) => scanner.id === id)!;

test('hands the link over unharmed', () => {
  const link = parseLink('https://evil.com/a?b=1&c=é#x')!;
  assert.equal(new URL(scannerAddress(byId('google'), link)).searchParams.get('url'), link.href);
  assert.equal(new URL(scannerAddress(byId('norton'), link)).searchParams.get('url'), link.href);
  const path = new URL(scannerAddress(byId('virustotal'), link)).pathname;
  assert.equal(decodeURIComponent(decodeURIComponent(path.replace('/gui/search/', ''))), link.href);
  assert.equal(scannerAddress(byId('urlscan'), link), 'https://urlscan.io/domain/evil.com');
});

test('sends lookalike sites by their real spelling', () => {
  const link = parseLink('https://\u0430mazon.com')!;
  for (const scanner of SCANNERS) assert.match(decodeURIComponent(decodeURIComponent(scannerAddress(scanner, link))), /xn--mazon-3ve\.com/);
});

test('never passes on a login, and can leave out everything but the site', () => {
  const link = parseLink('https://user:secret@evil.com/reset?token=abc')!;
  for (const scanner of SCANNERS) {
    assert.doesNotMatch(scannerAddress(scanner, link), /secret/);
    assert.doesNotMatch(scannerAddress(scanner, link, true), /secret|token|abc/);
  }
});

test('a login inside an inner link is not passed on either', () => {
  for (const input of ['https://a.com/go?u=https://me:secret@b.com/x', 'https://a.com/go?u=https%3A%2F%2Fme%3Asecret%40b.com%2Fx', 'https://a.com/go?u=//me:secret@b.com/x',
    'https://a.com/go?u=https%253A%252F%252Fme%253Asecret%2540b.com%252Fx', 'https://a.com/go/https:/me:secret@b.com/x', 'https://a.com/go?u=https://me:p@secret@b.com/x']) {
    const sent = decodeURIComponent(scannerAddress(byId('google'), parseLink(input)!));
    assert.doesNotMatch(sent, /secret/, input);
    assert.match(decodeURIComponent(decodeURIComponent(sent)), /\/b\.com\/x/, input);
  }
});

test('an @ that is not part of a login changes nothing in what a scanner receives', () => {
  for (const input of ['https://a.com/?u=https://b.com/&e=x@y.com', 'https://www.google.com/url?q=https://evil.top%5C@www.cgd.pt/', 'https://api.whatsapp.com/send?text=https://evil.top%20fale%20com%20ana@y.com',
    'https://api.whatsapp.com/send?text=https://evil.top+fale+com+ana@y.com', 'https://a.com/?u=https%253A%252F%252Fevil.top%255C%2540www.cgd.pt']) {
    assert.equal(new URL(scannerAddress(byId('google'), parseLink(input)!)).searchParams.get('url'), input);
  }
});

test('a hostile link cannot change which scanner opens', () => {
  for (const input of ['https://evil.com/../../x', 'https://evil.com/%2e%2e/?a=b&url=https://x.com#frag', 'https://evil.com/"><script>']) {
    const link = parseLink(input)!;
    for (const scanner of SCANNERS) assert.equal(new URL(scannerAddress(scanner, link)).hostname, new URL(scannerAddress(scanner, parseLink('https://a.com')!)).hostname);
  }
});

test('every language has the same messages and placeholders', () => {
  const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
  for (const [language, messages] of Object.entries(MESSAGES)) {
    for (const key of Object.keys(MESSAGES.en) as (keyof typeof MESSAGES.en)[]) {
      assert.ok(messages[key]?.trim(), `${language}: ${key} is missing`);
      assert.deepEqual(placeholders(messages[key]), placeholders(MESSAGES.en[key]), `${language}: ${key}`);
    }
    assert.ok(messages['ext.description'].length <= 132, `${language}: store description is too long`);
    assert.ok(messages['ext.name'].length <= 45, `${language}: extension name is too long`);
  }
});

test('never gives a verdict, in any language', () => {
  const verdict = { en: /\b(?:is|are|looks?) (?:not |un)?(?:safe|dangerous|malicious|trustworthy)\b/i, pt: /\b(?:é|são|está|parece) (?:um site )?(?:não )?(?:segur[oa]|perigos[oa]|malicios[oa]|fiável)s?\b/i };
  for (const [language, messages] of Object.entries(MESSAGES)) {
    for (const [key, text] of Object.entries(messages)) {
      if (!['app.name', 'ext.name', 'android.share'].includes(key)) assert.doesNotMatch(text, verdict[language as 'en' | 'pt'], `${language}: ${key}`);
    }
  }
});

test('language and text helpers', () => {
  assert.equal(pickLanguage(['pt-BR', 'en']), 'pt');
  assert.equal(pickLanguage(['fr', 'pt-PT']), 'pt');
  assert.equal(pickLanguage(['constructor', 'de']), 'en');
  assert.deepEqual(pieces('Go to {real}.', { real: '{x}' }), ['Go to ', { name: 'real', value: '{x}' }, '.']);
  assert.equal(plain('{a}{b}', { a: '1' }), '1{b}');
});
