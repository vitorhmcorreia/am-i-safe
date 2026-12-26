/**
 * Drives the debug build on a connected phone or emulator:  npm run test:device   (DEVICE=<serial> picks one of several)
 *
 * Needs the debug build installed, because only that one lets a computer look inside its web view.
 * Nothing on a phone is changed; pages opened in the browser use example.com. On an emulator, one test makes the app the default browser for a moment.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const PACKAGE = 'io.github.vitorhmcorreia.amisafe.debug';
const ACTIVITY = `${PACKAGE}/io.github.vitorhmcorreia.amisafe`;
const ADB = `${process.env.ANDROID_HOME ?? `${process.env.HOME}/Android/Sdk`}/platform-tools/adb`;
const serial = process.env.DEVICE;
const adb = (...args: string[]) => execFileSync(ADB, [...(serial ? ['-s', serial] : []), ...args], { encoding: 'utf8' }).trim();
const shell = (command: string) => adb('shell', command);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const PORT = 9300 + Math.floor(Math.random() * 500);
const FAKE = 'https://xn--mazon-3ve.com/gift';

/** Speaks the debugging protocol directly: Playwright refuses web views older than itself, and those matter most here. */
class View {
  readonly #socket: WebSocket;
  #last = 0;
  private constructor(socket: WebSocket) {
    this.#socket = socket;
  }
  static async connect(address: string): Promise<View> {
    const socket = new WebSocket(address);
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = reject;
    });
    return new View(socket);
  }
  run<T>(expression: string): Promise<T> {
    const id = ++this.#last;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`No answer to ${expression}`)), 5000);
      const listen = (event: MessageEvent) => {
        const message = JSON.parse(String(event.data));
        if (message.id !== id) return;
        clearTimeout(timer);
        this.#socket.removeEventListener('message', listen);
        if (message.result?.exceptionDetails) reject(new Error(message.result.exceptionDetails.exception?.description ?? expression));
        else resolve(message.result?.result?.value as T);
      };
      this.#socket.addEventListener('message', listen);
      this.#socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true, userGesture: true } }));
    });
  }
  text(selector: string): Promise<string> {
    return this.run(`document.querySelector(${JSON.stringify(selector)}).innerText`);
  }
  click(selector: string): Promise<void> {
    return this.run(`void document.querySelector(${JSON.stringify(selector)}).click()`);
  }
  async until(condition: string): Promise<void> {
    for (let attempt = 0; attempt < 30; attempt++) {
      if (await this.run<boolean>(`Boolean(${condition})`)) return;
      await sleep(150);
    }
    throw new Error(`Never happened: ${condition}`);
  }
  close(): void {
    this.#socket.close();
  }
}

let view: View | undefined;

/** Connects to the app's web view once it shows the given element. */
async function page(ready: string): Promise<View> {
  view?.close();
  for (let attempt = 0; attempt < 40; attempt++) {
    await sleep(300);
    try {
      const pid = shell(`pidof ${PACKAGE}`).split(' ')[0];
      adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
      const targets = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()) as { webSocketDebuggerUrl: string }[];
      view = await View.connect(targets[0]!.webSocketDebuggerUrl);
      if (await view.run<boolean>(`Boolean(document.querySelector(${JSON.stringify(ready)}))`)) return view;
      view.close();
    } catch {
      // The app or its web view is still starting.
    }
  }
  throw new Error(`The app never showed ${ready}`);
}

