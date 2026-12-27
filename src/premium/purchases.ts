import { Capacitor } from '@capacitor/core';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from '../../firebase-config.js';

// Premium kopen in de iPhone-app, via In-App Purchase van Apple met RevenueCat ertussen.
// RevenueCat kent de gebruiker onder zijn Firebase-uid. Na een aankoop zet de Cloud Function
// syncPremium (functions/index.js) entitlements/{uid}; PremiumProvider ziet dat vanzelf.
// Op het web en Android kan kopen (nog) niet: purchasesAvailable() is daar false.
//
// VITE_REVENUECAT_IOS_KEY: de publieke Apple-sleutel van RevenueCat (Project settings → API
// keys, begint met appl_). Mag in de app staan; zonder sleutel is kopen uitgeschakeld.

const IOS_KEY = import.meta.env.VITE_REVENUECAT_IOS_KEY;

export const purchasesAvailable = () =>
    Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('Purchases') && !!IOS_KEY;

// Pas laden als het nodig is: op het web hoort de plugin niet in de bundle.
const plugin = async () => (await import('@revenuecat/purchases-capacitor')).Purchases;

let configured: Promise<void> | null = null;
let currentUid: string | null = null;

// De ingelogde gebruiker doorgeven (null bij uitloggen). Aankopen horen bij dat account.
export async function identifyPurchaser(uid: string | null) {
    if (!purchasesAvailable() || uid === currentUid) return;
    const Purchases = await plugin();
    if (!configured) {
        if (!uid) return;
        currentUid = uid;
        configured = Purchases.configure({ apiKey: IOS_KEY!, appUserID: uid });
        await configured;
        return;
    }
    await configured;
    currentUid = uid;
    try {
        if (uid) await Purchases.logIn({ appUserID: uid });
        else await Purchases.logOut();
    } catch (error) {
        // logOut weigert als er al geen gebruiker is; dat is goed.
        console.warn('RevenueCat: wisselen van gebruiker mislukt:', error);
    }
}

async function ready() {
    if (!configured) throw new Error('RevenueCat is nog niet ingesteld (niet ingelogd?)');
    await configured;
    return plugin();
}

export type PremiumPackage = {
    id: string;
    title: string;
    price: string;
    // ISO 8601-periode van een abonnement (P1M, P1Y), of null bij een eenmalige aankoop.
    period: string | null;
};

// Wat er te koop is: het "current" offering uit het RevenueCat-dashboard.
export async function loadPackages(): Promise<PremiumPackage[]> {
    const Purchases = await ready();
    const offerings = await Purchases.getOfferings();
    return (offerings.current?.availablePackages ?? []).map((pkg) => ({
        id: pkg.identifier,
        title: pkg.product.title,
        price: pkg.product.priceString,
        period: pkg.product.subscriptionPeriod ?? null,
    }));
}

// Na kopen of herstellen: de server de premium-status laten bijwerken. Lukt dat niet, dan
// komt het alsnog via de webhook van RevenueCat (meestal binnen een minuut).
async function syncWithServer(): Promise<boolean | null> {
    try {
        const sync = httpsCallable<void, { premium: boolean }>(getFunctions(app, 'europe-west1'), 'syncPremium');
        return (await sync()).data.premium;
    } catch (error) {
        console.error('syncPremium mislukt:', error);
        return null;
    }
}

export type PurchaseResult = 'purchased' | 'cancelled' | 'pending';

export async function buyPackage(id: string): Promise<PurchaseResult> {
    const Purchases = await ready();
    const offerings = await Purchases.getOfferings();
    const aPackage = offerings.current?.availablePackages.find((pkg) => pkg.identifier === id);
    if (!aPackage) throw new Error(`Pakket ${id} niet gevonden`);
    try {
        await Purchases.purchasePackage({ aPackage });
    } catch (error) {
        if ((error as { userCancelled?: boolean }).userCancelled) return 'cancelled';
        throw error;
    }
    return (await syncWithServer()) === false ? 'pending' : 'purchased';
}

// "Aankopen herstellen" (verplicht van Apple): bv. op een nieuwe telefoon. Geeft terug of je
// daarna premium bent (null als de server het nog niet weet).
export async function restorePurchases(): Promise<boolean | null> {
    const Purchases = await ready();
    await Purchases.restorePurchases();
    return syncWithServer();
}

// Waar je je abonnement opzegt of wijzigt (bij Apple).
export async function managementUrl(): Promise<string> {
    const fallback = 'https://apps.apple.com/account/subscriptions';
    try {
        const Purchases = await ready();
        return (await Purchases.getCustomerInfo()).customerInfo.managementURL ?? fallback;
    } catch {
        return fallback;
    }
}
