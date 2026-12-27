// Test van firestore.rules tegen de emulator: logt in als verschillende gebruikers (met de
// gewone client-SDK, net als de app) en controleert wat wel en niet mag.
//   npm run emulators          (in een ander venster)
//   node scripts/emulator-tests/firestore-rules.test.mjs
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
    collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, increment, initializeFirestore, serverTimestamp, setDoc, setLogLevel, updateDoc, writeBatch,
} from 'firebase/firestore';

// Geweigerde schrijfacties zijn hier juist de bedoeling; die hoeft de SDK niet te loggen.
setLogLevel('silent');
import { admin, AUTH_HOST, check, FIRESTORE_HOST, PROJECT, resetEmulator, summary } from './helpers.mjs';

// Een client zoals de app hem gebruikt, optioneel ingelogd.
async function client(email) {
    const app = initializeApp({ projectId: PROJECT, apiKey: 'demo-key' }, `client-${email ?? 'anon'}-${Math.random()}`);
    const auth = getAuth(app);
    connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
    const db = initializeFirestore(app, {});
    const [host, port] = FIRESTORE_HOST.split(':');
    connectFirestoreEmulator(db, host, Number(port));
    if (email) await signInWithEmailAndPassword(auth, email, 'wachtwoord123');
    return { app, db };
}

const allowed = (promise) => promise;
const denied = async (promise) => {
    await assert.rejects(promise, (error) => error.code === 'permission-denied');
};

// --- Testdata (via admin, dus buiten de regels om) -----------------------------------------
const { auth: adminAuth, db: adminDb } = admin();
await resetEmulator();
await adminAuth.createUser({ uid: 'alice', email: 'alice@test.nl', password: 'wachtwoord123' });
await adminAuth.createUser({ uid: 'bob', email: 'bob@test.nl', password: 'wachtwoord123' });
await adminAuth.createUser({ uid: 'carol', email: 'carol@test.nl', password: 'wachtwoord123' });
await adminAuth.createUser({ uid: 'dave', email: 'dave@test.nl', password: 'wachtwoord123' });
const seed = {
    'amigurumi/a1': { name: 'Beer van Alice', user_id: 'alice', favorite: false },
    'amigurumi/b1': { name: 'Konijn van Bob', user_id: 'bob', favorite: false },
    'amigurumi/a-nocopy': { name: 'Geheim van Alice', user_id: 'alice', allowCopy: false },
    'amigurumi/a-copy': { name: 'Open van Alice', user_id: 'alice', allowCopy: true },
    'shapes/s1': { amigurumi_id: 'a1', type: 'Sphere', x: 0 },
    'makes/mb': { amigurumi_id: 'a1', amigurumi_name: 'Beer', user_id: 'bob', imageUrl: 'x' },
    'yarn/ya': { name: 'Katoen', user_id: 'alice' },
    'yarn/yold': { name: 'Oud garen' },
    'users/alice': { username: 'alice' },
    'usernames/alice': { uid: 'alice' },
    // Alice en Bob hebben premium, zodat de tests hieronder niet tegen de limiet aanlopen; de
    // limiet zelf staat bij "Gratis en premium" (Carol gratis, Dave met verlopen premium).
    'entitlements/alice': { premium: true, source: 'tester' },
    'entitlements/bob': { premium: true, source: 'tester' },
    'entitlements/dave': { premium: true, source: 'tester', until: new Date(Date.now() - 86400000) },
    'usage/alice': { designs: 4, lastDesignId: 'c-premium' },
    'usage/bob': { designs: 1, lastDesignId: 'b1' },
    'amigurumi/c-premium': { name: 'Druppel van Alice', user_id: 'alice' },
    'shapes/cp1': { amigurumi_id: 'c-premium', type: 'Sphere' },
    'shapes/cp2': { amigurumi_id: 'c-premium', type: 'Drop' },
};
for (const [path, data] of Object.entries(seed)) await adminDb.doc(path).set(data);

const anon = await client(null);
const bob = await client('bob@test.nl');
const alice = await client('alice@test.nl');
const carol = await client('carol@test.nl');
const dave = await client('dave@test.nl');