const start = (args: string) => {
  shell('logcat -c');
  shell(`am force-stop ${PACKAGE}`);
  startAgain(args);
};
/** As another app would, while this one may still be showing the last message. */
const startAgain = (args: string) => shell(`am start -W ${args}`);
const share = (text: string) => `-a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '${text}' -n ${ACTIVITY}.MainActivity`;
const tap = (link: string) => `-a android.intent.action.VIEW -d '${link}' -n ${ACTIVITY}.OpenLink`;
const shows = (site: string) => `[...document.querySelectorAll('.address')].some((node) => node.innerText === '${site}')`;
const inFront = () => shell('dumpsys activity activities').match(/(?:ResumedActivity|mFocusedActivity)[^\n]*? ([\w.]+)\//)?.[1] ?? '';
/** With two browsers and no default, the app asks once which one to use. Answers with the first. */
function answerWhichBrowser(): void {
  const screen = shell('uiautomator dump /data/local/tmp/amisafe.xml >/dev/null 2>&1; cat /data/local/tmp/amisafe.xml; rm -f /data/local/tmp/amisafe.xml');
  const item = /resource-id="android:id\/text1"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(screen);
  if (!item) return;
  const [left, top, right, bottom] = item.slice(1).map(Number) as [number, number, number, number];
  shell(`input tap ${(left + right) / 2} ${(top + bottom) / 2}`);
}
/** Waits until another app is in front, and says which. */
async function waitToLeave(): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const name = inFront();
    if (name && name !== PACKAGE) return name;
    await sleep(300);
    if (attempt % 5 === 4) answerWhichBrowser();
  }
  return inFront();
}
const browsers = () => [...shell('cmd package query-activities --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d https://example.com/').matchAll(/^\s*([\w.]+)\//gm)].map((match) => match[1]!).filter((name) => !name.includes('amisafe'));
/** Our own apps open web links too, and don't count. Android's log shows only the site of the address that was opened. */
async function assertBrowserOpens(site: string): Promise<void> {
  const names = browsers();
  let front = await waitToLeave();
  // The home screen can show for a moment between two apps.
  for (let attempt = 0; attempt < 10 && !names.includes(front); attempt++) {
    await sleep(300);
    front = inFront();
  }
  const assistant = /START.*setupwizard/.test(shell('logcat -d -s ActivityManager:I ActivityTaskManager:I')) ? "; the link went to Android's setup assistant (see BACKLOG.md), which leaves after that: run the tests again" : '';
  assert.ok(names.includes(front), `${front} is not a browser${assistant}`);
  const opened = shell('logcat -d -s ActivityManager:I ActivityTaskManager:I').split('\n').filter((line) => line.includes('START') && line.includes(`pkg=${front}`));
  assert.ok(opened.some((line) => line.includes(`dat=https://${site}/`)), `the browser was sent elsewhere: ${opened.join('\n') || 'nothing in the log'}`);
}

before(async () => {
  assert.match(shell(`pm path ${PACKAGE}`), /package:/, 'install the debug build first');
  // Some seconds after a start, Android's setup assistant poses as the default browser for a while.
  const isSettling = () => Number.parseFloat(shell('cat /proc/uptime')) < 90 || browsers().some((name) => name.includes('setupwizard'));
  for (let attempt = 0; attempt < 120 && isSettling(); attempt++) await sleep(1000);
});
after(async () => {
  view?.close();
  shell(`am force-stop ${PACKAGE}`);
  adb('forward', '--remove', `tcp:${PORT}`);
});

test('asks for no permissions', () => {
  const requested = shell(`dumpsys package ${PACKAGE}`).match(/requested permissions:([\s\S]*?)(?:install permissions|runtime permissions|User 0)/)?.[1] ?? '';
  assert.doesNotMatch(requested, /android\.permission\./);
});

test('a shared message is searched for its link', async () => {
  start(`-a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Your parcel is waiting https://example.com/pay?id=3 thanks' -n ${ACTIVITY}.MainActivity`);
  const view = await page('.plate');
  assert.match(await view.text('.address'), /^example\.com$/);
});

test('a shared message with formatting shows where its link really goes', async () => {
  const html = '<p>Go to <a href="https://example.com/login">www.mybank.com</a> now</p>';
  start(`-a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Go to www.mybank.com now' --es android.intent.extra.HTML_TEXT '${html}' -n ${ACTIVITY}.MainActivity`);
  const view = await page('.plate');
  assert.match(await view.text('.address'), /^example\.com$/);
  assert.ok(await view.run<boolean>(`Boolean(document.querySelector('[data-fact=text-mismatch]'))`));
});

test('a second message replaces the one on screen', async () => {
  start(share('First https://example.com/pay'));
  const view = await page('.plate');
  startAgain(share('Second https://example.org/pay'));
  await view.until(shows('example.org'));
  startAgain(tap('https://example.net/'));
  await view.until(shows('example.net'));
  startAgain(share('Second https://example.org/pay'));
  await view.until(shows('example.org'));
});

test('a second message without text leaves no old report behind', async () => {
  start(share('First https://example.com/pay'));
  const view = await page('.plate');
  startAgain(`-a android.intent.action.SEND -t text/plain -n ${ACTIVITY}.MainActivity`);
  await view.until(`!document.querySelector('.plate') && document.querySelector('#link-error').innerText`);
});

test('a second message is shown after Android closed the app in the background, and stays', async () => {
  const closeInBackground = async () => {
    shell('input keyevent KEYCODE_HOME');
    // Killed before Android has kept its state, the app would simply start afresh.
    const isStopped = () => new RegExp(`Hist .*${PACKAGE}/[\\s\\S]*?\\bstate=STOPPED`).test(shell('dumpsys activity activities'));
    for (let attempt = 0; attempt < 30 && !isStopped(); attempt++) await sleep(200);
    assert.ok(isStopped());
    shell(`run-as ${PACKAGE} kill -9 $(pidof ${PACKAGE})`);
    await sleep(500);
    assert.equal(shell(`pidof ${PACKAGE} || true`), '');
  };
  start(share('First https://example.com/pay'));
  await page('.plate');
  await closeInBackground();
  startAgain(share('Second https://example.org/pay'));
  await (await page('.plate')).until(shows('example.org'));
  await closeInBackground();
  startAgain(`-a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n ${ACTIVITY}.MainActivity`);
  await (await page('.plate')).until(shows('example.org'));
});

const canChangeDefault = shell('getprop ro.kernel.qemu; getprop ro.boot.qemu').includes('1') && Number(shell('getprop ro.build.version.sdk')) >= 29;
test('a link is shown when the app became the default browser meanwhile', { skip: !canChangeDefault && 'needs an emulator with Android 10 or later' }, async () => {
  const role = 'android.app.role.BROWSER';
  const before = shell(`cmd role get-role-holders ${role}`);
  start(share('First https://example.com/pay'));
  const view = await page('.plate');
  shell('input keyevent KEYCODE_HOME');
  try {
    shell(`cmd role add-role-holder ${role} ${PACKAGE}`);
    const isApplied = () => shell('cmd package resolve-activity --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d https://example.com/').includes(`${PACKAGE}/`);
    for (let attempt = 0; attempt < 30 && !isApplied(); attempt++) await sleep(200);
    assert.ok(isApplied());
    startAgain(tap('https://example.net/'));
    await view.until(shows('example.net'));
    await sleep(1500);
    assert.ok(await view.run<boolean>(shows('example.net')), 'the start page took its place');
  } finally {
    shell(before ? `cmd role add-role-holder ${role} ${before}` : `cmd role remove-role-holder ${role} ${PACKAGE}`);
  }
});

test('coming back through the icon keeps the report', async () => {
  start(share('First https://example.com/pay'));
  const view = await page('.plate');
  shell('input keyevent KEYCODE_HOME');
  startAgain(`-a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n ${ACTIVITY}.MainActivity`);
  await sleep(1000);
  assert.ok(await view.run<boolean>(shows('example.com')));
  assert.equal(inFront(), PACKAGE);
});

test('"Open in browser" also closes the check of a message that came second', async () => {
  start(`-n ${ACTIVITY}.MainActivity`);
  const view = await page('#link');
  startAgain(share('Second https://example.com/pay'));
  await view.until(shows('example.com'));
  await view.click('[data-open]');
  await assertBrowserOpens('example.com');
  // A screen that is closing stays in this list for a while, marked with an "f" after its task number.
  assert.doesNotMatch(shell('dumpsys activity activities'), new RegExp(`Hist .*${PACKAGE}/\\S+ t\\d+\\}`));
});

test('a link glued to an emoji is found by the web view of this phone too', async () => {
  start(`-n ${ACTIVITY}.MainActivity`);
  const view = await page('#link');
  await view.run(String.raw`document.querySelector('#link').value = 'A sua conta em www.cgd.pt foi suspensa. \u{1F449}\u200Bcgd-seguro.top/x'`);
  await view.click('button[type=submit]');
  await view.until(`document.querySelector('.choice')`);
  assert.equal(await view.run<string>(`[...document.querySelectorAll('.choice-site')].map((node) => node.innerText).join()`), 'cgd-seguro.top,www.cgd.pt');
});

test('an opened lookalike link is exposed', async () => {
  start(`-a android.intent.action.VIEW -d '${FAKE}' -n ${ACTIVITY}.OpenLink`);
  const view = await page('.plate');
  assert.match(await view.text('.plate'), /amazon\.com[\s\S]*xn--mazon-3ve\.com/);
  assert.equal(await view.text('.plate mark'), '\u0430');
});

test('Back goes through the page first, then leaves the app', async () => {
  start(`-n ${ACTIVITY}.MainActivity`);
  const view = await page('#link');
  await view.run(`document.querySelector('#link').value = 'example.com'`);
  await view.click('button[type=submit]');
  await view.until(`document.querySelector('.plate')`);
  shell('input keyevent KEYCODE_BACK');
  await view.until(`!document.querySelector('.plate')`);
  assert.equal(inFront(), PACKAGE);
  shell('input keyevent KEYCODE_BACK');
  assert.notEqual(await waitToLeave(), PACKAGE);
});

test('a scanner opens in the real browser, and the report is still there afterwards', async () => {
  start(`-a android.intent.action.VIEW -d 'https://example.com/' -n ${ACTIVITY}.OpenLink`);
  const view = await page('.plate');
  await view.click('[data-scanner=google]');
  await assertBrowserOpens('transparencyreport.google.com');
  await sleep(1500);
  shell('input keyevent KEYCODE_BACK');
  await view.until(`document.querySelector('.plate')`);
  assert.equal(inFront(), PACKAGE);
});

test('"Open in browser" opens the link itself and closes the check', async () => {
  start(`-a android.intent.action.VIEW -d 'https://example.com/' -n ${ACTIVITY}.OpenLink`);
  const view = await page('.plate');
  await view.click('[data-open]');
  await assertBrowserOpens('example.com');
});
