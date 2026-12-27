// Praten met Firebase vanuit de Worker, zonder Firebase Admin SDK (die draait niet bij
// Cloudflare): een toegangstoken van het service-account, de REST-API van Firestore, en het
// opzoeken van een e-mailadres in Firebase Authentication.
import { importPKCS8, SignJWT } from 'jose';

// --- Waarden van/naar het REST-formaat van Firestore ---------------------------------------

export function toValue(value) {
    if (value === null || value === undefined) return { nullValue: null };
    if (value instanceof Date) return { timestampValue: value.toISOString() };
    if (typeof value === 'boolean') return { booleanValue: value };
    if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
    if (typeof value === 'string') return { stringValue: value };
    if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
    return { mapValue: { fields: toFields(value) } };
}

export const toFields = (object) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, toValue(value)]));

export function fromValue(value) {
    if ('nullValue' in value) return null;
    if ('booleanValue' in value) return value.booleanValue;
    if ('integerValue' in value) return Number(value.integerValue);
    if ('doubleValue' in value) return value.doubleValue;
    if ('stringValue' in value) return value.stringValue;
    if ('timestampValue' in value) return new Date(value.timestampValue);
    if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(fromValue);
    if ('mapValue' in value) return fromFields(value.mapValue.fields ?? {});
    return undefined;
}

export const fromFields = (fields) => Object.fromEntries(Object.entries(fields ?? {}).map(([key, value]) => [key, fromValue(value)]));

// --- Toegangstoken van het service-account -------------------------------------------------

let cachedToken = null;

async function accessToken(env) {
    if (cachedToken && cachedToken.expires > Date.now() + 60_000) return cachedToken.token;
    const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    const key = await importPKCS8(account.private_key, 'RS256');
    const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/cloud-platform' })
        .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
        .setIssuer(account.client_email)
        .setAudience('https://oauth2.googleapis.com/token')
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(key);
    const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    });
    if (!response.ok) throw new Error(`Google-token mislukt: ${response.status} ${await response.text()}`);
    const { access_token, expires_in } = await response.json();
    cachedToken = { token: access_token, expires: Date.now() + expires_in * 1000 };
    return access_token;
}

async function google(env, url, init = {}) {
    const response = await fetch(url, {
        ...init,
        headers: { Authorization: `Bearer ${await accessToken(env)}`, 'Content-Type': 'application/json', ...init.headers },
    });
    return response;
}

// --- Firestore ---------------------------------------------------------------------------

const documentUrl = (env, path) =>
    `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/${path}`;

// Een document als gewoon object, of null als het niet bestaat.
export async function getDocument(env, path) {
    const response = await google(env, documentUrl(env, path));
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Firestore lezen ${path}: ${response.status} ${await response.text()}`);
    return fromFields((await response.json()).fields);
}

// Een document (over)schrijven. Met `fields` alleen die velden; anders het hele document.
export async function setDocument(env, path, data, { fields } = {}) {
    const mask = fields ? '?' + fields.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&') : '';
    const response = await google(env, documentUrl(env, path) + mask, {
        method: 'PATCH',
        body: JSON.stringify({ fields: toFields(data) }),
    });
    if (!response.ok) throw new Error(`Firestore schrijven ${path}: ${response.status} ${await response.text()}`);
}

// --- Firebase Authentication -------------------------------------------------------------

export async function lookupEmail(env, uid) {
    const response = await google(env, `https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:lookup`, {
        method: 'POST',
        body: JSON.stringify({ localId: [uid] }),
    });
    if (!response.ok) throw new Error(`Gebruiker opzoeken: ${response.status}`);
    return (await response.json()).users?.[0]?.email ?? null;
}