// Een nieuw ontwerp zoals de app het maakt (src/designs/designWrites.ts): ontwerp en teller
// in één batch. `extra(batch)` voegt er nog iets aan toe (vormen bij een kopie).
const newDesign = (who, uid, id, data, extra) => {
    const batch = writeBatch(who.db);
    batch.set(doc(who.db, `amigurumi/${id}`), data);
    batch.set(doc(who.db, `usage/${uid}`), { designs: increment(1), lastDesignId: id }, { merge: true });
    extra?.(batch);
    return batch.commit();
};
// Verwijderen zoals de app het doet: ontwerp en teller (-1) in één batch.
const removeDesign = (who, uid, id) => {
    const batch = writeBatch(who.db);
    batch.delete(doc(who.db, `amigurumi/${id}`));
    batch.set(doc(who.db, `usage/${uid}`), { designs: increment(-1), lastDesignId: id }, { merge: true });
    return batch.commit();
};

console.log('Niet ingelogd');
await check('mag één gebruikersnaam opzoeken (beschikbaarheid bij registreren)', () => allowed(getDoc(doc(anon.db, 'usernames/alice'))));
await check('mag geen ontwerpen lezen', () => denied(getDoc(doc(anon.db, 'amigurumi/a1'))));
await check('mag geen gebruikers lezen', () => denied(getDoc(doc(anon.db, 'users/alice'))));

console.log('\nOntwerpen (als Bob)');
await check('mag andermans ontwerp lezen', () => allowed(getDoc(doc(bob.db, 'amigurumi/a1'))));
await check('mag andermans ontwerp niet hernoemen', () => denied(updateDoc(doc(bob.db, 'amigurumi/a1'), { name: 'Gekaapt' })));
await check('mag andermans ontwerp niet overnemen', () => denied(updateDoc(doc(bob.db, 'amigurumi/a1'), { user_id: 'bob' })));
await check('mag het oude gedeelde favoriet-veld bij andermans ontwerp niet omzetten', () => denied(updateDoc(doc(bob.db, 'amigurumi/a1'), { favorite: true })));
await check('mag andermans ontwerp niet verwijderen', () => denied(deleteDoc(doc(bob.db, 'amigurumi/a1'))));
await check('mag eigen ontwerp wijzigen', () => allowed(updateDoc(doc(bob.db, 'amigurumi/b1'), { name: 'Konijn 2' })));
await check('mag geen ontwerp op andermans naam aanmaken', () => denied(newDesign(bob, 'bob', 'nep', { name: 'Nep', user_id: 'alice' })));
await check('mag eigen ontwerp aanmaken', () => allowed(newDesign(bob, 'bob', 'b2', { name: 'Nieuw', user_id: 'bob' })));

console.log('\nKopiëren als template (allowCopy)');
await check('kopie van een ontwerp zonder allowCopy-veld: mag (standaard toegestaan)', () => allowed(newDesign(bob, 'bob', 'k1', { name: 'Kopie', user_id: 'bob', copiedFromId: 'a1' })));
await check('kopie van een ontwerp met allowCopy true: mag', () => allowed(newDesign(bob, 'bob', 'k2', { name: 'Kopie', user_id: 'bob', copiedFromId: 'a-copy' })));
await check('kopie van een ontwerp met allowCopy false: geweigerd', () => denied(newDesign(bob, 'bob', 'k3', { name: 'Kopie', user_id: 'bob', copiedFromId: 'a-nocopy' })));
await check('eigen ontwerp met allowCopy false kopiëren: mag', () => allowed(newDesign(alice, 'alice', 'k4', { name: 'Eigen kopie', user_id: 'alice', copiedFromId: 'a-nocopy' })));
await check('eigenaar mag allowCopy aanzetten en uitzetten', async () => {
    await updateDoc(doc(alice.db, 'amigurumi/a-copy'), { allowCopy: false });
    await updateDoc(doc(alice.db, 'amigurumi/a-copy'), { allowCopy: true });
});
await check('een ander mag allowCopy niet omzetten', () => denied(updateDoc(doc(bob.db, 'amigurumi/a-nocopy'), { allowCopy: true })));

