import { chromium, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from 'playwright';
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

export const DIST = join(import.meta.dirname, '../../dist');
export const FAKE = 'https://\u0430mazon.com/gift';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

/** Serves a built folder on a free port, so test files can run side by side. */
export async function serve(folder: string): Promise<{ url: string; server: Server }> {
  const server = createServer(async (request, response) => {
    const path = new URL(request.url!, 'http://localhost').pathname;
    try {
      const body = await readFile(join(DIST, folder, path === '/' ? 'index.html' : path));
      response.writeHead(200, { 'content-type': TYPES[extname(path) || '.html']! }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}/`, server };
}

export async function launch(): Promise<Browser> {
  return chromium.launch();
}

/** Records every request that leaves the page and every script error. Both lists must stay empty. */
export function watch(page: Page, own: string): { outside: string[]; errors: string[] } {
  const seen = { outside: [] as string[], errors: [] as string[] };
  page.on('request', (request) => {
    if (!request.url().startsWith(own) && !request.url().startsWith('data:')) seen.outside.push(request.url());
  });
  page.on('pageerror', (error) => seen.errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') seen.errors.push(message.text());
  });
  return seen;
}

export async function launchWithExtension(look: BrowserContextOptions = {}): Promise<{ context: BrowserContext; id: string; close: () => Promise<void>; historyMentions: (text: string) => Promise<string[]> }> {
  const profile = mkdtempSync(join(tmpdir(), 'amisafe-'));
  const folder = join(DIST, 'extension-chrome');
  const context = await chromium.launchPersistentContext(profile, { ...look, channel: 'chromium', args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`] });
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  return {
    context,
    id: new URL(worker.url()).host,
    /** Reads the browser's own history file. The control visit proves that the file was already written. */
    historyMentions: async (text) => {
      const page = await context.newPage();
      const { url, server } = await serve('web');
      await page.goto(`${url}?control-visit`);
      const copy = join(profile, 'history-copy');
      for (let attempt = 0; attempt < 40; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        copyFileSync(join(profile, 'Default/History'), copy);
        const database = new DatabaseSync(copy);
        const visits = (database.prepare('select url, title from urls').all() as { url: string; title: string }[]).map((row) => `${row.url} ${row.title}`);
        database.close();
        if (!visits.some((visit) => visit.includes('control-visit'))) continue;
        server.close();
        await page.close();
        return visits.filter((visit) => visit.includes(text));
      }
      throw new Error('The browser never wrote its history file');
    },
    close: async () => {
      await context.close();
      rmSync(profile, { recursive: true, force: true });
    },
  };
}
