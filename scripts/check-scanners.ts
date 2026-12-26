/**
 * Opens every scanner in a real browser with a harmless and with a lookalike link, and saves what it showed.
 * Scanners change their addresses without notice; run this when someone reports a broken button, and before a release.
 *
 *   npm run check:scanners      then look at the pictures in dist/scanner-check/
 *
 * "shows the site: no" is not proof of a fault: some scanners hide their text or ask automated visitors to prove they
 * are human. The pictures decide.
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseLink } from '../src/core/link.ts';
import { SCANNERS, scannerAddress } from '../src/core/scanners.ts';

const out = join(import.meta.dirname, '../dist/scanner-check');
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const links = { known: 'https://example.com/', lookalike: 'https://xn--mazon-3ve.com/' };
await Promise.all(
  SCANNERS.flatMap((scanner) =>
    Object.entries(links).map(async ([kind, href]) => {
      const link = parseLink(href)!;
      const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, locale: 'en-US' });
      const response = await page.goto(scannerAddress(scanner, link), { waitUntil: 'domcontentloaded', timeout: 30_000 }).catch(() => null);
      await page.waitForTimeout(9000);
      const shown = await page.getByText(link.host).count().catch(() => 0);
      await page.screenshot({ path: join(out, `${scanner.id}-${kind}.png`) }).catch(() => {});
      console.log(`${scanner.id.padEnd(12)} ${kind.padEnd(10)} HTTP ${response?.status() ?? 'failed'}   shows the site: ${shown ? 'yes' : 'no'}`);
      await page.close();
    }),
  ),
);
await browser.close();
