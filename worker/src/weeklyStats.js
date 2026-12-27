// Weekoverzicht voor de beheerder (worker/src/index.js, op maandag): hoe de app gebruikt wordt,
// met staafgrafiekjes van de afgelopen 8 weken. De mail is HTML met alleen tabellen en inline
// stijlen (zo tonen Gmail en andere mailprogramma's hem goed, zonder externe afbeeldingen),
// met een platte-tekstversie erbij.
// Zonder imports, zodat het los te testen is (weeklyStats.test.js, via npm test).

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export const WEEKS = 8;

// De weken van het overzicht, van oud naar nieuw: [{ start, end }], de laatste eindigt op `now`.
export function weekWindows(now, count = WEEKS) {
    return Array.from({ length: count }, (_, i) => {
        const end = new Date(now.getTime() - (count - 1 - i) * WEEK_MS);
        return { start: new Date(end.getTime() - WEEK_MS), end };
    });
}

// Hoeveel tijdstippen (ms) er in elke week vallen.
export function perWeek(times, windows) {
    return windows.map(({ start, end }) => times.filter((t) => t >= start.getTime() && t < end.getTime()).length);
}

// Gebruikers uit Firebase Authentication: totaal, nieuw per week, en actief in de laatste week.
// Actief = ingelogd of de app geopend (de app ververst dan zijn token: lastRefreshAt).
export function summarizeUsers(users, windows) {
    const last = windows[windows.length - 1];
    const lastSeen = (user) => Math.max(user.lastLoginAt ?? 0, user.lastRefreshAt ? Date.parse(user.lastRefreshAt) || 0 : 0);
    return {
        total: users.length,
        perWeek: perWeek(users.map((user) => user.createdAt ?? 0), windows),
        active: users.filter((user) => lastSeen(user) >= last.start.getTime()).length,
    };
}

// --- Opmaak ------------------------------------------------------------------------------

// Kleuren (gecontroleerd op een wit vlak: datakleur in de tint van Stitchify, tekst, lijnen).
const C = {
    page: '#F1E3E0',
    card: '#FFFFFF',
    text: '#2A1E1B',
    muted: '#6B5E5B',
    line: '#E8DEDB',
    bar: '#A33A50',
};
const FONT = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const CHART_HEIGHT = 96;

const isNumber = (n) => typeof n === 'number' && Number.isFinite(n);
const show = (n) => (isNumber(n) ? n.toLocaleString('nl-NL') : '?');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const day = (d) => d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', timeZone: 'Europe/Amsterdam' });
const longDay = (d) => d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' });

function delta(series) {
    if (!Array.isArray(series) || series.length < 2 || !series.every(isNumber)) return '';
    const diff = series[series.length - 1] - series[series.length - 2];
    if (diff === 0) return 'gelijk aan vorige week';
    return `${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString('nl-NL')} t.o.v. vorige week`;
}

// Cijfertegel: het getal van deze week, met het verschil met vorige week.
function tile(label, series) {
    const value = Array.isArray(series) ? series[series.length - 1] : undefined;
    return `<div style="display:inline-block;vertical-align:top;width:100%;max-width:157px;padding:6px;box-sizing:border-box;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:12px;"><tr><td style="padding:14px 14px 12px;${FONT}font-size:13px;line-height:1.35;">
<div style="font-size:12px;color:${C.muted};">${esc(label)}</div>
<div style="font-size:28px;line-height:34px;font-weight:700;color:${C.text};">${show(value)}</div>
<div style="font-size:11px;color:${C.muted};">${esc(delta(series))}&nbsp;</div>
</td></tr></table></div>`;
}

