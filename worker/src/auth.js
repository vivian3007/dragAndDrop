// Wie roept de Worker aan? De app stuurt het ID-token van Firebase Authentication mee
// (Authorization: Bearer ...); dat controleren we met de openbare sleutels van Google.
import { createRemoteJWKSet, jwtVerify } from 'jose';

const GOOGLE_KEYS = createRemoteJWKSet(
    new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

// De uid van de ingelogde gebruiker, of null als het token ontbreekt of niet klopt.
export async function verifiedUid(request, projectId, keys = GOOGLE_KEYS) {
    const header = request.headers.get('Authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return null;
    try {
        const { payload } = await jwtVerify(token, keys, {
            issuer: `https://securetoken.google.com/${projectId}`,
            audience: projectId,
            algorithms: ['RS256'],
        });
        return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
    } catch {
        return null;
    }
}
