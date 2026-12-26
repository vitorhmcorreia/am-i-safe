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
  for (const text of ['2.99', '26.12.2026', 'pague 24.99 hoje', 'evil,com', '3232235777/x']) assert.equal(readInput(text).kind, 'not-a-link', text);
  assert.equal(link('open 93.184.216.34/a now').host, '93.184.216.34');
});

test('a link with capitals is listed, and a missing space is marked', () => {
  const bank = 'https://www.cgd.pt/';
  for (const [text, href] of [['Cgd-Reativar.Top/x', 'https://cgd-reativar.top/x'], ['Seguro-Conta.Info/login', 'https://seguro-conta.info/login'], ['Evilbank.Top', 'https://evilbank.top/']]) {
    const found = links(`A sua conta em www.cgd.pt foi suspensa. Reative em ${text}`);
    assert.deepEqual(found.map((item) => item.href).sort(), [bank, href!].sort(), text);
    assert.ok(!found.some((item) => item.doubt), text);
  }
  const found = links('A encomenda foi retida.Se nao pagar: https://ctt-entrega.top/x');
  assert.deepEqual(found.map((item) => [item.href, Boolean(item.doubt)]), [['https://ctt-entrega.top/x', false], ['https://retida.se/', true]], 'a missing space is listed last, and marked');
});

test('finds an address whatever it is glued to', () => {
  const bank = 'https://www.cgd.pt/';
  const glued: [string, string][] = [
    ['👉evil.top/x', 'https://evil.top/x'], ['➡️evil.top', 'https://evil.top/'], ['•evil.top', 'https://evil.top/'], ['evil.top👈', 'https://evil.top/'], ['evil.top/x→', 'https://evil.top/x'],
    ['evil.top—clique', 'https://evil.top/'], ['evil.top:clique', 'https://evil.top/'], ['-evil.top', 'https://evil.top/'], ['#evil.top', 'https://evil.top/'], ['l\'evil.top', 'https://evil.top/'],
    ['‘evil.top/x’', 'https://evil.top/x'], ['(evil.top/x)clique', 'https://evil.top/x'], ['//evil.top/x', 'https://evil.top/x'], ['http:evil.top', 'http://evil.top/'], ['evil。top', 'https://evil.top/'],
    ['1.a.b.c.d.e.f.g.h.i.j.k.evil.top', 'https://1.a.b.c.d.e.f.g.h.i.j.k.evil.top/'], [`evil.top/${'a'.repeat(2100)}`, `https://evil.top/${'a'.repeat(2100)}`],
  ];
  for (const [text, href] of glued) assert.deepEqual(links(`A sua conta em www.cgd.pt foi suspensa. Entre em ${text} agora`).map((item) => item.href).sort(), [bank, href].sort(), text);
});

test('after https:// the site is what the browser says it is', () => {
  const same = ['https://www.cgd.pt\u24E7.top/login', 'https://www.cgd.pt\u2120.com/a', 'https://\u24D4vil.top/a', 'https://\u24D4\u24E5\u24D8\u24DB.top/x', 'https://evil.top./login?x=1', 'https://evil.top:/login?x=1', 'https://evil.top:0000443/login',
    'https://evil.top.:8080/a', 'https://a@b@evil.top/x', 'https://a@b@localhost:8080/x', 'https://www.cgd.pt,x@evil.top/', 'https://loja.pt/ofertas-10€', 'https://pt.wikipedia.org/wiki/Preço_em_€', 'https://x.pt/ola😀', 'https://x.pt/?q=ola😀', 'https://x.pt/marca™', 'https://x.pt/a°', 'https://evil%2etop/x'];
  for (const text of same) assert.deepEqual(links(text).map((item) => item.href), [new URL(text).href], text);
  for (const text of same.slice(0, 13)) assert.deepEqual(links(`Entre em ${text} agora`).map((item) => item.href), [new URL(text).href], `${text} in a sentence`);
  for (const [text, href] of [['evil.top./login', 'https://evil.top./login'], ['evil.top:/login', 'https://evil.top/login'], ['\u24D4\u24E5\u24D8\u24DB.top/x', 'https://evil.top/x'], ['Conhece evil.top?', 'https://evil.top/'], ['https://loja.pt/a€ hoje', 'https://loja.pt/a%E2%82%AC']]) assert.equal(link(text!).href, href, text);
});

