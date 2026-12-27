import { describe, expect, it } from 'vitest';
import { isFirebaseUid, nextEntitlement, premiumFromSubscriber, uidsFromEvent } from './premium.js';

const NOW = Date.parse('2027-01-15T12:00:00Z');
const subscriber = (entitlement, subscription = {}) => ({
    entitlements: entitlement ? { premium: { product_identifier: 'premium_monthly', ...entitlement } } : {},
    subscriptions: { premium_monthly: subscription },
});

describe('premiumFromSubscriber', () => {
    it('lopend abonnement', () => {
        expect(premiumFromSubscriber(subscriber({ expires_date: '2027-02-01T00:00:00Z' }), NOW))
            .toEqual({ active: true, until: new Date('2027-02-01T00:00:00Z'), willRenew: true });
    });
    it('opgezegd maar nog niet afgelopen: nog premium, verlengt niet', () => {
        const result = premiumFromSubscriber(subscriber({ expires_date: '2027-02-01T00:00:00Z' }, { unsubscribe_detected_at: '2027-01-10T00:00:00Z' }), NOW);
        expect(result.active).toBe(true);
        expect(result.willRenew).toBe(false);
    });
    it('afgelopen', () => {
        expect(premiumFromSubscriber(subscriber({ expires_date: '2027-01-01T00:00:00Z' }), NOW))
            .toEqual({ active: false, until: new Date('2027-01-01T00:00:00Z'), willRenew: false });
    });
    it('betaalprobleem: premium tot het eind van de grace period', () => {
        const result = premiumFromSubscriber(subscriber(
            { expires_date: '2027-01-14T00:00:00Z', grace_period_expires_date: '2027-01-30T00:00:00Z' },
            { billing_issues_detected_at: '2027-01-14T00:00:00Z' },
        ), NOW);
        expect(result).toEqual({ active: true, until: new Date('2027-01-30T00:00:00Z'), willRenew: false });
    });
    it('eenmalige aankoop: voor altijd', () => {
        expect(premiumFromSubscriber(subscriber({ expires_date: null }), NOW)).toEqual({ active: true, until: null, willRenew: false });
    });
    it('geen entitlement of geen klant', () => {
        expect(premiumFromSubscriber(subscriber(null), NOW).active).toBe(false);
        expect(premiumFromSubscriber(undefined, NOW).active).toBe(false);
    });
});

describe('nextEntitlement', () => {
    const active = { active: true, until: new Date('2027-02-01T00:00:00Z'), willRenew: true };
    const inactive = { active: false, until: new Date('2027-01-01T00:00:00Z'), willRenew: false };

    it('aankoop: premium via revenuecat, ook boven tester-premium', () => {
        expect(nextEntitlement(null, active)).toEqual({ premium: true, source: 'revenuecat', until: active.until, willRenew: true });
        expect(nextEntitlement({ premium: true, source: 'tester' }, active)?.source).toBe('revenuecat');
    });
    it('afgelopen abonnement: premium uit', () => {
        expect(nextEntitlement({ premium: true, source: 'revenuecat' }, inactive))
            .toEqual({ premium: false, source: 'revenuecat', until: inactive.until, willRenew: false });
    });
    it('tester-premium en geen aankoop: niets veranderen', () => {
        expect(nextEntitlement({ premium: true, source: 'tester' }, inactive)).toBeNull();
    });
    it('nooit gekocht, of al uit: niets veranderen', () => {
        expect(nextEntitlement(null, inactive)).toBeNull();
        expect(nextEntitlement({ premium: false, source: 'revenuecat', willRenew: false }, inactive)).toBeNull();
    });
});

describe('uidsFromEvent', () => {
    it('gewone events: de gebruiker, zonder anonieme ids', () => {
        expect(uidsFromEvent({ type: 'RENEWAL', app_user_id: 'abc123', original_app_user_id: '$RCAnonymousID:xyz' })).toEqual(['abc123']);
    });
    it('TRANSFER: beide kanten', () => {
        expect(uidsFromEvent({ type: 'TRANSFER', transferred_from: ['oud'], transferred_to: ['nieuw'] })).toEqual(['oud', 'nieuw']);
    });
    it('geldige uid', () => {
        expect(isFirebaseUid('ANuM8UArbGNP86lP9yJlhJyrPwC2')).toBe(true);
        expect(isFirebaseUid('../etc')).toBe(false);
        expect(isFirebaseUid('')).toBe(false);
    });
});
