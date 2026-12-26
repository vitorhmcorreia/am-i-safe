/**
 * Builds everything that ships, into dist/:
 *   web/                the site for GitHub Pages
 *   extension-chrome/   Chrome, Edge, Brave
 *   extension-firefox/  Firefox
 *   android/            the page bundled inside the Android app (also copied into the app's assets)
 */
import { build, type BuildOptions } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { MESSAGES } from '../src/i18n/index.ts';

const root = join(import.meta.dirname, '..');
const from = (...path: string[]) => join(root, 'src', ...path);
const to = (...path: string[]) => join(root, 'dist', ...path);
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as { version: string };

const MODERN = ['chrome109', 'firefox115', 'safari15.4'];
/** Phones on Android 5 to 9 no longer receive web view updates, and some never installed one. */
const OLD_ANDROID = ['chrome69'];

async function bundle(entries: string[], outdir: string, target: string[]): Promise<void> {
  const options: BuildOptions = { entryPoints: entries, outdir, bundle: true, minify: true, format: 'iife', target, charset: 'ascii', legalComments: 'eof', external: ['./fonts/*'], logLevel: 'warning' };
  await build(options);
}

function png(size: number, out: string, source = from('web', 'icon.svg')): void {
  execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), source, '-o', out]);
}

async function shared(target: string): Promise<void> {
  await mkdir(to(target, 'fonts'), { recursive: true });
  await cp(join(root, 'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2'), to(target, 'fonts/atkinson-latin.woff2'));
  await cp(join(root, 'node_modules/@fontsource-variable/atkinson-hyperlegible-next/LICENSE'), to(target, 'fonts/LICENSE.txt'));
}

async function web(): Promise<void> {
  await shared('web');
  await bundle([from('web/main.ts'), from('web/site.css'), from('ui/styles.css')], to('web'), MODERN);
  // Entry points come from two folders, so esbuild mirrors them; the page expects one flat folder.
  await flatten('web', ['web/main.js', 'web/site.css', 'ui/styles.css']);
  for (const file of ['index.html', 'icon.svg', 'social.png']) await cp(from('web', file), to('web', file)).catch((error) => { if (file !== 'social.png') throw error; });
  png(192, to('web/icon-192.png'));
}

async function flatten(target: string, files: string[]): Promise<void> {
  for (const file of files) await cp(to(target, file), to(target, file.split('/').pop()!));
  for (const folder of new Set(files.map((file) => file.split('/')[0]!))) await rm(to(target, folder), { recursive: true });
}

async function extension(browser: 'chrome' | 'firefox'): Promise<void> {
  const target = `extension-${browser}`;
  await shared(target);
  await bundle([from('extension/background.ts'), from('extension/check.ts'), from('extension/popup.ts'), from('extension/extension.css'), from('ui/styles.css')], to(target), MODERN);
  await flatten(target, ['extension/background.js', 'extension/check.js', 'extension/popup.js', 'extension/extension.css', 'ui/styles.css']);
  for (const file of ['check.html', 'popup.html']) await cp(from('extension', file), to(target, file));
  const icons: Record<string, string> = {};
  for (const size of [16, 32, 48, 128]) {
    png(size, to(target, `icon-${size}.png`));
    icons[size] = `icon-${size}.png`;
  }
  for (const [language, messages] of Object.entries(MESSAGES)) {
    for (const folder of language === 'pt' ? ['pt_PT', 'pt_BR'] : [language]) {
      await mkdir(to(target, '_locales', folder), { recursive: true });
      await writeFile(to(target, '_locales', folder, 'messages.json'), JSON.stringify({ name: { message: messages['ext.name'] }, description: { message: messages['ext.description'] } }, null, 2));
    }
  }
  const manifest = {
    manifest_version: 3,
    name: '__MSG_name__',
    description: '__MSG_description__',
    version,
    default_locale: 'en',
    icons,
    action: { default_popup: 'popup.html', default_icon: icons, default_title: 'Am I Safe?' },
    permissions: ['contextMenus', 'activeTab'],
    content_security_policy: { extension_pages: "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'" },
    homepage_url: 'https://github.com/vitorhmcorreia/am-i-safe',
    ...(browser === 'chrome'
      ? { background: { service_worker: 'background.js' }, incognito: 'split', minimum_chrome_version: '109' }
      : { background: { scripts: ['background.js'] }, browser_specific_settings: { gecko: { id: 'am-i-safe@vitorhmcorreia.github.io', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } }, gecko_android: { strict_min_version: '142.0' } } }),
  };
  await writeFile(to(target, 'manifest.json'), JSON.stringify(manifest, null, 2));
}

async function android(): Promise<void> {
  await shared('android');
  await bundle([from('android/app.ts'), from('android/app.css'), from('ui/styles.css')], to('android'), OLD_ANDROID);
  await flatten('android', ['android/app.js', 'android/app.css', 'ui/styles.css']);
  await cp(from('android/index.html'), to('android/index.html'));
  const assets = join(root, 'android/app/src/main/assets');
  await rm(assets, { recursive: true, force: true });
  await cp(to('android'), assets, { recursive: true });
}

await rm(join(root, 'dist'), { recursive: true, force: true });
await Promise.all([web(), extension('chrome'), extension('firefox'), android()]);
console.log(`Built version ${version} into dist/`);

if (process.argv.includes('--serve')) {
  const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
  createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url!, 'http://localhost').pathname));
    const file = to('web', path.endsWith('/') ? `${path}index.html` : path);
    try {
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  }).listen(8099, '127.0.0.1', () => console.log('http://localhost:8099/ (run again after changes)'));
}
