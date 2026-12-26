/**
 * Makes the files people download and stores accept, in dist/packages/:  npm run build && npm run package
 * File names carry no version, so that the website can link to releases/latest/download/… and never go stale.
 * Includes the signed APK when it has been built. The zips are byte-for-byte repeatable from the same source.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'dist/packages');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

for (const browser of ['chrome', 'firefox']) {
  const folder = join(root, `dist/extension-${browser}`);
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => statSync(join(folder, file)).isFile()).sort();
  for (const file of files) utimesSync(join(folder, file), 946_684_800, 946_684_800);
  execFileSync('zip', ['-X', '-q', '-9', join(out, `am-i-safe-${browser}.zip`), ...files], { cwd: folder, env: { ...process.env, TZ: 'UTC' } });
}
const apk = join(root, 'android/app/build/outputs/apk/release/app-release.apk');
if (existsSync(apk)) {
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
  const built = JSON.parse(readFileSync(join(apk, '../output-metadata.json'), 'utf8')) as { elements: { versionName: string }[] };
  if (built.elements[0]?.versionName !== version) throw new Error(`The APK is version ${built.elements[0]?.versionName}, not ${version}: run ./gradlew assembleRelease in android/ again.`);
  copyFileSync(apk, join(out, 'am-i-safe-android.apk'));
}
else console.log('No signed APK found: run ./gradlew assembleRelease in android/ to include it.');

const sums = readdirSync(out).sort().map((file) => `${createHash('sha256').update(readFileSync(join(out, file))).digest('hex')}  ${file}`);
writeFileSync(join(out, 'SHA256SUMS.txt'), `${sums.join('\n')}\n`);
console.log(sums.join('\n'));
