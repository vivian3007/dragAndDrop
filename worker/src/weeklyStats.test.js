import { describe, expect, it } from 'vitest';
import { summarizeUsers, WEEK_MS, weeklyMail, weekWindows } from './weeklyStats.js';

const NOW = new Date('2027-01-18T07:00:00Z');
const DAY = 86400000;

describe('weekWindows', () => {
    it('8 aansluitende weken, de laatste eindigt nu', () => {
        const windows = weekWindows(NOW);
        expect(windows).toHaveLength(8);
        expect(windows[7].end).toEqual(NOW);
        expect(windows[7].start).toEqual(new Date(NOW.getTime() - WEEK_MS));
        expect(windows[0].end).toEqual(windows[1].start);
    });
});

describe('summarizeUsers', () => {
    it('totaal, nieuw per week en actief in de laatste week', () => {
        const t = NOW.getTime();
        const users = [
            { createdAt: t - 2 * DAY, lastLoginAt: t - 2 * DAY },
            { createdAt: t - 10 * DAY, lastLoginAt: t - 10 * DAY, lastRefreshAt: new Date(t - DAY).toISOString() },
            { createdAt: t - 100 * DAY, lastLoginAt: t - WEEK_MS - 1 },
        ];
        expect(summarizeUsers(users, weekWindows(NOW))).toEqual({ total: 3, perWeek: [0, 0, 0, 0, 0, 0, 1, 1], active: 2 });
    });
});

describe('weeklyMail', () => {
    const windows = weekWindows(NOW);
    const stats = {
        projectId: 'stitchify-test',
        windows,
        users: { total: 42, perWeek: [1, 2, 0, 3, 4, 2, 3, 5], active: 17 },
        designs: { perWeek: [5, 8, 6, 20, 9, 7, 10, 12], total: 230 },
        makes: { perWeek: [0, 0, 1, 0, 2, 1, 0, 3], total: 40 },
        favorites: { perWeek: [10, 12, 9, 15, 18, 22, 19, 20], total: 300 },
        follows: { perWeek: [1, 0, 2, 1, 3, 2, 2, 4], total: 60 },
        premium: { total: 3, bought: 1 },
        reports: 0,
        bugReports: 2,
        cloudinary: 3.04,
    };

    it('onderwerp met de cijfers van deze week', () => {
        expect(weeklyMail(stats).subject).toBe('Stitchify deze week: 5 nieuwe gebruikers, 12 nieuwe patronen');
    });
    it('platte tekst: tabel en overige cijfers', () => {
        const { text } = weeklyMail(stats);
        expect(text).toMatch(/Nieuwe gebruikers\s+5\s+42/);
        expect(text).toMatch(/Nieuwe patronen\s+12\s+230/);
        expect(text).toContain('Actieve gebruikers deze week: 17');
        expect(text).toContain('Premium: 3 (waarvan gekocht: 1)');
        expect(text).toContain('Cloudinary-tegoed gebruikt: 3,0%');
        expect(text).toContain('11 januari tot 18 januari');
    });
    it('html: tegels met verschil, 4 grafiekjes met 8 staven, hoogste staaf vol', () => {
        const { html } = weeklyMail(stats);
        expect(html).toContain('+2 t.o.v. vorige week');
        expect(html).toContain('+3 t.o.v. vorige week');
        expect(html.match(/title="Week van /g)).toHaveLength(32);
        // Het hoogste punt (20 patronen) is 96px; 12 is 58px.
        expect(html).toMatch(/title="Week van [^"]+: 20"[^>]*>.*?height:96px/s);
        expect(html).toContain('height:58px');
        // Een week met 0 tekent geen staaf.
        expect(html).toMatch(/title="Week van [^"]+: 0" style="[^"]*">\s*<\/td>/);
    });
    it('daling en gelijk', () => {
        const { html } = weeklyMail({ ...stats, favorites: { perWeek: [1, 1, 1, 1, 1, 1, 22, 19], total: 9 }, makes: { perWeek: [0, 0, 0, 0, 0, 0, 2, 2], total: 4 } });
        expect(html).toContain('−3 t.o.v. vorige week');
        expect(html).toContain('gelijk aan vorige week');
    });
    it('ontbrekende cijfers: ? en "niet beschikbaar"', () => {
        const { text, html, subject } = weeklyMail({ projectId: 'x', windows });
        expect(subject).toBe('Stitchify deze week: ? nieuwe gebruikers, ? nieuwe patronen');
        expect(text).toMatch(/Favorieten\s+\?\s+\?/);
        expect(html).toContain('Favorieten: niet beschikbaar');
    });
});