// Staafgrafiekje van één reeks over de weken: kolommen van max. 18px breed die vanaf één basislijn
// groeien, 4px afgerond aan de bovenkant. Alleen de laatste week en het hoogste punt krijgen een
// getal; de rest staat in de tooltip (title) en in de tabel eronder.
function chart(title, series, windows) {
    if (!Array.isArray(series) || !series.every(isNumber)) {
        return `<div style="${FONT}font-size:13px;color:${C.muted};padding:8px 0;">${esc(title)}: niet beschikbaar</div>`;
    }
    const max = Math.max(...series, 1);
    const maxIndex = series.lastIndexOf(Math.max(...series));
    const last = series.length - 1;
    const cells = series.map((value, i) => {
        const height = value > 0 ? Math.max(3, Math.round((value / max) * CHART_HEIGHT)) : 0;
        const labelled = i === last || (i === maxIndex && value > 0);
        const label = labelled ? `<div style="font-size:11px;line-height:14px;color:${C.text};font-weight:${i === last ? 700 : 400};padding-bottom:2px;">${show(value)}</div>` : '';
        const barStyle = `width:18px;height:${height}px;background:${C.bar};border-radius:4px 4px 0 0;margin:0 auto;font-size:0;line-height:0;`;
        const tooltip = `Week van ${day(windows[i].start)}: ${show(value)}`;
        return `<td valign="bottom" align="center" title="${esc(tooltip)}" style="padding:0 2px;height:${CHART_HEIGHT + 16}px;${FONT}">${label}${height ? `<div style="${barStyle}">&nbsp;</div>` : ''}</td>`;
    }).join('');
    const axis = series.map((_, i) => `<td align="center" style="${FONT}font-size:10px;color:${C.muted};padding-top:4px;">${i === 0 || i === last ? esc(day(windows[i].start)) : ''}</td>`).join('');
    return `<div style="${FONT}font-size:13px;font-weight:600;color:${C.text};padding-bottom:6px;">${esc(title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;">
<tr>${cells}</tr>
<tr>${series.map(() => `<td style="border-top:1px solid ${C.line};font-size:0;line-height:0;height:1px;">&nbsp;</td>`).join('')}</tr>
<tr>${axis}</tr>
</table>`;
}

// Tegels en grafiekkaarten zijn inline-blocks: naast elkaar als het past, anders onder elkaar
// (op een telefoon twee tegels en één grafiek per rij), zonder media queries.
const chartCard = (title, series, windows) => `<div style="display:inline-block;vertical-align:top;width:100%;max-width:314px;padding:6px;box-sizing:border-box;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:12px;"><tr><td style="padding:14px;font-size:13px;line-height:1.35;">${chart(title, series, windows)}</td></tr></table></div>`;

function row(label, week, total) {
    const cell = (v, bold) => `<td align="right" style="${FONT}font-size:13px;color:${C.text};padding:6px 0;border-top:1px solid ${C.line};font-variant-numeric:tabular-nums;${bold ? 'font-weight:600;' : ''}">${v}</td>`;
    return `<tr><td style="${FONT}font-size:13px;color:${C.text};padding:6px 0;border-top:1px solid ${C.line};">${esc(label)}</td>${cell(week, true)}${cell(total)}</tr>`;
}

