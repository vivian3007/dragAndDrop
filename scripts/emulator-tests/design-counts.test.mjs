// Test van scripts/migrate-design-counts.mjs tegen de emulator: ontwerpen zonder teller (zoals
// vóór gratis/premium), migratie draaien, en dan kijken of de app ermee verder kan.
//   npm run emulators          (in een ander venster)
//   node scripts/emulator-tests/design-counts.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { admin, check, resetEmulator, summary } from './helpers.mjs';

const MIGRATION = fileURLToPath(new URL('../migrate-design-counts.mjs', import.meta.url));
const runMigration = (...args) => execFileSync(process.execPath, [MIGRATION, ...args], { env: process.env, encoding: 'utf8' });

const { db } = admin();
await resetEmulator();

const seed = {
    'amigurumi/a1': { name: 'Beer', user_id: 'alice' },
    'amigurumi/a2': { name: 'Konijn', user_id: 'alice' },
    'amigurumi/b1': { name: 'Kat', user_id: 'bob' },
    'amigurumi/b2': { name: 'Hond', user_id: 'bob' },
    'amigurumi/b3': { name: 'Muis', user_id: 'bob' },
    'amigurumi/b4': { name: 'Uil', user_id: 'bob' },
    'amigurumi/c1': { name: 'Vos', user_id: 'carol' },
    'amigurumi/x1': { name: 'Zonder eigenaar' },
    'entitlements/carol': { premium: true, source: 'tester' },
    // Dave had ooit ontwerpen; z'n teller staat nog op 2.
    'usage/dave': { designs: 2, lastDesignId: 'd2' },
    // Carols teller klopt al.
    'usage/carol': { designs: 1, lastDesignId: 'c1' },
};
for (const [path, data] of Object.entries(seed)) await db.doc(path).set(data);
const get = async (path) => (await db.doc(path).get()).data();

console.log('Tellers — droge run');
const dry = runMigration();
await check('meldt wat er verandert', () => assert.match(dry, /3 van 4 tellers bij te werken/));
await check('meldt wie zonder premium boven de limiet zit', () => assert.match(dry, /bob: 4/));
await check('schrijft niets', async () => assert.equal(await get('usage/alice'), undefined));

console.log('\nTellers — uitvoeren');
runMigration('--apply');
await check('telt de ontwerpen per gebruiker', async () => {
    assert.equal((await get('usage/alice')).designs, 2);
    assert.equal((await get('usage/bob')).designs, 4);
});
await check('zet een oude teller zonder ontwerpen op 0', async () => assert.equal((await get('usage/dave')).designs, 0));
await check('laat een kloppende teller ongemoeid', async () => assert.deepEqual(await get('usage/carol'), { designs: 1, lastDesignId: 'c1' }));
await check('een tweede keer draaien verandert niets', () => assert.match(runMigration('--apply'), /0 van 4 tellers bij te werken/));

summary();
process.exit();