console.log('\nFavorieten');
// Zoals FavoritesProvider het doet: favoriet + teller in één batch.
const favorite = (who, uid, id, delta = 1) => {
    const batch = writeBatch(who.db);
    if (delta > 0) batch.set(doc(who.db, `users/${uid}/favorites/${id}`), { createdAt: new Date() });
    else batch.delete(doc(who.db, `users/${uid}/favorites/${id}`));
    if (delta !== 0) batch.update(doc(who.db, `amigurumi/${id}`), { favoriteCount: increment(delta) });
    return batch.commit();
};
const countOf = async (id) => (await getDoc(doc(bob.db, `amigurumi/${id}`))).data().favoriteCount ?? 0;
await check('Bob mag andermans ontwerp als eigen favoriet markeren (teller +1)', async () => {
    await allowed(favorite(bob, 'bob', 'a1', 1));
    assert.equal(await countOf('a1'), 1);
});
await check('Alice markeert het ook: teller 2', async () => {
    await allowed(favorite(alice, 'alice', 'a1', 1));
    assert.equal(await countOf('a1'), 2);
});
await check('favoriet zonder teller op te hogen: geweigerd', () => denied(setDoc(doc(bob.db, 'users/bob/favorites/b1'), { createdAt: new Date() })));
await check('teller zonder favoriet ophogen: geweigerd', () => denied(updateDoc(doc(bob.db, 'amigurumi/b1'), { favoriteCount: increment(1) })));
await check('teller met 2 tegelijk ophogen: geweigerd', () => {
    const batch = writeBatch(bob.db);
    batch.set(doc(bob.db, 'users/bob/favorites/b1'), { createdAt: new Date() });
    batch.update(doc(bob.db, 'amigurumi/b1'), { favoriteCount: increment(2) });
    return denied(batch.commit());
});
await check('dubbel favoriet (teller nog eens +1): geweigerd', () => denied(favorite(bob, 'bob', 'a1', 1)));
await check('eigenaar mag de teller niet zelf aanpassen', () => denied(updateDoc(doc(alice.db, 'amigurumi/a1'), { favoriteCount: 99 })));
await check('eigenaar mag naam én teller niet samen aanpassen', () => denied(updateDoc(doc(alice.db, 'amigurumi/a1'), { name: 'X', favoriteCount: 99 })));
await check('nieuw ontwerp met een teller: geweigerd', () => denied(newDesign(bob, 'bob', 'nep2', { name: 'Nep', user_id: 'bob', favoriteCount: 50 })));
await check('Bob mag zijn eigen favorieten lezen', () => allowed(getDocs(collection(bob.db, 'users/bob/favorites'))));
await check('Alice mag Bobs favorieten niet lezen', () => denied(getDocs(collection(alice.db, 'users/bob/favorites'))));
await check('Alice mag geen favoriet voor Bob zetten', () => denied(favorite(alice, 'bob', 'b1', 1)));
await check('Alice mag Bobs favoriet niet weghalen', () => denied(favorite(alice, 'bob', 'a1', -1)));
await check('favoriet met extra velden: geweigerd', () => {
    const batch = writeBatch(bob.db);
    batch.set(doc(bob.db, 'users/bob/favorites/b1'), { createdAt: new Date(), stiekem: true });
    batch.update(doc(bob.db, 'amigurumi/b1'), { favoriteCount: increment(1) });
    return denied(batch.commit());
});
await check('weghalen zonder teller te verlagen: geweigerd', () => denied(deleteDoc(doc(bob.db, 'users/bob/favorites/a1'))));
await check('Bob mag zijn favoriet weer weghalen (teller -1)', async () => {
    await allowed(favorite(bob, 'bob', 'a1', -1));
    assert.equal(await countOf('a1'), 1);
});
await check('oude favoriet bij teller 0 mag weg zonder teller', async () => {
    await adminDb.doc('users/bob/favorites/b1').set({ createdAt: new Date() });
    await allowed(favorite(bob, 'bob', 'b1', 0));
});

