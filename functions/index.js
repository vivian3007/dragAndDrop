// Cloud Functions van Stitchify: premium kopen via de App Store (met RevenueCat ertussen), en
// een mail bij elke bugmelding (onderaan).
//
// De app koopt met de RevenueCat-plugin (src/premium/purchases.ts), met de Firebase-uid als
// app-user-id. Wie premium is, staat in entitlements/{uid}; dat document kan de app zelf
// niet schrijven (firestore.rules), alleen deze functies:
//  - syncPremium: de app roept hem aan na kopen of herstellen, voor meteen het juiste resultaat;
//  - revenuecatWebhook: RevenueCat meldt verlengingen, opzeggingen, terugbetalingen enz.
// Beide vragen bij RevenueCat zelf op hoe het zit (GET /v1/subscribers), zodat de volgorde of
// inhoud van events er niet toe doet.
//
// Instellen en deployen: zie README, "Premium kopen (App Store)".
import { timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import nodemailer from 'nodemailer';
import { bugReportMail } from './bugMail.js';
import { isFirebaseUid, nextEntitlement, premiumFromSubscriber, uidsFromEvent } from './premium.js';

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 5 });

// Geheime REST-sleutel van RevenueCat (Project settings → API keys → Secret API key, v1).
const REVENUECAT_SECRET_KEY = defineSecret('REVENUECAT_SECRET_KEY');
// Wat RevenueCat als Authorization-header meestuurt (Integrations → Webhooks).
const REVENUECAT_WEBHOOK_AUTH = defineSecret('REVENUECAT_WEBHOOK_AUTH');

async function fetchSubscriber(uid) {
    const response = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
        headers: { Authorization: `Bearer ${REVENUECAT_SECRET_KEY.value()}`, Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`RevenueCat gaf ${response.status} voor ${uid}`);
    return (await response.json()).subscriber;
}

// Zet entitlements/{uid} gelijk aan wat RevenueCat weet. Geeft terug of de gebruiker premium is.
async function syncUser(uid) {
    const premium = premiumFromSubscriber(await fetchSubscriber(uid));
    const ref = getFirestore().doc(`entitlements/${uid}`);
    const snapshot = await ref.get();
    const existing = snapshot.exists ? snapshot.data() : null;
    const next = nextEntitlement(existing, premium);
    if (next) {
        await ref.set({
            ...next,
            until: next.until ? Timestamp.fromDate(next.until) : null,
            updatedAt: Timestamp.now(),
        });
        logger.info('Premium bijgewerkt', { uid, premium: next.premium, until: next.until, willRenew: next.willRenew });
    }
    return next ? next.premium : existing?.premium === true;
}

export const syncPremium = onCall({ secrets: [REVENUECAT_SECRET_KEY] }, async (request) => {
    const uid = request.auth?.uid;
    if (!uid || !isFirebaseUid(uid)) throw new HttpsError('unauthenticated', 'Log eerst in.');
    try {
        return { premium: await syncUser(uid) };
    } catch (error) {
        logger.error('syncPremium mislukt', { uid, error: String(error) });
        throw new HttpsError('unavailable', 'Premium-status ophalen mislukt.');
    }
});

const sameSecret = (given, expected) => {
    const a = Buffer.from(given ?? '');
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
};

export const revenuecatWebhook = onRequest({ secrets: [REVENUECAT_SECRET_KEY, REVENUECAT_WEBHOOK_AUTH] }, async (req, res) => {
    if (req.method !== 'POST') {
        res.status(405).send('Alleen POST');
        return;
    }
    if (!sameSecret(req.get('Authorization'), REVENUECAT_WEBHOOK_AUTH.value())) {
        res.status(401).send('Geen toegang');
        return;
    }
    const event = req.body?.event;
    const uids = uidsFromEvent(event);
    try {
        // Een mislukte sync geeft 500: dan probeert RevenueCat het later opnieuw.
        await Promise.all(uids.map(syncUser));
        res.status(200).json({ ok: true, users: uids.length });
    } catch (error) {
        logger.error('Webhook mislukt', { type: event?.type, uids, error: String(error) });
        res.status(500).send('Mislukt');
    }
});

// --- Bugmeldingen per mail ---------------------------------------------------------------
// Bij elke nieuwe bugmelding (src/support/BugReportDialog.tsx) een mail aan de beheerder, via
// Gmail. Mag de melder gemaild worden, dan gaat "Beantwoorden" direct naar hem of haar.
// GMAIL_APP_PASSWORD: een app-wachtwoord van dit Gmail-account (zie README, "Bugmeldingen").
const BUG_MAIL_ADDRESS = 'vivian.vlaanderen@gmail.com';
const GMAIL_APP_PASSWORD = defineSecret('GMAIL_APP_PASSWORD');

export const mailBugReport = onDocumentCreated({ document: 'bugReports/{reportId}', secrets: [GMAIL_APP_PASSWORD] }, async (event) => {
    const data = event.data?.data();
    if (!data) return;
    const report = { ...data, createdAt: data.createdAt?.toDate?.() ?? null };

    const reporter = { username: null, email: null };
    try {
        reporter.username = (await getFirestore().doc(`users/${report.reporterUid}`).get()).data()?.username ?? null;
        if (report.contactOk) reporter.email = (await getAuth().getUser(report.reporterUid)).email ?? null;
    } catch (error) {
        logger.warn('Melder niet gevonden', { uid: report.reporterUid, error: String(error) });
    }

    const mail = bugReportMail(event.params.reportId, report, reporter);
    const transport = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: BUG_MAIL_ADDRESS, pass: GMAIL_APP_PASSWORD.value() },
    });
    // Een fout hier logt Cloud Functions; de melding zelf staat dan nog gewoon in Firestore.
    await transport.sendMail({ from: `Stitchify <${BUG_MAIL_ADDRESS}>`, to: BUG_MAIL_ADDRESS, ...mail });
    logger.info('Bugmelding gemaild', { reportId: event.params.reportId });
});
