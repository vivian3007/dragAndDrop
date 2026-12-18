import { collection, doc, getDocs, increment, query, where, writeBatch, type WriteBatch } from 'firebase/firestore';
import { db } from '../../firebase-config.js';

// Alles wat een ontwerp aanmaakt of verwijdert, loopt hierlangs: de teller van je eigen
// ontwerpen (usage/{uid}) moet in dezelfde batch mee, anders weigert firestore.rules het.
// De teller wijst met `lastDesignId` naar het ontwerp waar het om gaat.

const BATCH_LIMIT = 400;

// Zet de teller +1 (nieuw ontwerp) of -1 (verwijderd) in `batch`.
export function countDesign(batch: WriteBatch, uid: string, designId: string, delta: 1 | -1) {
    batch.set(doc(db, 'usage', uid), { designs: increment(delta), lastDesignId: designId }, { merge: true });
}

// Een nieuw, leeg ontwerp (een kopie gaat via saveAmigurumiCopy in copyAmigurumi.ts).
export async function createDesign(amigurumi: Amigurumi) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'amigurumi', amigurumi.id), amigurumi);
    countDesign(batch, amigurumi.user_id, amigurumi.id, 1);
    await batch.commit();
}

// Verwijdert een eigen ontwerp: eerst z'n vormen (de regels kijken of het ontwerp nog van jou
// is), dan het ontwerp zelf met de teller -1. Garen en foto's van anderen blijven staan.
export async function deleteDesign(amigurumi: Pick<Amigurumi, 'id' | 'user_id'>) {
    const shapes = await getDocs(query(collection(db, 'shapes'), where('amigurumi_id', '==', amigurumi.id)));
    for (let i = 0; i < shapes.docs.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        shapes.docs.slice(i, i + BATCH_LIMIT).forEach((shape) => batch.delete(shape.ref));
        await batch.commit();
    }
    const batch = writeBatch(db);
    batch.delete(doc(db, 'amigurumi', amigurumi.id));
    countDesign(batch, amigurumi.user_id, amigurumi.id, -1);
    await batch.commit();
}
