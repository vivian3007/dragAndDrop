// Cloudflare Worker van Stitchify: wat de app niet zelf mag of kan.
//  POST /premium/sync        na kopen of herstellen in de iPhone-app: premium-status bijwerken
//  POST /premium/webhook     RevenueCat meldt verlengingen, opzeggingen, terugbetalingen
//  POST /bug-report/notify   na een bugmelding (staat al in Firestore): mail aan de beheerder
//  elke dag (cron)           verbruik bij Cloudinary controleren: mail bij 75% en 90%
//
// premium: wie premium is, staat in entitlements/{uid}; dat kan de app zelf niet schrijven
// (firestore.rules), alleen de Worker, met het service-account. Hij vraagt bij RevenueCat zelf op
// hoe het zit (GET /v1/subscribers), zodat de volgorde of inhoud van events er niet toe doet.
//
// Instellen en deployen: zie README, "Server (Cloudflare Worker)".
import { verifiedUid } from './auth.js';
import { bugReportMail } from './bugMail.js';
import { nextNotification, usageMail, usedPercent } from './cloudinaryUsage.js';
import { getDocument, lookupEmail, setDocument } from './google.js';
import { isFirebaseUid, nextEntitlement, premiumFromSubscriber, uidsFromEvent } from './premium.js';

// --- Antwoorden en CORS --------------------------------------------------------------------

function corsHeaders(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);
    if (!origin || !allowed.includes(origin)) return {};
    return {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
    };
}

const json = (request, env, status, body) => new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(request, env) },
});

// Vergelijken zonder dat de duur verraadt hoeveel tekens er klopten.
export function sameSecret(given, expected) {
    if (typeof given !== 'string' || typeof expected !== 'string' || !expected) return false;
    const a = new TextEncoder().encode(given);
    const b = new TextEncoder().encode(expected);
    let diff = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
    return diff === 0;
}

// --- Premium -----------------------------------------------------------------------------

async function fetchSubscriber(env, uid) {
    const response = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
        headers: { Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`, Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`RevenueCat gaf ${response.status} voor ${uid}`);
    return (await response.json()).subscriber;
}

// Zet entitlements/{uid} gelijk aan wat RevenueCat weet. Geeft terug of de gebruiker premium is.
async function syncUser(env, uid) {
    const premium = premiumFromSubscriber(await fetchSubscriber(env, uid));
    const existing = await getDocument(env, `entitlements/${uid}`);
    const next = nextEntitlement(existing, premium);
    if (next) {
        await setDocument(env, `entitlements/${uid}`, { ...next, updatedAt: new Date() });
        console.log('Premium bijgewerkt', uid, next.premium, next.until, next.willRenew);
    }
    return next ? next.premium : existing?.premium === true;
}

async function premiumSync(request, env, uid) {
    try {
        return json(request, env, 200, { premium: await syncUser(env, uid) });
    } catch (error) {
        console.error('premium/sync mislukt', uid, String(error));
        return json(request, env, 503, { error: 'unavailable' });
    }
}

async function premiumWebhook(request, env) {
    if (!sameSecret(request.headers.get('Authorization'), env.REVENUECAT_WEBHOOK_AUTH)) {
        return json(request, env, 401, { error: 'unauthorized' });
    }
    const event = (await request.json().catch(() => null))?.event;
    const uids = uidsFromEvent(event);
    try {
        // Een mislukte sync geeft 500: dan probeert RevenueCat het later opnieuw.
        await Promise.all(uids.map((uid) => syncUser(env, uid)));
        return json(request, env, 200, { ok: true, users: uids.length });
    } catch (error) {
        console.error('Webhook mislukt', event?.type, uids, String(error));
        return json(request, env, 500, { error: 'failed' });
    }
}

// --- Bugmeldingen ------------------------------------------------------------------------

async function sendMail(env, mail) {
    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            from: env.MAIL_FROM || 'Stitchify <onboarding@resend.dev>',
            to: [env.BUG_MAIL_TO],
            subject: mail.subject,
            text: mail.text,
            ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        }),
    });
    if (!response.ok) throw new Error(`Resend gaf ${response.status}: ${await response.text()}`);
}

// De app heeft de melding al in Firestore gezet (firestore.rules controleert hem); hier alleen
// de mail, één keer per melding (`mailed`), en alleen voor je eigen melding.
async function bugReportNotify(request, env, uid) {
    const id = (await request.json().catch(() => null))?.id;
    if (typeof id !== 'string' || !/^[A-Za-z0-9]{1,64}$/.test(id)) return json(request, env, 400, { error: 'bad-request' });
    try {
        const report = await getDocument(env, `bugReports/${id}`);
        if (!report) return json(request, env, 404, { error: 'not-found' });
        if (report.reporterUid !== uid) return json(request, env, 403, { error: 'forbidden' });
        if (report.mailed === true) return json(request, env, 200, { mailed: false });

        const reporter = { username: null, email: null };
        try {
            reporter.username = (await getDocument(env, `users/${uid}`))?.username ?? null;
            if (report.contactOk) reporter.email = await lookupEmail(env, uid);
        } catch (error) {
            console.warn('Melder niet gevonden', uid, String(error));
        }

        await sendMail(env, bugReportMail(id, report, reporter));
        await setDocument(env, `bugReports/${id}`, { mailed: true }, { fields: ['mailed'] });
        return json(request, env, 200, { mailed: true });
    } catch (error) {
        console.error('Bugmelding mailen mislukt', id, String(error));
        return json(request, env, 503, { error: 'unavailable' });
    }
}

// --- Verbruik bij Cloudinary (dagelijks) -------------------------------------------------

// Wat al gemeld is, staat in admin/cloudinaryUsage (firestore.rules: niemand anders kan erbij).
export async function checkCloudinaryUsage(env) {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/usage`, {
        headers: { Authorization: `Basic ${btoa(`${env.CLOUDINARY_API_KEY}:${env.CLOUDINARY_API_SECRET}`)}` },
    });
    if (!response.ok) throw new Error(`Cloudinary gaf ${response.status}: ${await response.text()}`);
    const usage = await response.json();
    const percent = usedPercent(usage);

    const state = await getDocument(env, 'admin/cloudinaryUsage');
    const { notify, notified } = nextNotification(percent, Array.isArray(state?.notified) ? state.notified : []);
    if (notify !== null) await sendMail(env, usageMail(percent, notify, usage, env.CLOUDINARY_CLOUD_NAME));
    await setDocument(env, 'admin/cloudinaryUsage', { notified, percent, checkedAt: new Date() });
    console.log('Cloudinary-verbruik', percent, notify === null ? 'geen mail' : `mail bij ${notify}%`);
    return { percent, notify };
}

// --- Router ------------------------------------------------------------------------------

export async function handle(request, env, { verify = verifiedUid } = {}) {
    const { pathname } = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    if (request.method !== 'POST') return json(request, env, 405, { error: 'method-not-allowed' });

    if (pathname === '/premium/webhook') return premiumWebhook(request, env);

    const routes = { '/premium/sync': premiumSync, '/bug-report/notify': bugReportNotify };
    const route = routes[pathname];
    if (!route) return json(request, env, 404, { error: 'not-found' });

    const uid = await verify(request, env.FIREBASE_PROJECT_ID);
    if (!uid || !isFirebaseUid(uid)) return json(request, env, 401, { error: 'unauthenticated' });
    return route(request, env, uid);
}

export default {
    fetch: handle,
    scheduled(event, env, ctx) {
        ctx.waitUntil(checkCloudinaryUsage(env).catch((error) => console.error('Cloudinary-controle mislukt', String(error))));
    },
};
