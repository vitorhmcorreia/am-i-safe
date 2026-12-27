/**
 * Loads the extension into a real Firefox through its remote-control port (Marionette), because Playwright can't
 * install Firefox extensions. Uses a throwaway profile. Skipped when Firefox isn't installed.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect, type Socket } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { DIST, FAKE } from './helpers.ts';

const FIREFOX = process.env.FIREFOX ?? 'firefox';
const version = (() => {
  try {
    return execFileSync(FIREFOX, ['--version'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
})();
const PORT = 28_000 + Math.floor(Math.random() * 1000);

let firefox: ChildProcess;
let socket: Socket;
let profile: string;
let buffer = Buffer.alloc(0);
const waiting = new Map<number, (reply: [number, number, { message?: string } | null, any]) => void>();
let last = 0;

function command<T = any>(name: string, params: object = {}): Promise<T> {
  if (socket.destroyed) return Promise.reject(new Error(`${name}: Firefox has closed`));
  const id = ++last;
  const body = JSON.stringify([0, id, name, params]);
  return new Promise((resolve, reject) => {
    waiting.set(id, ([, , error, result]) => (error ? reject(new Error(`${name}: ${error.message}`)) : resolve(result)));
    socket.write(`${Buffer.byteLength(body)}:${body}`);
  });
}

const run = async <T>(script: string, ...args: unknown[]): Promise<T> => (await command('WebDriver:ExecuteScript', { script, args })).value as T;

before(async () => {
  if (!version) return;
  // Firefox installed as a snap can't read /tmp, only the home folder.
  profile = mkdtempSync(join(process.env.CI ? tmpdir() : homedir(), 'amisafe-firefox-'));
  writeFileSync(join(profile, 'user.js'), `user_pref("marionette.port", ${PORT});\nuser_pref("datareporting.policy.dataSubmissionEnabled", false);\nuser_pref("app.normandy.enabled", false);\n`);
  firefox = spawn(FIREFOX, ['-headless', '-marionette', '-no-remote', '-profile', profile], { stdio: 'ignore', env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' } });
  for (let attempt = 0; ; attempt++) {
    try {
      socket = await new Promise<Socket>((resolve, reject) => {
        const candidate = connect(PORT, '127.0.0.1', () => resolve(candidate)).once('error', reject);
      });
      break;
    } catch (error) {
      if (attempt > 80) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  socket.on('data', (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (let colon = buffer.indexOf(':'); colon > 0; colon = buffer.indexOf(':')) {
      const length = Number(buffer.subarray(0, colon).toString());
      if (buffer.length < colon + 1 + length) return;
      const message = JSON.parse(buffer.subarray(colon + 1, colon + 1 + length).toString());
      buffer = buffer.subarray(colon + 1 + length);
      if (Array.isArray(message)) waiting.get(message[1])?.(message as never);
    }
  });
  // If Firefox dies, fail what still waits for an answer: the test would hang, and never reach the cleanup below.
  socket.on('close', () => {
    for (const answer of waiting.values()) answer([1, 0, { message: 'Firefox has closed' }, null]);
  });
  await command('WebDriver:NewSession', {});
  await command('Addon:Install', { path: join(DIST, 'extension-firefox'), temporary: true });
});
after(async () => {
  socket?.destroy();
  // Firefox still changes its profile while it closes, and rmSync then stops halfway without an error. So wait until it has ended.
  if (firefox && firefox.exitCode === null && firefox.signalCode === null) {
    const ended = once(firefox, 'exit');
    const force = setTimeout(() => firefox.kill('SIGKILL'), 10_000);
    firefox.kill();
    await ended;
    clearTimeout(force);
  }
  if (profile) rmSync(profile, { recursive: true, force: true });
});

test('Firefox: installs with its menu permission and shows the report', { skip: version ? false : 'Firefox is not installed' }, async () => {
  await command('Marionette:SetContext', { value: 'chrome' });
  const found = await run<{ host: string; menus: string[] }>(`
    const policy = WebExtensionPolicy.getByID('am-i-safe@vitorhmcorreia.github.io');
    return { host: policy.mozExtensionHostname, menus: policy.permissions };`);
  assert.ok(found.menus.includes('contextMenus'));
  await command('Marionette:SetContext', { value: 'content' });
  await command('WebDriver:Navigate', { url: `moz-extension://${found.host}/popup.html` });
  const [popup] = (await command<string[]>('WebDriver:GetWindowHandles')) as string[];
  // A copied link pasted into the popup goes the same way as one from the menu: through the background script.
  // A real clipboard and real keys, because Firefox gives scripted paste events no data.
  await command('Marionette:SetContext', { value: 'chrome' });
  await run(`
    const piece = Cc['@mozilla.org/widget/transferable;1'].createInstance(Ci.nsITransferable);
    piece.init(null);
    for (const [type, data] of [['text/html', '<a href="' + arguments[0] + '">www.amazon.com</a>'], ['text/plain', 'www.amazon.com']]) {
      const text = Cc['@mozilla.org/supports-string;1'].createInstance(Ci.nsISupportsString);
      text.data = data;
      piece.addDataFlavor(type);
      piece.setTransferData(type, text);
    }
    Services.clipboard.setData(piece, null, Ci.nsIClipboard.kGlobalClipboard);`, FAKE);
  await command('Marionette:SetContext', { value: 'content' });
  const box = (await command('WebDriver:FindElement', { using: 'css selector', value: '#link' })).value as Record<string, string>;
  const modifier = process.platform === 'darwin' ? '\uE03D' : '\uE009';
  await command('WebDriver:ElementSendKeys', { id: Object.values(box)[0], text: `${modifier}v` });
  let report: string | undefined;
  for (let attempt = 0; attempt < 40 && !report; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    report = ((await command('WebDriver:GetWindowHandles')) as string[]).find((handle) => handle !== popup);
  }
  assert.ok(report, 'the report opens in a new tab');
  await command('WebDriver:SwitchToWindow', { handle: report });
  for (let attempt = 0; attempt < 40 && !(await run<boolean>(`return Boolean(document.querySelector('.plate'))`)); attempt++) await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(await run<string>(`return location.hash`), '');
  const plate = await run<string>(`return document.querySelector('.plate').innerText`);
  assert.match(plate, /not amazon\.com[\s\S]*xn--mazon-3ve\.com/);
  assert.deepEqual(await run(`return [...document.querySelectorAll('[data-fact]')].map((node) => node.dataset.fact)`), ['text-mismatch', 'reads-like']);
});
