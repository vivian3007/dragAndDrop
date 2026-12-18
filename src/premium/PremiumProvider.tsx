import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, Timestamp } from 'firebase/firestore';
import { db } from '../../firebase-config.js';
import { useAuth } from '../auth/AuthProvider';
import { FREE_DESIGN_LIMIT } from './limits';

// Gratis of premium, en hoeveel eigen ontwerpen je hebt.
//  - entitlements/{uid}: premium-status. Alleen de beheerder zet die (in de Firebase-console,
//    voor testers; later ook RevenueCat). De app leest hem alleen.
//  - usage/{uid}: teller van je eigen ontwerpen (src/designs/designWrites.ts houdt hem bij).
// firestore.rules dwingt beide af; hier is het alleen om de app de juiste knoppen te laten tonen.

type PremiumContextValue = {
    loading: boolean;
    isPremium: boolean;
    // Waar het premium vandaan komt ('tester', later 'revenuecat'), en tot wanneer (of null).
    source: string | null;
    until: Date | null;
    designCount: number;
    canCreateDesign: boolean;
};

const PremiumContext = createContext<PremiumContextValue>({
    loading: true,
    isPremium: false,
    source: null,
    until: null,
    designCount: 0,
    canCreateDesign: true,
});

type Entitlement = { premium: boolean; source: string | null; until: Date | null };

export function PremiumProvider({ children }: { children: React.ReactNode }) {
    const uid = useAuth().user?.uid;
    const [entitlement, setEntitlement] = useState<Entitlement | null | undefined>(undefined);
    const [designCount, setDesignCount] = useState<number | undefined>(undefined);

    useEffect(() => {
        setEntitlement(undefined);
        setDesignCount(undefined);
        if (!uid) return;
        const stopEntitlement = onSnapshot(
            doc(db, 'entitlements', uid),
            (snapshot) => {
                const data = snapshot.data();
                setEntitlement(data ? {
                    premium: data.premium === true,
                    source: typeof data.source === 'string' ? data.source : null,
                    until: data.until instanceof Timestamp ? data.until.toDate() : null,
                } : null);
            },
            (error) => {
                console.error('Fout bij ophalen van de premium-status:', error);
                setEntitlement(null);
            }
        );
        const stopUsage = onSnapshot(
            doc(db, 'usage', uid),
            (snapshot) => setDesignCount(snapshot.data()?.designs ?? 0),
            (error) => {
                console.error('Fout bij ophalen van het aantal ontwerpen:', error);
                setDesignCount(0);
            }
        );
        return () => {
            stopEntitlement();
            stopUsage();
        };
    }, [uid]);

    const value = useMemo<PremiumContextValue>(() => {
        const isPremium = !!entitlement?.premium && (!entitlement.until || entitlement.until.getTime() > Date.now());
        const count = designCount ?? 0;
        return {
            loading: !!uid && (entitlement === undefined || designCount === undefined),
            isPremium,
            source: isPremium ? entitlement?.source ?? null : null,
            until: isPremium ? entitlement?.until ?? null : null,
            designCount: count,
            canCreateDesign: isPremium || count < FREE_DESIGN_LIMIT,
        };
    }, [uid, entitlement, designCount]);

    return <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>;
}

export const usePremium = () => useContext(PremiumContext);