console.log('\nVolgen');
const follow = (who, uid, target, on = true) => {
    const batch = writeBatch(who.db);
    if (on) {
        batch.set(doc(who.db, `users/${uid}/following/${target}`), { createdAt: new Date() });
        batch.set(doc(who.db, `users/${target}/followers/${uid}`), { createdAt: new Date() });
    } else {
        batch.delete(doc(who.db, `users/${uid}/following/${target}`));
        batch.delete(doc(who.db, `users/${target}/followers/${uid}`));
    }
    return batch.commit();
};
await check('Bob mag Alice volgen', () => allowed(follow(bob, 'bob', 'alice')));
await check('volgers en gevolgden zijn leesbaar', () => allowed(getDocs(collection(alice.db, 'users/alice/followers'))));
await check('alleen "following" zonder "followers": geweigerd', () => denied(setDoc(doc(alice.db, 'users/alice/following/bob'), { createdAt: new Date() })));
await check('alleen "followers" zonder "following": geweigerd', () => denied(setDoc(doc(alice.db, 'users/bob/followers/alice'), { createdAt: new Date() })));
await check('Alice mag Bob niet namens Bob iemand laten volgen', () => denied(follow(alice, 'bob', 'nobody')));
await check('jezelf volgen: geweigerd', () => denied(follow(bob, 'bob', 'bob')));
await check('half ontvolgen (één kant laten staan): geweigerd', () => denied(deleteDoc(doc(bob.db, 'users/bob/following/alice'))));
await check('een derde (Carol) mag Bobs volg-relatie niet weghalen', () => denied(follow(carol, 'bob', 'alice', false)));
await check('Bob mag Alice weer ontvolgen', () => allowed(follow(bob, 'bob', 'alice', false)));
await check('de gevolgde (Alice) mag een volger verwijderen (blokkeren, account weg)', async () => {
    await follow(bob, 'bob', 'alice');
    await allowed(follow(alice, 'bob', 'alice', false));
});

console.log('\nBlokkeren');
await check('Alice mag Bob blokkeren', () => allowed(setDoc(doc(alice.db, 'users/alice/blocked/bob'), { createdAt: new Date() })));
await check('Bob mag niet zien wie Alice blokkeert', () => denied(getDocs(collection(bob.db, 'users/alice/blocked'))));
await check('Bob mag niemand blokkeren namens Alice', () => denied(setDoc(doc(bob.db, 'users/alice/blocked/carol'), { createdAt: new Date() })));
await check('jezelf blokkeren: geweigerd', () => denied(setDoc(doc(alice.db, 'users/alice/blocked/alice'), { createdAt: new Date() })));
await check('geblokkeerde Bob kan Alice niet volgen', () => denied(follow(bob, 'bob', 'alice')));
await check('Alice mag Bob deblokkeren, daarna kan Bob weer volgen', async () => {
    await allowed(deleteDoc(doc(alice.db, 'users/alice/blocked/bob')));
    await allowed(follow(bob, 'bob', 'alice'));
    await follow(bob, 'bob', 'alice', false);
});

console.log('\nMelden');
const report = (who, data) => setDoc(doc(collection(who.db, 'reports')), {
    type: 'design', targetId: 'a1', targetUserId: 'alice', reason: 'spam', details: '', reporterUid: 'bob', createdAt: serverTimestamp(), ...data,
});
await check('Bob mag een ontwerp van Alice melden', () => allowed(report(bob, {})));
await check('melden op andermans naam: geweigerd', () => denied(report(bob, { reporterUid: 'carol' })));
await check('eigen inhoud melden: geweigerd', () => denied(report(bob, { targetUserId: 'bob' })));
await check('onbekende reden: geweigerd', () => denied(report(bob, { reason: 'saai' })));
await check('onbekend type: geweigerd', () => denied(report(bob, { type: 'reactie' })));
await check('extra velden: geweigerd', () => denied(report(bob, { email: 'x' })));
await check('te lange toelichting: geweigerd', () => denied(report(bob, { details: 'x'.repeat(1001) })));
await check('meldingen lezen: geweigerd', () => denied(getDocs(collection(bob.db, 'reports'))));

