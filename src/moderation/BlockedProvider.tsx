import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { toast } from 'react-toastify';
import { db } from '../../firebase-config.js';
import { useAuth } from '../auth/AuthProvider';
import { useT } from '../i18n/LanguageProvider';

// Gebruikers die jij geblokkeerd hebt: users/{ik}/blocked/{ander} (privé). Hun ontwerpen en
// foto's verdwijnen voor jou uit alle lijsten, en jullie volgen elkaar niet meer: blokkeren
// haalt de volgrelaties in beide richtingen weg, en firestore.rules laten hen jou daarna niet
// opnieuw volgen.

type BlockedContextValue = {
    blockedIds: ReadonlySet<string>;
    block: (targetUid: string) => Promise<void>;
    unblock: (targetUid: string) => Promise<void>;
};

const EMPTY: ReadonlySet<string> = new Set();

const BlockedContext = createContext<BlockedContextValue>({
    blockedIds: EMPTY,
    block: async () => {},
    unblock: async () => {},
});

export function BlockedProvider({ children }: { children: React.ReactNode }) {
    const uid = useAuth().user?.uid;
    const t = useT();
    const [blockedIds, setBlockedIds] = useState<ReadonlySet<string>>(EMPTY);

    useEffect(() => {
        setBlockedIds(EMPTY);
        if (!uid) return;
        return onSnapshot(
            collection(db, 'users', uid, 'blocked'),
            (snapshot) => setBlockedIds(new Set(snapshot.docs.map((d) => d.id))),
            (error) => console.error('Fout bij ophalen van geblokkeerde gebruikers:', error)
        );
    }, [uid]);

    const block = useCallback(async (targetUid: string) => {
        if (!uid || targetUid === uid) return;
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'blocked', targetUid), { createdAt: serverTimestamp() });
        // Volgen in beide richtingen beëindigen. Weghalen van een document dat niet bestaat
        // mag gewoon; de regels kijken alleen of het paar samen verdwijnt.
        batch.delete(doc(db, 'users', uid, 'following', targetUid));
        batch.delete(doc(db, 'users', targetUid, 'followers', uid));
        batch.delete(doc(db, 'users', targetUid, 'following', uid));
        batch.delete(doc(db, 'users', uid, 'followers', targetUid));
        try {
            await batch.commit();
            toast.success(t('block.done'));
        } catch (error) {
            console.error('Fout bij blokkeren:', error);
            toast.error(t('block.error'));
        }
    }, [uid, t]);

    const unblock = useCallback(async (targetUid: string) => {
        if (!uid) return;
        const batch = writeBatch(db);
        batch.delete(doc(db, 'users', uid, 'blocked', targetUid));
        try {
            await batch.commit();
            toast.success(t('block.undone'));
        } catch (error) {
            console.error('Fout bij deblokkeren:', error);
            toast.error(t('block.error'));
        }
    }, [uid, t]);

    const value = useMemo(() => ({ blockedIds, block, unblock }), [blockedIds, block, unblock]);

    return <BlockedContext.Provider value={value}>{children}</BlockedContext.Provider>;
}

export const useBlocked = () => useContext(BlockedContext);
