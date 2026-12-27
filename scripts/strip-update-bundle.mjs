// Voor `npx cap sync`: de live-update-bestanden (dist/updates/, zie build-update-bundle.mjs)
// horen niet ín de APK — die is zelf al deze build. Voor de webversie: opnieuw npm run build.
import { rmSync } from 'node:fs';

rmSync(new URL('../dist/updates/', import.meta.url), { recursive: true, force: true });
