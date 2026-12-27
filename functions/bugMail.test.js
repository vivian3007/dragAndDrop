import { describe, expect, it } from 'vitest';
import { bugReportMail } from './bugMail.js';

const report = {
    description: 'Opslaan lukt niet\nIk tikte op Opslaan en kreeg een fout.',
    contactOk: true,
    page: '/abc/editor',
    appBuild: '20270101-abc',
    platform: 'ios',
    userAgent: 'Mozilla/5.0',
    screen: '390x844@3',
    language: 'nl',
    reporterUid: 'uid123',
    createdAt: new Date('2027-01-15T12:00:00Z'),
};

describe('bugReportMail', () => {
    it('onderwerp met platform en de eerste regel', () => {
        expect(bugReportMail('r1', report, { username: 'bob', email: 'bob@test.nl' }).subject)
            .toBe('Bug in Stitchify (ios): Opslaan lukt niet');
    });
    it('lange eerste regel wordt ingekort', () => {
        const { subject } = bugReportMail('r1', { ...report, description: 'x'.repeat(200) }, { username: null, email: null });
        expect(subject.length).toBeLessThan(100);
        expect(subject.endsWith('…')).toBe(true);
    });
    it('beschrijving, gegevens en link in de tekst', () => {
        const { text } = bugReportMail('r1', report, { username: 'bob', email: 'bob@test.nl' });
        expect(text).toContain('Ik tikte op Opslaan');
        expect(text).toContain('@bob (uid uid123)');
        expect(text).toContain('versie 20270101-abc');
        expect(text).toContain('/abc/editor');
        expect(text).toContain('~2FbugReports~2Fr1');
    });
    it('reply-to alleen als contact mag', () => {
        expect(bugReportMail('r1', report, { username: 'bob', email: 'bob@test.nl' }).replyTo).toBe('bob@test.nl');
        const noContact = bugReportMail('r1', { ...report, contactOk: false }, { username: 'bob', email: 'bob@test.nl' });
        expect(noContact.replyTo).toBeUndefined();
        expect(noContact.text).not.toContain('bob@test.nl');
        expect(noContact.text).toContain('Wil niet gemaild worden');
    });
});