console.log('\nBugs melden');
const bugReport = (who, data) => setDoc(doc(collection(who.db, 'bugReports')), {
    description: 'Opslaan lukt niet', contactOk: true, page: '/home', appBuild: '20270101-abc', platform: 'ios',
    userAgent: 'Mozilla/5.0', screen: '390x844@3', language: 'nl', reporterUid: 'bob', createdAt: serverTimestamp(), ...data,
});
await check('Bob mag een bug melden', () => allowed(bugReport(bob, {})));
await check('bug melden zonder in te loggen: geweigerd', () => denied(bugReport(anon, { reporterUid: 'bob' })));
await check('bug melden op andermans naam: geweigerd', () => denied(bugReport(bob, { reporterUid: 'carol' })));
await check('lege bugmelding: geweigerd', () => denied(bugReport(bob, { description: '' })));
await check('te lange bugmelding: geweigerd', () => denied(bugReport(bob, { description: 'x'.repeat(2001) })));
await check('onbekend platform: geweigerd', () => denied(bugReport(bob, { platform: 'windows' })));
await check('bugmelding met extra velden: geweigerd', () => denied(bugReport(bob, { email: 'bob@test.nl' })));
await check('bugmeldingen lezen: geweigerd', () => denied(getDocs(collection(bob.db, 'bugReports'))));

console.log('\nVormen (als Bob)');
await check('mag geen vorm aan andermans ontwerp toevoegen', () => denied(setDoc(doc(bob.db, 'shapes/s2'), { amigurumi_id: 'a1', type: 'Sphere' })));
await check('mag andermans vorm niet wijzigen', () => denied(updateDoc(doc(bob.db, 'shapes/s1'), { x: 5 })));
await check('mag vorm aan eigen ontwerp toevoegen', () => allowed(setDoc(doc(bob.db, 'shapes/s3'), { amigurumi_id: 'b1', type: 'Sphere' })));
await check('kopiëren: ontwerp + vormen + garen + teller in één batch', () => allowed(
    newDesign(bob, 'bob', 'kopie', { name: 'Kopie', user_id: 'bob', copiedFromId: 'a1' }, (batch) => {
        batch.set(doc(bob.db, 'shapes/kopie-s1'), { amigurumi_id: 'kopie', type: 'Sphere' });
        batch.set(doc(bob.db, 'yarn/kopie-y'), { name: 'Katoen', user_id: 'bob' });
    }),
));

