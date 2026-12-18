// Zet testdata in de lokale Firebase-emulator, om de app met `npm run dev:emulators` uit te
// proberen zonder de echte database aan te raken. Maakt de emulator eerst leeg.
//   npm run emulators                      (in een ander venster)
//   npx tsx scripts/emulator-seed.mjs     (tsx: gebruikt de TypeScript-code van de editor)
//   npm run dev:emulators                  -> http://localhost:5174
//
// Testaccounts (alleen in de emulator, project "demo-stitchify"):
//   tester@test.nl / testwachtwoord123   (@tester, gratis: 2 van de 3 ontwerpen gebruikt)
//   maker@test.nl  / testwachtwoord123   (@maker, premium als tester, met "Testkonijn",
//                                         "Hartjesvos" (premium-vormen) en 30 extra ontwerpen)
import { admin, resetEmulator } from './emulator-tests/helpers.mjs';
import { searchFields } from '../src/searchTerms.js';
import { demoBear, demoShapes } from './demoBear.mjs';

const PASSWORD = 'testwachtwoord123';

const { auth, db } = admin();
await resetEmulator();

async function user(uid, email, username) {
    await auth.createUser({ uid, email, password: PASSWORD, emailVerified: true, displayName: username });
    await db.doc(`users/${uid}`).set({ username, createdAt: new Date() });
    await db.doc(`usernames/${username}`).set({ uid });
}

const counts = new Map();

async function design(id, ownerUid, name, tags, shapes) {
    const yarnId = `${id}-yarn`;
    await db.doc(`yarn/${yarnId}`).set({
        name: 'Katoen', weight: 'Medium', mPerSkein: 100, hooksize: 3.5, material: 'Katoen', color: '#c8a27c', user_id: ownerUid,
    });
    await db.doc(`amigurumi/${id}`).set({
        name, tags, height: 12, yarn_id: yarnId, user_id: ownerUid, notes: null, imageUrl: null,
        createdAt: new Date(), favoriteCount: 0, ...searchFields(name, tags),
    });
    // De teller van eigen ontwerpen (gratis/premium, zie firestore.rules).
    counts.set(ownerUid, (counts.get(ownerUid) ?? 0) + 1);
    await db.doc(`usage/${ownerUid}`).set({ designs: counts.get(ownerUid), lastDesignId: id });
    for (const [i, shape] of shapes.entries()) {
        await db.doc(`shapes/${id}-shape-${i}`).set({
            amigurumi_id: id, zoom: 1, rotation_x: 0, rotation_y: 0, rotation_z: 0, z: 0, zIndex: 10, ...shape,
        });
    }
}

await user('tester', 'tester@test.nl', 'tester');
await user('maker', 'maker@test.nl', 'maker');
// Maker heeft premium (zoals een tester die de beheerder in de console aanzet).
await db.doc('entitlements/maker').set({ premium: true, source: 'tester' });

await design('testbeer', 'tester', 'Testbeer', ['Dier', 'Test'], [
    { type: 'Sphere', name: 'Hoofd', x: 0, y: 2, width: 100, height: 100, length: 100, color: '#c8a27c' },
    { type: 'Arm', name: 'Lijf', x: 0, y: -4, width: 120, height: 160, length: 120, color: '#a0522d' },
]);
await design('testkonijn', 'maker', 'Testkonijn', ['Dier'], [
    { type: 'Sphere', name: 'Hoofd', x: 0, y: 0, width: 90, height: 110, length: 90, color: '#eeeeee' },
]);

// Met premium-vormen: @tester kan dit bekijken, maar niet kopiëren.
await design('hartjesvos', 'maker', 'Hartjesvos', ['Dier'], [
    { type: 'Sphere', name: 'Hoofd', x: 0, y: 2, width: 100, height: 100, length: 100, color: '#d9773f' },
    { type: 'Drop', name: 'Lijf', x: 0, y: -4, width: 110, height: 150, length: 110, color: '#d9773f' },
    { type: 'Heart', name: 'Buik', x: 0, y: -4, z: 1.2, width: 50, height: 4, length: 45, rotation_x: 90, color: '#ffffff' },
]);

await design('demobeer', 'tester', demoBear.name, demoBear.tags, demoShapes.map(({ id, ...shape }) => shape));

// Genoeg extra ontwerpen om "Meer laden" op Home te zien (24 per keer).
const animals = ['Kat', 'Hond', 'Uil', 'Vos', 'Egel', 'Panda', 'Koala', 'Pinguïn', 'Schildpad', 'Walvis'];
for (let i = 0; i < 30; i++) {
    const name = `${animals[i % animals.length]} ${Math.floor(i / animals.length) + 1}`;
    await design(`extra-${i}`, 'maker', name, i % 2 ? ['Dier', 'Klein'] : ['dier'], [
        { type: 'Sphere', name: 'Lijf', x: 0, y: 0, width: 80 + i, height: 80, length: 80, color: '#dddddd' },
    ]);
}

console.log('Emulator gevuld: @tester (gratis, Testbeer + Demobeer), @maker (premium, Testkonijn + Hartjesvos + 30 extra ontwerpen).');
process.exit();
