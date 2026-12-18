import { deleteUser, EmailAuthProvider, reauthenticateWithCredential, User } from 'firebase/auth';
import {
    collection, doc, DocumentReference, getDoc, getDocs, increment, query, serverTimestamp, where, writeBatch,
} from 'firebase/firestore';
import { db } from '../../firebase-config.js';
import { deleteDesign } from '../designs/designWrites';

// Firestore staat hooguit 500 schrijfacties per batch toe; we blijven er ruim onder.
const BATCH_LIMIT = 400;

async function deleteRefs(refs: DocumentReference[]) {
    for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        refs.slice(i, i + BATCH_LIMIT).forEach((ref) => batch.delete(ref));
        await batch.commit();
    }
}

// Alleen foto's die bij Cloudinary staan; die kan de app zelf niet verwijderen.
const isUploadedPhoto = (url: unknown): url is string => typeof url === 'string' && url.includes('res.cloudinary.com');

// Verwijdert een account met alles wat erbij hoort. Zonder eigen server gebeurt dat hier, in
// de app, in een vaste volgorde die firestore.rules toestaat:
//  1. opnieuw inloggen met het wachtwoord (Firebase eist een recente login, en zo kan niemand
//     op een onbewaakte computer je account weggooien);
//  2. favorieten (met de teller op het ontwerp), volgrelaties (beide kanten) en blokkeringen;
//  3. je foto's van gemaakte amigurumi, je ontwerpen met hun vormen (en de teller), en je garen;
//  4. de adressen van je foto's bij Cloudinary in `photoDeletions`, zodat de beheerder ze
//     daar kan weghalen (de app kan dat niet zelf, zie README);
//  5. je gebruikersnaam en gebruikersdocument, en als laatste het account zelf.
// Mislukt een stap, dan stopt het daar; opnieuw proberen gaat verder met wat er nog is.
// Foto's die anderen van jouw ontwerpen plaatsten, en kopieën die anderen maakten, zijn van
// hen en blijven staan.
export async function deleteAccount(user: User, password: string, username: string | null | undefined) {
    if (!user.email) throw new Error('Account zonder e-mailadres');
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    const uid = user.uid;
    const imageUrls: string[] = [];

    // Favorieten: per stuk de teller op het ontwerp mee omlaag (verplicht volgens de regels).
    const favorites = await getDocs(collection(db, 'users', uid, 'favorites'));
    for (let i = 0; i < favorites.docs.length; i += BATCH_LIMIT / 2) {
        const chunk = favorites.docs.slice(i, i + BATCH_LIMIT / 2);
        const designs = await Promise.all(chunk.map((fav) => getDoc(doc(db, 'amigurumi', fav.id))));
        const batch = writeBatch(db);
        chunk.forEach((fav, index) => {
            batch.delete(fav.ref);
            const design = designs[index];
            if (design.exists() && (design.data().favoriteCount ?? 0) > 0) {
                batch.update(design.ref, { favoriteCount: increment(-1) });
            }
        });
        await batch.commit();
    }

    // Volgrelaties: steeds beide documenten van een paar samen.
    const [following, followers, blocked] = await Promise.all([
        getDocs(collection(db, 'users', uid, 'following')),
        getDocs(collection(db, 'users', uid, 'followers')),
        getDocs(collection(db, 'users', uid, 'blocked')),
    ]);
    await deleteRefs([
        ...following.docs.flatMap((d) => [d.ref, doc(db, 'users', d.id, 'followers', uid)]),
        ...followers.docs.flatMap((d) => [d.ref, doc(db, 'users', d.id, 'following', uid)]),
        ...blocked.docs.map((d) => d.ref),
    ]);

    // Gemaakte amigurumi (foto's).
    const makes = await getDocs(query(collection(db, 'makes'), where('user_id', '==', uid)));
    makes.docs.forEach((d) => isUploadedPhoto(d.data().imageUrl) && imageUrls.push(d.data().imageUrl));
    await deleteRefs(makes.docs.map((d) => d.ref));

    // Ontwerpen: één voor één, met hun vormen en de teller van je ontwerpen (de regels willen
    // per ontwerp precies -1). Daarna de teller zelf, die dan op 0 staat.
    const designs = await getDocs(query(collection(db, 'amigurumi'), where('user_id', '==', uid)));
    designs.docs.forEach((d) => isUploadedPhoto(d.data().imageUrl) && imageUrls.push(d.data().imageUrl));
    for (const design of designs.docs) await deleteDesign({ id: design.id, user_id: uid });
    const usage = await getDoc(doc(db, 'usage', uid));
    if (usage.exists()) await deleteRefs([usage.ref]);

    const yarn = await getDocs(query(collection(db, 'yarn'), where('user_id', '==', uid)));
    await deleteRefs(yarn.docs.map((d) => d.ref));

    // Foto's bij Cloudinary: voor de beheerder (zonder te bewaren van wie ze waren).
    for (let i = 0; i < imageUrls.length; i += 500) {
        const batch = writeBatch(db);
        batch.set(doc(collection(db, 'photoDeletions')), {
            imageUrls: imageUrls.slice(i, i + 500),
            createdAt: serverTimestamp(),
        });
        await batch.commit();
    }

    // Gebruikersnaam vrijgeven en gebruikersdocument weg, in één batch.
    const batch = writeBatch(db);
    if (username) batch.delete(doc(db, 'usernames', username));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();

    await deleteUser(user);
}