console.log('\nGratis en premium');
const usageOf = async (who, uid) => (await getDoc(doc(who.db, `usage/${uid}`))).data()?.designs ?? 0;
await check('Carol (gratis) mag 3 ontwerpen maken', async () => {
    for (const id of ['c1', 'c2', 'c3']) await allowed(newDesign(carol, 'carol', id, { name: id, user_id: 'carol' }));
    assert.equal(await usageOf(carol, 'carol'), 3);
});
await check('…maar geen 4e', () => denied(newDesign(carol, 'carol', 'c4', { name: 'c4', user_id: 'carol' })));
await check('ontwerp zonder de teller op te hogen: geweigerd', () => denied(setDoc(doc(carol.db, 'amigurumi/c5'), { name: 'c5', user_id: 'carol' })));
await check('twee ontwerpen in één batch met één keer +1: geweigerd', () => {
    const batch = writeBatch(alice.db);
    batch.set(doc(alice.db, 'amigurumi/dubbel1'), { name: 'x', user_id: 'alice' });
    batch.set(doc(alice.db, 'amigurumi/dubbel2'), { name: 'y', user_id: 'alice' });
    batch.set(doc(alice.db, 'usage/alice'), { designs: increment(1), lastDesignId: 'dubbel1' }, { merge: true });
    return denied(batch.commit());
});
await check('teller verlagen zonder ontwerp te verwijderen: geweigerd', () => denied(setDoc(doc(carol.db, 'usage/carol'), { designs: 0, lastDesignId: 'c1' })));
await check('teller ophogen zonder ontwerp: geweigerd', () => denied(setDoc(doc(carol.db, 'usage/carol'), { designs: 4, lastDesignId: 'bestaat-niet' })));
await check('ontwerp verwijderen zonder de teller te verlagen: geweigerd', () => denied(deleteDoc(doc(carol.db, 'amigurumi/c3'))));
await check('ontwerp verwijderen met teller -1, daarna weer een nieuw', async () => {
    await allowed(removeDesign(carol, 'carol', 'c3'));
    assert.equal(await usageOf(carol, 'carol'), 2);
    await allowed(newDesign(carol, 'carol', 'c3b', { name: 'c3b', user_id: 'carol' }));
});
await check('andermans teller lezen: geweigerd', () => denied(getDoc(doc(carol.db, 'usage/alice'))));
await check('teller weghalen terwijl er nog ontwerpen zijn: geweigerd', () => denied(deleteDoc(doc(carol.db, 'usage/carol'))));
await check('eigen premium-status lezen mag, andermans niet', async () => {
    await allowed(getDoc(doc(alice.db, 'entitlements/alice')));
    await denied(getDoc(doc(carol.db, 'entitlements/alice')));
});
await check('zichzelf premium geven: geweigerd', () => denied(setDoc(doc(carol.db, 'entitlements/carol'), { premium: true })));
await check('eigen premium verlengen: geweigerd', () => denied(updateDoc(doc(dave.db, 'entitlements/dave'), { until: new Date(Date.now() + 1e10) })));
await check('Carol mag een basisvorm toevoegen', () => allowed(setDoc(doc(carol.db, 'shapes/cs1'), { amigurumi_id: 'c1', type: 'Cone' })));
await check('Carol mag geen premium-vorm toevoegen', () => denied(setDoc(doc(carol.db, 'shapes/cs2'), { amigurumi_id: 'c1', type: 'Heart' })));
await check('een vorm zonder type kan ook niet stiekem', () => denied(setDoc(doc(carol.db, 'shapes/cs3'), { amigurumi_id: 'c1' })));
await check('vormtype wijzigen naar premium: geweigerd', () => denied(updateDoc(doc(carol.db, 'shapes/cs1'), { type: 'Star' })));
await check('vormtype wijzigen bij een basisvorm: ook geweigerd', () => denied(updateDoc(doc(carol.db, 'shapes/cs1'), { type: 'Sphere' })));
await check('Alice (premium) mag premium-vormen toevoegen', () => allowed(setDoc(doc(alice.db, 'shapes/as1'), { amigurumi_id: 'a1', type: 'Heart' })));
await check('Alice (premium) mag meer dan 3 ontwerpen', () => allowed(newDesign(alice, 'alice', 'a4', { name: 'Vierde', user_id: 'alice' })));
await check('Dave (premium verlopen) zit aan de gratis regels', async () => {
    for (const id of ['d1', 'd2', 'd3']) await allowed(newDesign(dave, 'dave', id, { name: id, user_id: 'dave' }));
    await denied(newDesign(dave, 'dave', 'd4', { name: 'd4', user_id: 'dave' }));
    await denied(setDoc(doc(dave.db, 'shapes/ds1'), { amigurumi_id: 'd1', type: 'Drop' }));
});
await check('na premium mag een bestaande premium-vorm nog bewerkt worden', async () => {
    await adminDb.doc('shapes/ds2').set({ amigurumi_id: 'd1', type: 'Drop', x: 0 });
    await allowed(updateDoc(doc(dave.db, 'shapes/ds2'), { x: 3 }));
    await allowed(deleteDoc(doc(dave.db, 'shapes/ds2')));
});
await check('Dave (gratis) mag een ontwerp met een premium-vorm niet kopiëren', async () => {
    await allowed(removeDesign(dave, 'dave', 'd3'));
    await denied(newDesign(dave, 'dave', 'kopie-p', { name: 'Kopie', user_id: 'dave', copiedFromId: 'c-premium' }, (batch) => {
        batch.set(doc(dave.db, 'shapes/kp1'), { amigurumi_id: 'kopie-p', type: 'Sphere' });
        batch.set(doc(dave.db, 'shapes/kp2'), { amigurumi_id: 'kopie-p', type: 'Drop' });
    }));
});
// Een kopie is één batch met alle vormen; de regels lezen per vorm het ontwerp en (bij een
// premium-vorm) de premium-status. Firestore staat maar een beperkt aantal leesacties per
// verzoek toe, dus ook een groot ontwerp moet in één keer te kopiëren zijn.
const bigCopy = (who, uid, id, types) => newDesign(who, uid, id, { name: 'Groot', user_id: uid, copiedFromId: 'a1' }, (batch) => {
    types.forEach((type, i) => batch.set(doc(who.db, `shapes/${id}-s${i}`), { amigurumi_id: id, type }));
});
await check('premium: kopie met 40 vormen, waarvan de helft premium', () => allowed(
    bigCopy(alice, 'alice', 'groot-p', Array.from({ length: 40 }, (_, i) => (i % 2 ? 'Heart' : 'Sphere'))),
));
await check('premium: kopie met 40 premium-vormen', () => allowed(
    bigCopy(alice, 'alice', 'groot-pp', Array.from({ length: 40 }, (_, i) => ['Drop', 'Heart', 'Star', 'Leaf'][i % 4])),
));
await check('gratis: kopie met 40 basisvormen', async () => {
    await allowed(removeDesign(carol, 'carol', 'c3b'));
    await allowed(bigCopy(carol, 'carol', 'groot-g', Array.from({ length: 40 }, (_, i) => (i % 2 ? 'Cone' : 'Sphere'))));
});
await check('gratis: kopie met 39 basisvormen en 1 premium-vorm: geweigerd', async () => {
    await allowed(removeDesign(carol, 'carol', 'groot-g'));
    await denied(bigCopy(carol, 'carol', 'groot-g2', [...Array(39).fill('Sphere'), 'Star']));
});
await check('…maar wel een ontwerp met alleen basisvormen (en dat telt mee)', async () => {
    await allowed(newDesign(dave, 'dave', 'kopie-b', { name: 'Kopie', user_id: 'dave', copiedFromId: 'a1' }, (batch) => {
        batch.set(doc(dave.db, 'shapes/kb1'), { amigurumi_id: 'kopie-b', type: 'Sphere' });
    }));
    assert.equal(await usageOf(dave, 'dave'), 3);
});

