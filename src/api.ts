import { auth } from '../firebase-config.js';

// De Cloudflare Worker van Stitchify (worker/src/index.js): premium bijwerken na een aankoop,
// en bugmeldingen mailen. VITE_API_URL is zijn adres (https://stitchify-api.<jouw-naam>.workers.dev);
// zonder adres doet apiPost niets en geeft hij null terug.
const API_URL = import.meta.env.VITE_API_URL?.replace(/\/$/, '');

export const apiAvailable = () => !!API_URL;

// POST naar de Worker, als de ingelogde gebruiker (met het ID-token van Firebase).
export async function apiPost<T>(path: string, body: unknown = {}): Promise<T | null> {
    if (!API_URL) return null;
    const user = auth.currentUser;
    if (!user) throw new Error('Niet ingelogd');
    const response = await fetch(`${API_URL}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${path} gaf ${response.status}`);
    return response.json() as Promise<T>;
}