test('a symbol inside a site\'s name never leaves a report about the first half alone', () => {
  for (const [text, href] of [['www.cgd.pt\u2460.top/login', 'https://www.cgd.pt1.top/login'], ['www.cgd.pt\u2120.com/a', 'https://www.cgd.ptsm.com/a'], ['www.cgd.pt\u338F.top', 'https://www.cgd.ptkg.top/'], ['evil\u2460.top/x', 'https://evil1.top/x']]) {
    for (const input of [text!, `Entre em ${text} agora`]) assert.deepEqual(links(input).map((item) => item.href), [href], input);
  }
  for (const text of ['https://www.cgd.pt❤x.ws/login', 'https://www.cgd.pt·x.top/login', 'https://www.cgd.pt👉.top/login']) {
    const result = readInput(`Entre em ${text} agora`);
    assert.ok(result.kind === 'links' && result.unread?.includes(text), text);
  }
  for (const text of ['(ver https://www.cgd.pt).Obrigado', 'https://www.cgd.pt—clique', 'https://www.cgd.pt…']) {
    const result = readInput(`Mais: ${text}`);
    assert.ok(result.kind === 'links' && !result.unread && result.links[0]!.href === 'https://www.cgd.pt/', text);
  }
});

test('the next word can be glued to an address too', () => {
  for (const text of ['evil.top.Caso contrario perde', 'evil.top-clique', 'evil.top_clique', 'evil.topClique', '1\uFE0F\u20E3evil.top', '\u2460evil.top']) {
    assert.deepEqual(links(`A conta em www.cgd.pt foi suspensa. Entre em ${text}`).map((item) => [item.href, item.hidden]), [['https://www.cgd.pt/', undefined], ['https://evil.top/', undefined]], text);
  }
  for (const text of ['evil.top.Caso contrario', 'evil.top.Obrigado.Equipa CTT', 'evil.top-Obrigado', 'evil.topClique']) {
    assert.deepEqual(links(`Regularize em ${text}`).map((item) => item.href), ['https://evil.top/'], text);
    assert.equal(links(`Regularize em https://${text}`)[0]!.href, 'https://evil.top/', `https://${text}`);
  }
  assert.deepEqual(links('Entre em https://evil.top.Se nao pagar').map((item) => item.href), ['https://evil.top/', 'https://evil.top.se/']);
  for (const text of ['CTT-taxa.top.Se nao pagar', 'https://CTT-taxa.top.Se nao pagar', 'CTT-TAXA.TOP.Se nao pagar', 'ctt-taxa.top.SE NAO PAGAR', 'Ctt-Taxa.Top.Se nao pagar', 'https://Ctt-Taxa.Top.Se nao pagar', 'CTT-TAXA.TOP.SE NAO PAGAR']) {
    assert.deepEqual(links(`Regularize em ${text}`).map((item) => item.href), ['https://ctt-taxa.top/', 'https://ctt-taxa.top.se/'], text);
  }
  assert.deepEqual(links('Go to evil.com.Do not wait').map((item) => item.href), ['https://evil.com/', 'https://evil.com.do/'], 'com.do is an ending too');
  for (const text of ['WWW.GOOGLE.COM', 'Www.Google.Com', 'Www.Cgd.Pt', 'LOJA.COM.BR']) assert.equal(link(`Entre em ${text} hoje`).host, text.toLowerCase());
  for (const text of ['WWW.AMAZON.CO.UK', 'Www.Amazon.Co.Uk']) assert.equal(link(`Entre em ${text} hoje`).host, 'www.amazon.co.uk', text);
  for (const host of ['jira.company.local', 'app.dev.internal', 'wiki.team.corp', 'grafana.example.com.internal']) {
    assert.equal(link(`Veja https://${host} agora`).host, host, 'a machine at work is not the public site it resembles');
    assert.equal(readInput(`Veja ${host} agora`).kind, 'not-a-link', host);
  }
  assert.ok(links('Veja https://bank.pt.evil.newending agora').some((item) => item.href === 'https://bank.pt.evil.newending/'), 'what was written is always listed');
  assert.equal(link('https://nas.home-lan').href, 'https://nas.home-lan/', 'a machine at home keeps its name');
  assert.equal(links('Entre em cgd-seguro.Top hoje')[0]!.doubt, undefined, 'a hyphen is no missing space');
  assert.deepEqual(links('Entre em evil.top.Se nao pagar').map((item) => [item.href, item.doubt]), [['https://evil.top/', undefined], ['https://evil.top.se/', 'sentences']]);
});

