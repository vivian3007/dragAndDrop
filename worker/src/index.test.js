import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportPKCS8, generateKeyPair } from 'jose';
import { checkCloudinaryUsage, handle, sameSecret, sendWeeklyStats } from './index.js';

// Nagebootste buitenwereld: RevenueCat, Google (token, Firestore, Auth) en Resend. Alle
// documenten staan in `docs` (in REST-formaat), verzonden mails in `mails`.
let docs;
let mails;
let subscriber;
let cloudinaryUsage;

const fields = (object) => Object.fromEntries(Object.entries(object).map(([k, v]) => [k,
    v instanceof Date ? { timestampValue: v.toISOString() }
        : typeof v === 'boolean' ? { booleanValue: v }
            : v === null ? { nullValue: null } : { stringValue: v }]));

function fakeFetch(url, init = {}) {
    const u = new URL(url);
    const reply = (status, body) => Promise.resolve(new Response(JSON.stringify(body), { status }));
    if (u.host === 'oauth2.googleapis.com') return reply(200, { access_token: 'google-token', expires_in: 3600 });
    if (u.host === 'api.revenuecat.com') return reply(200, { subscriber });
    if (u.host === 'api.cloudinary.com') return reply(200, cloudinaryUsage);
    if (u.host === 'api.resend.com') {
        mails.push(JSON.parse(init.body));
        return reply(200, { id: 'mail1' });
    }
    if (u.host === 'identitytoolkit.googleapis.com' && u.pathname.endsWith(':batchGet')) {
        return reply(200, { users: [{ createdAt: String(Date.now() - 86400000) }, { createdAt: '1000', lastLoginAt: '1000' }] });
    }
    if (u.host === 'identitytoolkit.googleapis.com') return reply(200, { users: [{ email: 'bob@test.nl' }] });
    if (u.pathname.endsWith(':runQuery')) {
        // Nagebootst: elke collectie heeft 2 documenten van gisteren; 'makes' faalt.
        const query = JSON.parse(init.body).structuredQuery;
        if (query.from[0].collectionId === 'makes') return reply(400, { error: 'index' });
        const yesterday = { fields: { createdAt: { timestampValue: new Date(Date.now() - 86400000).toISOString() } } };
        return reply(200, [{ document: yesterday }, { document: yesterday }, { readTime: 'x' }]);
    }
    if (u.pathname.endsWith(':runAggregationQuery')) {
        // Nagebootst: met een filter 2, zonder 10; 'makes' faalt (bv. een ontbrekende index).
        const query = JSON.parse(init.body).structuredAggregationQuery.structuredQuery;
        if (query.from[0].collectionId === 'makes') return reply(400, { error: 'index' });
        return reply(200, [{ result: { aggregateFields: { n: { integerValue: query.where ? '2' : '10' } } } }]);
    }
    if (u.host === 'firestore.googleapis.com') {
        const path = decodeURIComponent(u.pathname.split('/documents/')[1]);
        if ((init.method ?? 'GET') === 'GET') return docs[path] ? reply(200, { fields: docs[path] }) : reply(404, {});
        const body = JSON.parse(init.body).fields;
        const mask = u.searchParams.getAll('updateMask.fieldPaths');
        docs[path] = mask.length ? { ...docs[path], ...body } : body;
        return reply(200, {});
    }
    throw new Error(`Onverwachte fetch: ${url}`);
}

