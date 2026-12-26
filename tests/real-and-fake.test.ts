import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findImitation } from '../src/core/imitation.ts';
import { parseLink } from '../src/core/link.ts';
import { observe } from '../src/core/observe.ts';

const words = (text: string) => text.trim().split(/\s+/);
const looks = (address: string) => observe(parseLink(address)!).observations.filter((item) => item.level === 'look').map((item) => item.id);

/** Patterns seen in real scams, most with invented names. Each must be noticed. */
const FAKE = words(`
  \u0430mazon.com paypa1.com arnazon.com g00gle.com micros0ft.com paypai.com netf1ix.com
  booking.com-confirm.top booking.com-reserva1234.info chase.com-verify.top amazon.com.evil.ru login.microsoftonline.com.evil.com cgd-pt.evil.top
  office365-login.com outlook-login.com wise-login.com ups-delivery.top telegram-web.org appleid-verify.com applesupport.top secureamazonlogin.com faceb00k-login.com
  mbwaypagamento.com cttencomendas.com ctt-entrega.top dhlexpress.top portal-financas.com financas-gov.pt at-gov.pt segsocial-pt.com sns24-pt.com
  meo-fatura.com nos-fatura.top bpi-net.com aple.com gmial.com amazn-login.com amzaon.com`);

/** Real sites that resemble a well-known name, contain one, or belong to its owner. None may be called an imitation. */
const REAL = words(`
  appie.nl \u00fcber.de \u00fcber-uns.de apple-tree.com amazonas.am.gov.br unicloud.pt correios.com.br minted.com cloud.com paypay.ne.jp revolt.tv finance.si revolution.com
  amazonses.com aboutamazon.com githubstatus.com googlemail.com zalando-lounge.pt google.com.hk google.com.br cloud.microsoft hotel-booking.com pineapple.com
  www.tax.service.gov.uk edu.withgoogle.com fonts.googleapis.com hotel.uk.com loja.br.com seg-social.es portugal.gov.pt
  www.cgd.pt www.ctt.pt www.nos.pt www.meo.pt www.sns24.gov.pt www.portaldasfinancas.gov.pt www.publico.pt www.worten.pt nosdiario.gal
  \u043c\u043e\u0441\u043a\u0432\u0430.\u0440\u0444 \u0430\u0432\u0442\u043e.\u0440\u0444 \u043a\u043e\u0442.\u0440\u0444 it-\u043a\u043e\u043c\u043f\u0430\u043d\u0438\u044f.\u0440\u0444`);

test('notices imitations', () => {
  for (const address of FAKE) assert.ok(looks(address).length, address);
});

test('leaves real sites alone', () => {
  for (const address of REAL) assert.deepEqual(looks(address), [], address);
});

test('"This is not X" is said only when the characters really were exchanged', () => {
  for (const address of [...REAL, 'aple.com', 'apple-login.com', 'amzaon.com', 'amazon.top', 'finan\u00e7as.gov.pt', 'finan\u00e7as.pt', 'seguran\u00e7a-social.pt']) assert.notEqual(findImitation(parseLink(address)!)?.id, 'reads-like', address);
});

test('accents and short names do not hide a borrowed name', () => {
  const found = (address: string) => findImitation(parseLink(address)!);
  for (const [address, brand] of [['finan\u00e7as.top', 'portaldasfinancas.gov.pt'], ['mill\u00e9nium.top', 'millenniumbcp.pt'], ['seguran\u00e7a-social.pt', 'seg-social.pt'], ['bpi.top', 'bancobpi.pt'], ['bcp.top', 'millenniumbcp.pt']]) {
    assert.equal(found(address!)?.id, 'brand-in-name', address);
    assert.equal(found(address!)?.brand, brand, address);
  }
  for (const address of ['finan\u00e7as.gov.pt', 'portaldasfinan\u00e7as.gov.pt']) assert.equal(found(address), null, `${address}: only the state gives out .gov.pt`);
});

test('the very same name is not called "almost the same spelling"', () => {
  for (const address of ['mbway.top', 'viaverde.top', 'seg-social.com', 'millenniumbcp.top', 'segsocial.pt']) {
    const found = findImitation(parseLink(address)!);
    assert.ok(found && found.id !== 'one-letter-off', `${address}: ${found?.id}`);
  }
});

test('only services open to everyone are called open', () => {
  const open = (address: string) => observe(parseLink(address)!).observations.some((item) => item.id === 'open-hosting');
  for (const address of words('x.github.io x.wordpress.com x.weebly.com x.blogs.sapo.pt x.typeform.com x.pages.dev')) assert.ok(open(address), address);
  for (const address of words('www.tax.service.gov.uk wordpress.com www.wordpress.com fonts.googleapis.com hotel.uk.com')) assert.ok(!open(address), address);
});