test('two addresses in one word are both listed', () => {
  const cases: [string, string[]][] = [
    ['evil.top(https://bank.pt)', ['https://bank.pt/', 'https://evil.top/']],
    ['https://bank.pt,evil.top/x', ['https://bank.pt/', 'https://evil.top/x']],
    ['https://bank.pt/a,evil.top/x', ['https://bank.pt/a,evil.top/x', 'https://evil.top/x']],
    ['https://bank.pt/a👉evil.top/x', ['https://bank.pt/a%F0%9F%91%89evil.top/x', 'https://evil.top/x']],
    ['https://bank.pthttps://evil.top/x', ['https://bank.pt/', 'https://evil.top/x']],
    ['https://bank.pt/ahttps://evil.top/x', ['https://bank.pt/ahttps://evil.top/x', 'https://evil.top/x']],
    ['wa.me/?text=veja+https://evil.top/x', ['https://evil.top/x', 'https://wa.me/?text=veja+https://evil.top/x']],
    ['https://google.com/a_https://evil.top/x', ['https://google.com/a_https://evil.top/x', 'https://evil.top/x']],
    ['https://google.com/?a=1?b=https://evil.top/x', ['https://google.com/?a=1?b=https://evil.top/x', 'https://evil.top/x']],
    ['https://google.com/?q=%22https://evil.top/x', ['https://google.com/?q=%22https://evil.top/x', 'https://evil.top/x']],
    ['https://google.com/#/https://evil.top/x', ['https://google.com/#/https://evil.top/x', 'https://evil.top/x']],
    ['bank.pt/?to=https://evil.top/x', ['https://bank.pt/?to=https://evil.top/x']],
  ];
  for (const [text, expected] of cases) for (const input of [text, `Entre em ${text} agora`]) assert.deepEqual(links(input).map((item) => item.href), expected, input);
});

test('a site name before an @ is a decoy, a person\'s is an email address', () => {
  assert.equal(link('Entre em bank.pt@evil.top/login agora').site, 'evil.top');
  assert.equal(link('Entre em www.cgd.pt@evil.top agora').site, 'evil.top');
  for (const text of ['seguro@evil.top?id=1', 'seguro@evil.top:8080', 'conta@evil.top/x@y', 'seguro@evil.top/ana@cgd.pt']) assert.equal(link(`Entre em ${text} agora`).site, 'evil.top', text);
  assert.equal(link('amazon.com@evil.ru').site, 'evil.ru');
  assert.equal(readInput('Escreva para joao.pt@gmail.com hoje').kind, 'email');
  assert.deepEqual(links('Fale com ana@evil.top ou entre em www.cgd.pt').map((item) => item.href), ['https://www.cgd.pt/']);
  assert.deepEqual(links('Siga @loja.pt e veja bank.pt').map((item) => [item.href, item.doubt]), [['https://bank.pt/', undefined], ['https://loja.pt/', 'account']]);
});

test('reads the links of chat apps, with the text people see', () => {
  for (const address of ['evil.top/x', '//evil.top/x', 'https://evil.top/x']) {
    assert.deepEqual(links(`Veja www.cgd.pt ou [Clique aqui](${address}) já`).map((item) => [item.href, item.text]).sort(), [['https://evil.top/x', 'Clique aqui'], ['https://www.cgd.pt/', undefined]], address);
  }
});

