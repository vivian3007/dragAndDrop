// Van wat RevenueCat over een klant weet naar het document entitlements/{uid} in Firestore.
// Zonder Firebase-imports, zodat het los te testen is (premium.test.js, via npm test).

// Id van het entitlement in het RevenueCat-dashboard (Product catalog → Entitlements).
export const ENTITLEMENT_ID = 'premium';

const time = (value) => {
    const ms = value ? Date.parse(value) : NaN;
    return Number.isNaN(ms) ? null : ms;
};

// Een geldige Firebase-uid, en geen anoniem RevenueCat-id ($RCAnonymousID:...).
export const isFirebaseUid = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);

// Het premium-entitlement van een klant (het `subscriber`-object van GET /v1/subscribers).
//  - active: nu premium (een opzegging telt pas als de periode voorbij is; een betaalprobleem
//    pas na de grace period van Apple);
//  - until: einde van de huidige periode, of null bij een eenmalige aankoop (voor altijd);
//  - willRenew: of het abonnement automatisch verlengt.
export function premiumFromSubscriber(subscriber, now = Date.now()) {
    const entitlement = subscriber?.entitlements?.[ENTITLEMENT_ID];
    if (!entitlement) return { active: false, until: null, willRenew: false };

    const expires = time(entitlement.expires_date);
    const grace = time(entitlement.grace_period_expires_date);
    if (entitlement.expires_date == null) return { active: true, until: null, willRenew: false };

    const until = Math.max(expires ?? 0, grace ?? 0);
    const subscription = subscriber.subscriptions?.[entitlement.product_identifier];
    const willRenew = !!subscription && !subscription.unsubscribe_detected_at && !subscription.billing_issues_detected_at
        && !subscription.refunded_at;
    return { active: until > now, until: new Date(until), willRenew: until > now && willRenew };
}

// Wat er in entitlements/{uid} moet komen, of null als het document moet blijven zoals het is.
// Premium van een tester (source 'tester', door de beheerder gezet) blijft staan als er geen
// aankoop is; een aankoop gaat wel boven een tester-premium.
export function nextEntitlement(existing, premium) {
    if (premium.active) {
        return { premium: true, source: 'revenuecat', until: premium.until, willRenew: premium.willRenew };
    }
    if (existing?.source === 'revenuecat' && (existing.premium === true || existing.willRenew === true)) {
        return { premium: false, source: 'revenuecat', until: premium.until ?? existing.until ?? null, willRenew: false };
    }
    return null;
}

// Om wie gaat een webhook-event van RevenueCat. Bij TRANSFER (aankopen die naar een ander
// account gaan, na "Aankopen herstellen") allebei de kanten.
export function uidsFromEvent(event) {
    const ids = event?.type === 'TRANSFER'
        ? [...(event.transferred_from ?? []), ...(event.transferred_to ?? [])]
        : [event?.app_user_id, event?.original_app_user_id];
    return [...new Set(ids.filter(isFirebaseUid))];
}
