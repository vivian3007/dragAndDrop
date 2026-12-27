import { describe, expect, it } from 'vitest';
import { nextNotification, usageMail, usedPercent } from './cloudinaryUsage.js';

describe('usedPercent', () => {
    it('credits (gratis abonnement)', () => {
        expect(usedPercent({ credits: { usage: 20, limit: 25, used_percent: 80 } })).toBe(80);
        expect(usedPercent({ credits: { usage: 5, limit: 25 } })).toBe(20);
    });
    it('zonder credits: het hoogste van opslag, verkeer en bewerkingen', () => {
        expect(usedPercent({ storage: { used_percent: 13.6 }, bandwidth: { used_percent: 27.3 }, transformations: { used_percent: 25.4 } })).toBe(27.3);
    });
    it('onbekend antwoord: null', () => {
        expect(usedPercent({})).toBeNull();
        expect(usedPercent(null)).toBeNull();
    });
});

describe('nextNotification', () => {
    it('onder 75%: niets', () => {
        expect(nextNotification(40, [])).toEqual({ notify: null, notified: [] });
    });
    it('75% bereikt: één keer melden', () => {
        expect(nextNotification(76, [])).toEqual({ notify: 75, notified: [75] });
        expect(nextNotification(80, [75])).toEqual({ notify: null, notified: [75] });
    });
    it('daarna 100%, niet bij 90%', () => {
        expect(nextNotification(91, [75])).toEqual({ notify: null, notified: [75] });
        expect(nextNotification(100, [75])).toEqual({ notify: 100, notified: [75, 100] });
    });
    it('sprong over beide drempels: alleen de hoogste', () => {
        expect(nextNotification(104, [])).toEqual({ notify: 100, notified: [75, 100] });
    });
    it('nieuwe periode: weer van voren af aan', () => {
        expect(nextNotification(5, [75, 100])).toEqual({ notify: null, notified: [] });
        expect(nextNotification(77, [])).toEqual({ notify: 75, notified: [75] });
    });
    it('geen percentage: niets veranderen', () => {
        expect(nextNotification(null, [75])).toEqual({ notify: null, notified: [75] });
    });
});

describe('usageMail', () => {
    it('onderwerp en cijfers', () => {
        const mail = usageMail(78.4, 75, { plan: 'Free', last_updated: '2027-01-10', credits: { usage: 19.6, limit: 25 }, storage: { usage: 3.2e9, used_percent: 12.8 } }, 'kxx5zrnd');
        expect(mail.subject).toBe('Cloudinary: 78.4% van je tegoed gebruikt');
        expect(mail.text).toContain('Credits: 19.6 van 25');
        expect(mail.text).toContain('Opslag: 3.20 GB (12.8%)');
        expect(mail.text).toContain('console/kxx5zrnd/usage');
    });
});