test('says so when something looks like a link and cannot be read', () => {
  const unread = (text: string) => { const result = readInput(text); return result.kind === 'links' ? result.unread : result.kind === 'unreadable' ? [result.text] : undefined; };
  for (const text of ['www.evil.xyzzy', 'evil.xyzzy/login', 'https://ev*il.xyzzy/', 'https://ev*il.top/x', 'www.ev*il.top/x', 'i❤.ws', 'https://i❤.ws/x']) {
    assert.deepEqual(unread(`Entre em www.cgd.pt ou ${text} agora`), [text], text);
    assert.deepEqual(unread(text), [text], text);
  }
  const many = readInput('www.cgd.pt www.a.zzzz www.b.zzzz www.c.zzzz https://ev*il.zzzz/pagar');
  assert.ok(many.kind === 'links' && many.unread?.length === 3 && many.unreadMore === 1, 'says how many more there are');
  assert.ok(unread('https://www.cgd.pt👉.top/login')?.length, 'the name goes on after the odd character');
  for (const text of ['https://…', 'Exmo. Sr. Dr. João, e.g. isto', 'custa 2.99€/mês e/ou 5€.', 'https://www.cgd.pt', 'http://localhost:3000/x']) assert.equal(unread(text), undefined, text);
});

test('a missing space is marked for any ending, and only when a sentence follows', () => {
  for (const text of ['suspensa.Com isto perde', 'waiting.Click here', 'retida.Se nao pagar']) assert.equal(links(text)[0]!.doubt, 'sentences', text);
  for (const text of ['Entre em suspensa.Com', 'suspensa.com isto', '👉suspensa.Com isto', 'suspensa.Com/x isto', 'https://suspensa.Com isto']) assert.equal(links(text)[0]!.doubt, undefined, text);
});

test('a link written out properly once is never called doubtful', () => {
  assert.deepEqual(links('Banco.Pt escreve. Entre em https://banco.pt/').map((item) => [item.href, item.explicit, Boolean(item.doubt)]), [['https://banco.pt/', true, false]]);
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
  // A pattern whose halves accept the same character doubles its time with each one; 40 of them would never end.
  for (const char of ['\u20E3', '\u2460', '\u2122', '❤', '·', '\uFE0F', '\u0301', '-', '_', '.', '@', '%20', '…', '—']) for (const [before, after] of [['a', ''], ['a.pt', '.'], ['https://a.pt', '.x'], ['a.pt/', '=']]) {
    const start = performance.now();
    readInput(`www.cgd.pt ${before}${char.repeat(40)}${after}`);
    assert.ok(performance.now() - start < 200, `${before} ${char}`);
  }
  // One long run of the same character: a pattern such as /-+$/ starts again at each one.
  for (const char of ['-', '_', '\u200B', '\u00AD', '.', ' ', '\u20E3', '❤', '(', '@', ':', '/', '%', ',']) for (const [before, after] of [['a', 'b.pt'], ['https://a.pt', '.x/y'], ['a.pt/', 'x']]) {
    const start = performance.now();
    readInput(`www.cgd.pt ${before}${char.repeat(100_000)}${after}`);
    const took = performance.now() - start;
    assert.ok(took < 1000, `${before} ${JSON.stringify(char)} took ${Math.round(took)} ms`);
  }
  // Each would take minutes if the time grew with the square of the length.
  for (const piece of ['a/', 'a@', 'a:', 'https:', 'https://', 'https:a,', 'a.zz/', 'a.zz@', '(a.pt/x)', '[a](', '[a](b.pt)', 'a.pt/,', ',a.pt/x', '👉a.pt', 'https://a.pt/x', '\u200ba.pt ', 'a\u2460.a', 'a.pt.A', 'https://a\u2460.a', '?a=https://a.pt/', `a${'\u20E3'.repeat(19)}`, 'www.', '❤.a']) {
    const start = performance.now();
    readInput(piece.repeat(Math.floor(100_000 / piece.length)));
    const took = performance.now() - start;
    assert.ok(took < 1000, `${piece} took ${Math.round(took)} ms`);
  }
});

test('site-only address drops everything personal', () => {
  assert.equal(siteOnly(link('https://me:pw@evil.com:8443/reset?token=abc#x')), 'https://evil.com:8443/');
  assert.equal(siteOnly(link('http://[2001:db8::1]:81/x')), 'http://[2001:db8::1]:81/');
});