let serviceAccount;
const env = () => ({
    FIREBASE_PROJECT_ID: 'stitchify-test',
    FIREBASE_SERVICE_ACCOUNT: serviceAccount,
    REVENUECAT_SECRET_KEY: 'rc-secret',
    REVENUECAT_WEBHOOK_AUTH: 'webhook-geheim',
    RESEND_API_KEY: 'resend-key',
    BUG_MAIL_TO: 'beheer@test.nl',
    CLOUDINARY_CLOUD_NAME: 'demo',
    ADMIN_UIDS: 'admin1, admin2',
    CLOUDINARY_API_KEY: 'k',
    CLOUDINARY_API_SECRET: 's',
    ALLOWED_ORIGINS: 'https://app.test,capacitor://localhost',
});
// Tokencontrole zelf staat in auth.test.js; hier: "Bearer <uid>" is ingelogd als <uid>.
const verify = async (request) => request.headers.get('Authorization')?.replace('Bearer ', '') || null;
const post = (path, body, headers = {}) => handle(new Request(`https://api.test${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body ?? {}),
}), env(), { verify });

beforeEach(async () => {
    const { privateKey } = await generateKeyPair('RS256', { extractable: true });
    serviceAccount = JSON.stringify({ client_email: 'sa@test.iam.gserviceaccount.com', private_key: await exportPKCS8(privateKey) });
    docs = {};
    mails = [];
    subscriber = { entitlements: {}, subscriptions: {} };
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
});
afterEach(() => vi.unstubAllGlobals());

describe('router', () => {
    it('zonder inlog: 401', async () => {
        expect((await post('/premium/sync')).status).toBe(401);
        expect((await post('/bug-report/notify', { id: 'r1' })).status).toBe(401);
    });
    it('onbekende route: 404, GET: 405', async () => {
        expect((await post('/geheim', {}, { Authorization: 'Bearer bob' })).status).toBe(404);
        expect((await handle(new Request('https://api.test/premium/sync'), env(), { verify })).status).toBe(405);
    });
    it('CORS alleen voor toegestane herkomst', async () => {
        const preflight = (origin) => handle(new Request('https://api.test/premium/sync', { method: 'OPTIONS', headers: { Origin: origin } }), env(), { verify });
        expect((await preflight('capacitor://localhost')).headers.get('Access-Control-Allow-Origin')).toBe('capacitor://localhost');
        expect((await preflight('https://kwaadwillend.test')).headers.get('Access-Control-Allow-Origin')).toBeNull();
    });
});

describe('/premium/sync', () => {
    it('gekocht: entitlement wordt gezet', async () => {
        subscriber = {
            entitlements: { premium: { expires_date: '2099-01-01T00:00:00Z', product_identifier: 'm' } },
            subscriptions: { m: {} },
        };
        const response = await post('/premium/sync', {}, { Authorization: 'Bearer bob' });
        expect(await response.json()).toEqual({ premium: true });
        expect(docs['entitlements/bob'].source).toEqual({ stringValue: 'revenuecat' });
        expect(docs['entitlements/bob'].willRenew).toEqual({ booleanValue: true });
        expect(docs['entitlements/bob'].until).toEqual({ timestampValue: '2099-01-01T00:00:00.000Z' });
    });
    it('tester zonder aankoop blijft tester', async () => {
        docs['entitlements/bob'] = fields({ premium: true, source: 'tester' });
        expect(await (await post('/premium/sync', {}, { Authorization: 'Bearer bob' })).json()).toEqual({ premium: true });
        expect(docs['entitlements/bob'].source).toEqual({ stringValue: 'tester' });
    });
});

describe('/premium/webhook', () => {
    it('verkeerd wachtwoord: 401', async () => {
        expect((await post('/premium/webhook', { event: { app_user_id: 'bob' } }, { Authorization: 'fout' })).status).toBe(401);
    });
    it('afgelopen abonnement zet premium uit', async () => {
        docs['entitlements/bob'] = fields({ premium: true, source: 'revenuecat' });
        subscriber = { entitlements: { premium: { expires_date: '2020-01-01T00:00:00Z', product_identifier: 'm' } }, subscriptions: { m: {} } };
        const response = await post('/premium/webhook', { event: { type: 'EXPIRATION', app_user_id: 'bob' } }, { Authorization: 'webhook-geheim' });
        expect(response.status).toBe(200);
        expect(docs['entitlements/bob'].premium).toEqual({ booleanValue: false });
    });
});

describe('/bug-report/notify', () => {
    const report = { description: 'Opslaan lukt niet', contactOk: true, page: '/home', appBuild: 'b1', platform: 'ios', userAgent: 'UA', screen: '1x1@1', language: 'nl', reporterUid: 'bob', createdAt: new Date('2027-01-01T10:00:00Z') };

    it('mailt de melding één keer, met reply-to', async () => {
        docs['bugReports/r1'] = fields(report);
        docs['users/bob'] = fields({ username: 'bob' });
        expect(await (await post('/bug-report/notify', { id: 'r1' }, { Authorization: 'Bearer bob' })).json()).toEqual({ mailed: true });
        expect(mails).toHaveLength(1);
        expect(mails[0].to).toEqual(['beheer@test.nl']);
        expect(mails[0].reply_to).toBe('bob@test.nl');
        expect(mails[0].text).toContain('@bob');
        expect(docs['bugReports/r1'].mailed).toEqual({ booleanValue: true });
        expect(docs['bugReports/r1'].description).toEqual({ stringValue: 'Opslaan lukt niet' });

        expect(await (await post('/bug-report/notify', { id: 'r1' }, { Authorization: 'Bearer bob' })).json()).toEqual({ mailed: false });
        expect(mails).toHaveLength(1);
    });
    it('andermans melding: 403, onbekend: 404, rare id: 400', async () => {
        docs['bugReports/r1'] = fields(report);
        expect((await post('/bug-report/notify', { id: 'r1' }, { Authorization: 'Bearer carol' })).status).toBe(403);
        expect((await post('/bug-report/notify', { id: 'r2' }, { Authorization: 'Bearer bob' })).status).toBe(404);
        expect((await post('/bug-report/notify', { id: '../users/bob' }, { Authorization: 'Bearer bob' })).status).toBe(400);
        expect(mails).toHaveLength(0);
    });
});

describe('sameSecret', () => {
    it('alleen precies gelijk', () => {
        expect(sameSecret('abc', 'abc')).toBe(true);
        expect(sameSecret('abd', 'abc')).toBe(false);
        expect(sameSecret('ab', 'abc')).toBe(false);
        expect(sameSecret(null, 'abc')).toBe(false);
        expect(sameSecret('', '')).toBe(false);
    });
});

describe('checkCloudinaryUsage', () => {
    it('mailt bij 75% één keer, en bij 100% opnieuw', async () => {
        cloudinaryUsage = { plan: 'Free', credits: { usage: 10, limit: 25, used_percent: 40 } };
        expect(await checkCloudinaryUsage(env())).toEqual({ percent: 40, notify: null });
        expect(mails).toHaveLength(0);

        cloudinaryUsage.credits.used_percent = 76;
        expect((await checkCloudinaryUsage(env())).notify).toBe(75);
        expect(mails).toHaveLength(1);
        expect(mails[0].subject).toBe('Cloudinary: 76.0% van je tegoed gebruikt');
        expect(mails[0].to).toEqual(['beheer@test.nl']);

        expect((await checkCloudinaryUsage(env())).notify).toBeNull();
        expect(mails).toHaveLength(1);

        cloudinaryUsage.credits.used_percent = 92;
        expect((await checkCloudinaryUsage(env())).notify).toBeNull();
        cloudinaryUsage.credits.used_percent = 100.5;
        expect((await checkCloudinaryUsage(env())).notify).toBe(100);
        expect(mails).toHaveLength(2);
        expect(fetch.mock.calls.find(([url]) => String(url).includes('cloudinary'))[1].headers.Authorization).toBe(`Basic ${btoa('k:s')}`);
    });
});

describe('sendWeeklyStats', () => {
    it('telt per week en mailt het overzicht met html; een mislukt cijfer wordt ?', async () => {
        cloudinaryUsage = { credits: { used_percent: 3.04 } };
        const stats = await sendWeeklyStats(env(), new Date());
        expect(stats.users.total).toBe(2);
        expect(stats.users.perWeek).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
        expect(stats.designs).toEqual({ perWeek: [0, 0, 0, 0, 0, 0, 0, 2], total: 10 });
        // Eén Google-token voor alle verzoeken, en ruim onder de 50 verzoeken van Cloudflare.
        expect(fetch.mock.calls.filter(([url]) => String(url).includes('oauth2')).length).toBeLessThanOrEqual(1);
        expect(fetch.mock.calls.length).toBeLessThan(25);
        expect(stats.makes).toBeUndefined();
        expect(stats.premium).toEqual({ total: 2, bought: 2 });
        expect(mails).toHaveLength(1);
        expect(mails[0].subject).toBe('Stitchify deze week: 1 nieuwe gebruikers, 2 nieuwe patronen');
        expect(mails[0].html).toContain("Foto's van gemaakt werk: niet beschikbaar");
    });
});

describe('/admin/weekly-report', () => {
    it('alleen voor de beheerder', async () => {
        cloudinaryUsage = { credits: { used_percent: 1 } };
        expect((await post('/admin/weekly-report', {}, { Authorization: 'Bearer bob' })).status).toBe(403);
        expect(mails).toHaveLength(0);
        expect(await (await post('/admin/weekly-report', {}, { Authorization: 'Bearer admin1' })).json()).toEqual({ sent: true });
        expect(mails).toHaveLength(1);
    });
});
