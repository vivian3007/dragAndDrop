import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, Timestamp } from 'firebase/firestore';
import { db } from '../../firebase-config.js';
import { useAuth } from '../auth/AuthProvider';
import { FREE_DESIGN_LIMIT } from './limits';
import { identifyPurchaser } from './purchases';

// Gratis of premium, en hoeveel eigen ontwerpen je hebt.
//  - entitlements/{uid}: premium-status. De beheerder zet die voor testers (in de Firebase-
//    console); na een aankoop in de App Store doet de Worker het (worker/src/index.js). De app
//    leest hem alleen.
//  - usage/{uid}: teller van je eigen ontwerpen (src/designs/designWrites.ts houdt hem bij).
// firestore.rules dwingt beide af; hier is het alleen om de app de juiste knoppen te laten tonen.

type PremiumContextValue = {
    loading: boolean;
    isPremium: boolean;
    // Waar het premium vandaan komt ('tester' of 'revenuecat' = gekocht), tot wanneer (of null),
    // en of een abonnement daarna automatisch verlengt.
    source: string | null;
    until: Date | null;
    willRenew: boolean;
    designCount: number;
    canCreateDesign: boolean;
};

const PremiumContext = createContext<PremiumContextValue>({
    loading: true,
    isPremium: false,
    source: null,
    until: null,
    willRenew: false,
    designCount: 0,
    canCreateDesign: true,
});

type Entitlement = { premium: boolean; source: string | null; until: Date | null; willRenew: boolean };

export function PremiumProvider({ children }: { children: React.ReactNode }) {
    const uid = useAuth().user?.uid;
    const [entitlement, setEntitlement] = useState<Entitlement | null | undefined>(undefined);
    const [designCount, setDesignCount] = useState<number | undefined>(undefined);

    // Aankopen in de iPhone-app horen bij dit account (zie purchases.ts).
    useEffect(() => {
        identifyPurchaser(uid ?? null).catch((error) => console.error('RevenueCat instellen mislukt:', error));
    }, [uid]);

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
                    willRenew: data.willRenew === true,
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
            willRenew: isPremium && !!entitlement?.willRenew,
            designCount: count,
            canCreateDesign: isPremium || count < FREE_DESIGN_LIMIT,
        };
    }, [uid, entitlement, designCount]);

    return <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>;
}

export const usePremium = () => useContext(PremiumContext);
