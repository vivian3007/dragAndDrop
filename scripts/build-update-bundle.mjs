#!/usr/bin/env node
// Na `vite build`: zet de gebouwde app klaar als live update voor de Android-app.
//   dist/updates/<bundleId>.zip   de hele app (index.html in de root van de zip)
//   dist/updates/latest.json      { bundleId, builtAt, url, checksum, minNativeVersion }
// Met de webversie mee naar Firebase Hosting (npm run deploy:web); de app kijkt daar bij het
// opstarten en terugkeren of er een nieuwere build is (src/native/liveUpdate.ts).
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const UPDATES = join(DIST, 'updates');

const { bundleId, builtAt } = JSON.parse(readFileSync(join(DIST, 'build.json'), 'utf8'));
// Zelfde getal als NATIVE_VERSION_REQUIRED in src/appVersion.ts.
const minNativeVersion = Number(readFileSync(new URL('../src/appVersion.ts', import.meta.url), 'utf8')
    .match(/NATIVE_VERSION_REQUIRED\s*=\s*(\d+)/)[1]);

// Alle bestanden van de app, behalve eerdere updates.
const files = {};
(function collect(dir) {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (path === UPDATES) continue;
        if (statSync(path).isDirectory()) collect(path);
        else files[relative(DIST, path).split('\\').join('/')] = readFileSync(path);
    }
})(DIST);
if (!files['index.html']) throw new Error('dist/index.html ontbreekt: eerst vite build draaien');

const zip = zipSync(files, { level: 9 });
const checksum = createHash('sha256').update(zip).digest('hex');

rmSync(UPDATES, { recursive: true, force: true });
mkdirSync(UPDATES, { recursive: true });
writeFileSync(join(UPDATES, `${bundleId}.zip`), zip);
writeFileSync(join(UPDATES, 'latest.json'), JSON.stringify({
    bundleId,
    builtAt,
    // Relatief: de app maakt er een volledig adres van naast latest.json.
    url: `${bundleId}.zip`,
    checksum,
    minNativeVersion,
}, null, 2));

console.log(`Live update klaar: updates/${bundleId}.zip (${(zip.length / 1024 / 1024).toFixed(1)} MB, ${Object.keys(files).length} bestanden)`);
