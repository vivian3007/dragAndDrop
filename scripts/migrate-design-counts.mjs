#!/usr/bin/env node
// Eenmalige migratie: de teller van eigen ontwerpen (usage/{uid}.designs) voor gratis/premium.
//
// Waarom: zonder premium mag je maximaal 3 eigen ontwerpen hebben. firestore.rules dwingt dat
// af met een teller die bij elk nieuw of verwijderd ontwerp in dezelfde batch +1 of -1 gaat.
// Bestaande ontwerpen zijn nog nooit geteld: zonder deze migratie staat de teller op 0, en dan
// kun je een bestaand ontwerp niet eens verwijderen (de teller zou onder 0 komen).
//
// Wat het doet: telt per gebruiker de ontwerpen in `amigurumi` (op user_id) en zet
// usage/{uid}.designs op dat aantal. Een teller die al klopt blijft ongemoeid, dus nogmaals
// draaien is veilig. Gebruikers die zonder premium boven de limiet zitten, worden gemeld: die
// houden hun ontwerpen, maar kunnen pas weer een nieuw maken als ze onder de limiet zitten (of
// geef ze premium in entitlements/{uid}, zie README).
//
// Draai dit vóórdat je de nieuwe firestore.rules deployt.
//
// Gebruik (zelfde sleutel als bij scripts/migrate-search-fields.mjs):
//   1. Droge run (schrijft niets):
//        GOOGLE_APPLICATION_CREDENTIALS=pad/naar/sleutel.json node scripts/migrate-design-counts.mjs
//      PowerShell:
//        $env:GOOGLE_APPLICATION_CREDENTIALS="pad\naar\sleutel.json"; node scripts/migrate-design-counts.mjs
//   2. Echt uitvoeren (maakt eerst een back-up in backups/):
//        ... node scripts/migrate-design-counts.mjs --apply

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const APPLY = process.argv.includes('--apply');
// Zelfde als src/premium/limits.ts en freeDesignLimit() in firestore.rules.
const FREE_DESIGN_LIMIT = 3;

function projectId() {
    if (process.env.GCLOUD_PROJECT) return process.env.GCLOUD_PROJECT;
    try {
        return JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects.default;
    } catch {
        return undefined;
    }
}

// Tegen de lokale emulator (FIRESTORE_EMULATOR_HOST gezet) is geen sleutel nodig.
const usingEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
if (!usingEmulator && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error('Zet eerst GOOGLE_APPLICATION_CREDENTIALS naar je service-account-sleutel (zie bovenin dit script).');
    process.exit(1);
}

initializeApp(usingEmulator ? { projectId: projectId() } : { credential: applicationDefault(), projectId: projectId() });
console.log(`Project: ${projectId()}${usingEmulator ? ' (emulator)' : ''}${APPLY ? '' : ' — droge run'}`);
const db = getFirestore();

// Aantal ontwerpen per eigenaar (ontwerpen zonder eigenaar tellen nergens mee).
const counts = new Map();
for (const design of (await db.collection('amigurumi').get()).docs) {
    const uid = design.data().user_id;
    if (typeof uid === 'string' && uid) counts.set(uid, (counts.get(uid) ?? 0) + 1);
}

// Bestaande tellers: die moeten ook kloppen als iemand geen ontwerpen (meer) heeft.
const existing = new Map((await db.collection('usage').get()).docs.map((d) => [d.id, d.data()]));
const premium = new Set((await db.collection('entitlements').get()).docs.filter((d) => d.data().premium === true).map((d) => d.id));

const changes = [];
for (const uid of new Set([...counts.keys(), ...existing.keys()])) {
    const designs = counts.get(uid) ?? 0;
    const before = existing.get(uid) ?? null;
    if (before?.designs === designs) continue;
    changes.push({ uid, designs, before, lastDesignId: typeof before?.lastDesignId === 'string' ? before.lastDesignId : '' });
}

for (const { uid, designs, before } of changes) {
    console.log(`  ${uid}: ${before?.designs ?? '(geen teller)'} → ${designs}`);
}
console.log(`${changes.length} van ${new Set([...counts.keys(), ...existing.keys()]).size} tellers bij te werken.`);

const overLimit = [...counts].filter(([uid, designs]) => designs > FREE_DESIGN_LIMIT && !premium.has(uid));
if (overLimit.length > 0) {
    console.log(`\nZonder premium boven de ${FREE_DESIGN_LIMIT} ontwerpen (houden hun ontwerpen, kunnen geen nieuwe maken):`);
    overLimit.forEach(([uid, designs]) => console.log(`  ${uid}: ${designs}`));
}

if (!APPLY) {
    console.log('\nNiets geschreven. Draai met --apply om het echt te doen.');
    process.exit();
}

if (changes.length > 0) {
    mkdirSync(new URL('../backups/', import.meta.url), { recursive: true });
    const backup = new URL(`../backups/design-counts-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, import.meta.url);
    writeFileSync(backup, JSON.stringify(changes.map(({ uid, before }) => ({ uid, before })), null, 2));
    console.log(`Back-up: ${backup.pathname}`);
}

for (let i = 0; i < changes.length; i += 500) {
    const batch = db.batch();
    changes.slice(i, i + 500).forEach(({ uid, designs, lastDesignId }) => batch.set(db.doc(`usage/${uid}`), { designs, lastDesignId }));
    await batch.commit();
}
console.log('Klaar.');
process.exit();