console.log('\nGaren (als Bob)');
await check('mag andermans garen niet wijzigen', () => denied(updateDoc(doc(bob.db, 'yarn/ya'), { name: 'X', user_id: 'bob' })));
await check('mag garen zonder eigenaar eenmalig claimen', () => allowed(setDoc(doc(bob.db, 'yarn/yold'), { name: 'Oud garen', user_id: 'bob' }, { merge: true })));
await check('…en daarna kan Alice het niet meer overnemen', () => denied(setDoc(doc(alice.db, 'yarn/yold'), { user_id: 'alice' }, { merge: true })));

console.log('\nFoto\'s van gemaakte amigurumi');
await check('Alice mag Bobs foto niet verwijderen', () => denied(deleteDoc(doc(alice.db, 'makes/mb'))));
await check('Alice mag geen foto op Bobs naam plaatsen', () => denied(setDoc(doc(alice.db, 'makes/nep'), { amigurumi_id: 'a1', amigurumi_name: 'Beer', user_id: 'bob', imageUrl: 'x' })));
await check('Bob mag zijn eigen foto verwijderen', () => allowed(deleteDoc(doc(bob.db, 'makes/mb'))));

console.log('\nGebruikersnamen');
await check('gebruikersdocument zonder reservering: geweigerd', () => denied(setDoc(doc(bob.db, 'users/bob'), { username: 'bob' })));
await check('e-mailadres in gebruikersdocument: geweigerd', () => {
    const batch = writeBatch(bob.db);
    batch.set(doc(bob.db, 'usernames/bob'), { uid: 'bob' });
    batch.set(doc(bob.db, 'users/bob'), { username: 'bob', email: 'bob@test.nl' });
    return denied(batch.commit());
});
await check('ongeldige naam (hoofdletters): geweigerd', () => {
    const batch = writeBatch(bob.db);
    batch.set(doc(bob.db, 'usernames/Bob'), { uid: 'bob' });
    batch.set(doc(bob.db, 'users/bob'), { username: 'Bob' });
    return denied(batch.commit());
});
await check('al bezette naam: geweigerd', () => {
    const batch = writeBatch(bob.db);
    batch.set(doc(bob.db, 'usernames/alice'), { uid: 'bob' });
    batch.set(doc(bob.db, 'users/bob'), { username: 'alice' });
    return denied(batch.commit());
});
await check('vrije naam reserveren', () => {
    const batch = writeBatch(bob.db);
    batch.set(doc(bob.db, 'usernames/bob'), { uid: 'bob' });
    batch.set(doc(bob.db, 'users/bob'), { username: 'bob' }, { merge: true });
    return allowed(batch.commit());
});
await check('naam wijzigen geeft de oude vrij', async () => {
    const batch = writeBatch(bob.db);
    batch.set(doc(bob.db, 'usernames/bobby'), { uid: 'bob' });
    batch.set(doc(bob.db, 'users/bob'), { username: 'bobby' }, { merge: true });
    batch.delete(doc(bob.db, 'usernames/bob'));
    await batch.commit();
    assert.equal((await getDoc(doc(anon.db, 'usernames/bob'))).exists(), false);
});
await check('andermans naam vrijgeven: geweigerd', () => denied(deleteDoc(doc(bob.db, 'usernames/alice'))));
await check('lijst van alle gebruikersnamen opvragen: geweigerd', () => denied(getDocs(collection(bob.db, 'usernames'))));
await check('andermans gebruikersdocument wijzigen: geweigerd', () => denied(setDoc(doc(bob.db, 'users/alice'), { username: 'bobby' })));

