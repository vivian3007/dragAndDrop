import { beforeAll, describe, expect, it } from 'vitest';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { verifiedUid } from './auth.js';

// Eigen sleutelpaar in plaats van dat van Google: zo maken we tokens zoals Firebase ze maakt.
let keys;
let privateKey;
let otherKey;

beforeAll(async () => {
    const pair = await generateKeyPair('RS256');
    privateKey = pair.privateKey;
    keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256' }] });
    otherKey = (await generateKeyPair('RS256')).privateKey;
});

const token = ({ key = privateKey, project = 'stitchify-test', sub = 'bob', expires = '1h' } = {}) =>
    new SignJWT({}).setProtectedHeader({ alg: 'RS256', kid: 'k1' })
        .setIssuer(`https://securetoken.google.com/${project}`).setAudience(project)
        .setSubject(sub).setIssuedAt().setExpirationTime(expires).sign(key);

const request = (value) => new Request('https://api.test', { headers: value ? { Authorization: `Bearer ${value}` } : {} });

describe('verifiedUid', () => {
    it('geldig token: de uid', async () => {
        expect(await verifiedUid(request(await token()), 'stitchify-test', keys)).toBe('bob');
    });
    it('geen token, verkeerde sleutel, ander project of verlopen: null', async () => {
        expect(await verifiedUid(request(null), 'stitchify-test', keys)).toBeNull();
        expect(await verifiedUid(request(await token({ key: otherKey })), 'stitchify-test', keys)).toBeNull();
        expect(await verifiedUid(request(await token({ project: 'ander-project' })), 'stitchify-test', keys)).toBeNull();
        expect(await verifiedUid(request(await token({ expires: '-1m' })), 'stitchify-test', keys)).toBeNull();
    });
});