// stats: { projectId, windows, users: {total, perWeek, active}, designs, makes, favorites,
//          follows: {perWeek, total}, premium: {total, bought}, reports, bugReports, cloudinary }
// Een cijfer dat niet opgehaald kon worden, is undefined en wordt '?'.
export function weeklyMail(stats) {
    const { windows } = stats;
    const now = windows[windows.length - 1].end;
    const from = windows[windows.length - 1].start;
    const lastOf = (series) => (Array.isArray(series) ? series[series.length - 1] : undefined);
    const users = stats.users ?? {};
    const metrics = [
        ['Nieuwe gebruikers', users.perWeek, users.total],
        ['Nieuwe patronen', stats.designs?.perWeek, stats.designs?.total],
        ["Foto's van gemaakt werk", stats.makes?.perWeek, stats.makes?.total],
        ['Favorieten', stats.favorites?.perWeek, stats.favorites?.total],
        ['Volgrelaties', stats.follows?.perWeek, stats.follows?.total],
    ];
    const cloudinary = isNumber(stats.cloudinary) ? `${stats.cloudinary.toFixed(1).replace('.', ',')}%` : '?';
    const extra = [
        ['Actieve gebruikers deze week', show(users.active)],
        ['Premium', `${show(stats.premium?.total)} (waarvan gekocht: ${show(stats.premium?.bought)})`],
        ['Open meldingen van inhoud', show(stats.reports)],
        ['Open bugmeldingen', show(stats.bugReports)],
        ['Cloudinary-tegoed gebruikt', cloudinary],
    ];
    const consoleUrl = `https://console.firebase.google.com/project/${stats.projectId}/overview`;

    const subject = `Stitchify deze week: ${show(lastOf(users.perWeek))} nieuwe gebruikers, ${show(lastOf(stats.designs?.perWeek))} nieuwe patronen`;

    const text = [
        `Stitchify van ${longDay(from)} tot ${longDay(now)}`,
        '',
        `${''.padEnd(24)} ${'week'.padStart(6)} ${'totaal'.padStart(8)}`,
        ...metrics.map(([label, series, total]) => `${label.padEnd(24)} ${show(lastOf(series)).padStart(6)} ${show(total).padStart(8)}`),
        '',
        ...extra.map(([label, value]) => `${label}: ${value}`),
        '',
        `Firebase-console: ${consoleUrl}`,
    ].join('\n');

    const html = `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};"><tr><td align="center" style="padding:20px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;">
<tr><td style="padding:6px 6px 14px;${FONT}">
<div style="font-size:22px;font-weight:700;color:${C.text};">Stitchify deze week</div>
<div style="font-size:13px;color:${C.muted};">${esc(longDay(from))} – ${esc(longDay(now))}</div>
</td></tr>
<tr><td style="font-size:0;line-height:0;">${tile('Nieuwe gebruikers', users.perWeek)}${tile('Nieuwe patronen', stats.designs?.perWeek)}${tile("Foto's", stats.makes?.perWeek)}${tile('Favorieten', stats.favorites?.perWeek)}</td></tr>
<tr><td style="padding:16px 6px 4px;${FONT}font-size:13px;color:${C.muted};">Per week, de afgelopen ${windows.length} weken</td></tr>
<tr><td style="font-size:0;line-height:0;">${chartCard('Nieuwe gebruikers', users.perWeek, windows)}${chartCard('Nieuwe patronen', stats.designs?.perWeek, windows)}${chartCard("Foto's van gemaakt werk", stats.makes?.perWeek, windows)}${chartCard('Favorieten', stats.favorites?.perWeek, windows)}</td></tr>
<tr><td style="padding:6px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:12px;"><tr><td style="padding:14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="${FONT}font-size:12px;color:${C.muted};padding-bottom:4px;">&nbsp;</td><td align="right" style="${FONT}font-size:12px;color:${C.muted};padding-bottom:4px;">deze week</td><td align="right" width="80" style="${FONT}font-size:12px;color:${C.muted};padding-bottom:4px;">totaal</td></tr>
${metrics.map(([label, series, total]) => row(label, show(lastOf(series)), show(total))).join('\n')}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
${extra.map(([label, value]) => `<tr><td style="${FONT}font-size:13px;color:${C.muted};padding:3px 0;">${esc(label)}</td><td align="right" style="${FONT}font-size:13px;color:${C.text};padding:3px 0;">${esc(value)}</td></tr>`).join('\n')}
</table>
</td></tr></table>
</td></tr>
<tr><td style="padding:14px 6px;${FONT}font-size:12px;color:${C.muted};"><a href="${consoleUrl}" style="color:${C.bar};">Firebase-console</a> · elke maandag van de Stitchify-server</td></tr>
</table></td></tr></table></body></html>`;

    return { subject, text, html };
}