console.log('\nAccount verwijderen (als Bob)');
await check('foto-adressen voor de beheerder vastleggen', () => allowed(setDoc(doc(collection(bob.db, 'photoDeletions')), { imageUrls: ['https://res.cloudinary.com/x.jpg'], createdAt: serverTimestamp() })));
await check('foto-adressen met extra velden: geweigerd', () => denied(setDoc(doc(collection(bob.db, 'photoDeletions')), { imageUrls: [], uid: 'bob', createdAt: serverTimestamp() })));
await check('foto-adressen lezen: geweigerd', () => denied(getDocs(collection(bob.db, 'photoDeletions'))));
await check('andermans garen verwijderen: geweigerd', () => denied(deleteDoc(doc(bob.db, 'yarn/ya'))));
await check('eigen garen verwijderen', () => allowed(deleteDoc(doc(bob.db, 'yarn/kopie-y'))));
await check('andermans gebruikersdocument verwijderen: geweigerd', () => denied(deleteDoc(doc(bob.db, 'users/alice'))));
await check('alle eigen ontwerpen één voor één verwijderen, daarna de teller', async () => {
    const own = (await getDocs(collection(bob.db, 'amigurumi'))).docs.filter((d) => d.data().user_id === 'bob');
    for (const design of own) await allowed(removeDesign(bob, 'bob', design.id));
    assert.equal(await usageOf(bob, 'bob'), 0);
    await allowed(deleteDoc(doc(bob.db, 'usage/bob')));
});
await check('gebruikersnaam en gebruikersdocument samen verwijderen', async () => {
    const batch = writeBatch(bob.db);
    batch.delete(doc(bob.db, 'usernames/bobby'));
    batch.delete(doc(bob.db, 'users/bob'));
    await allowed(batch.commit());
    assert.equal((await getDoc(doc(anon.db, 'usernames/bobby'))).exists(), false);
});

console.log('\nOverig');
await check('onbekende collectie: geweigerd', () => denied(setDoc(doc(bob.db, 'geheim/x'), { a: 1 })));

await Promise.all([anon, bob, alice, carol, dave].map(({ app }) => deleteApp(app)));
summary();
process.exit();
