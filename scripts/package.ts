/**
 * Makes the files people download and stores accept, in dist/packages/:  npm run build && npm run package
 * File names carry no version, so that the website can link to releases/latest/download/… and never go stale.
 * Stops when the signed APK is missing or wasn't built from what is in dist/; `npm run package -- --no-apk` leaves it out. The zips are byte-for-byte repeatable from the same source.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'dist/packages');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const { version } = read(join(root, 'package.json')) as { version: string };

for (const browser of ['chrome', 'firefox']) {
  const folder = join(root, `dist/extension-${browser}`);
  const built = (read(join(folder, 'manifest.json')) as { version: string }).version;
  if (built !== version) throw new Error(`The ${browser} extension is version ${built}, not ${version}: run npm run build again.`);
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => statSync(join(folder, file)).isFile()).sort();
  for (const file of files) utimesSync(join(folder, file), 946_684_800, 946_684_800);
  execFileSync('zip', ['-X', '-q', '-9', join(out, `am-i-safe-${browser}.zip`), ...files], { cwd: folder, env: { ...process.env, TZ: 'UTC' } });
}
const apk = join(root, 'android/app/build/outputs/apk/release/app-release.apk');
if (process.argv.includes('--no-apk')) console.log('Without the Android app. The website links to it, so do not publish a release like this.');
else {
  const again = 'run ./gradlew assembleRelease in android/ after npm run build.';
  if (!existsSync(apk)) throw new Error(`There is no signed APK: ${again}`);
  const built = (read(join(apk, '../output-metadata.json')) as { elements: { versionName: string }[] }).elements[0]?.versionName;
  if (built !== version) throw new Error(`The APK is version ${built}, not ${version}: ${again}`);
  const pages = join(root, 'dist/android');
  for (const file of readdirSync(pages, { recursive: true, encoding: 'utf8' }).filter((name) => statSync(join(pages, name)).isFile())) {
    const inside = execFileSync('unzip', ['-p', apk, `assets/${file}`], { maxBuffer: 50_000_000 });
    if (!inside.equals(readFileSync(join(pages, file)))) throw new Error(`The APK holds another version of ${file}: ${again}`);
  }
  copyFileSync(apk, join(out, 'am-i-safe-android.apk'));
}

const sums = readdirSync(out).sort().map((file) => `${createHash('sha256').update(readFileSync(join(out, file))).digest('hex')}  ${file}`);
writeFileSync(join(out, 'SHA256SUMS.txt'), `${sums.join('\n')}\n`);
console.log(sums.join('\n'));
