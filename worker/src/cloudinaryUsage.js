// Dagelijkse controle van het verbruik bij Cloudinary (worker/src/index.js, scheduled): een
// mail aan de beheerder zodra een drempel (75%, 100%) van het maandtegoed bereikt is. Eén mail
// per drempel; zakt het verbruik weer (nieuwe periode), dan begint het opnieuw.
// Zonder imports, zodat het los te testen is (cloudinaryUsage.test.js, via npm test).

export const THRESHOLDS = [75, 100];

// Het gebruikte percentage uit GET /usage. Bij een abonnement met credits (zoals het gratis
// abonnement) telt `credits`; anders het hoogste van opslag, verkeer en bewerkingen.
export function usedPercent(usage) {
    if (typeof usage?.credits?.used_percent === 'number') return usage.credits.used_percent;
    if (typeof usage?.credits?.usage === 'number' && usage.credits.limit > 0) {
        return (usage.credits.usage / usage.credits.limit) * 100;
    }
    const parts = ['storage', 'bandwidth', 'transformations']
        .map((key) => usage?.[key]?.used_percent)
        .filter((value) => typeof value === 'number');
    return parts.length ? Math.max(...parts) : null;
}

// Welke drempels nu gemeld moeten worden, en welke daarna als gemeld gelden.
// `notified`: drempels die deze periode al gemeld zijn (uit Firestore).
export function nextNotification(percent, notified = []) {
    if (percent === null) return { notify: null, notified };
    // Onder de laagste drempel: nieuwe periode, alles mag weer gemeld worden.
    const stillReached = notified.filter((threshold) => percent >= threshold);
    const reached = THRESHOLDS.filter((threshold) => percent >= threshold);
    const fresh = reached.filter((threshold) => !stillReached.includes(threshold));
    return {
        // Alleen de hoogste nieuwe drempel melden (bij een sprong van 60 naar 100: één mail).
        notify: fresh.length ? Math.max(...fresh) : null,
        notified: reached,
    };
}

const gb = (bytes) => (typeof bytes === 'number' ? `${(bytes / 1e9).toFixed(2)} GB` : 'onbekend');
const pct = (value) => (typeof value === 'number' ? `${value.toFixed(1)}%` : '–');

export function usageMail(percent, threshold, usage, cloudName) {
    const lines = [
        `Je hebt ${pct(percent)} van je Cloudinary-tegoed voor deze periode gebruikt (drempel: ${threshold}%).`,
        '',
    ];
    if (usage.credits) lines.push(`Credits: ${usage.credits.usage ?? '?'} van ${usage.credits.limit ?? '?'}`);
    lines.push(
        `Opslag: ${gb(usage.storage?.usage)} (${pct(usage.storage?.used_percent)})`,
        `Verkeer: ${gb(usage.bandwidth?.usage)} (${pct(usage.bandwidth?.used_percent)})`,
        `Bewerkingen: ${usage.transformations?.usage ?? 'onbekend'} (${pct(usage.transformations?.used_percent)})`,
        `Abonnement: ${usage.plan ?? 'onbekend'} · cijfers van ${usage.last_updated ?? 'onbekend'}`,
        '',
        'Wat je kunt doen: kijk in het dashboard wat het meeste verbruikt. Op het gratis',
        'abonnement krijg je geen rekening; boven 100% laden foto\'s mogelijk niet tot de',
        'volgende periode. Blijft het hoog, overweeg dan een betaald abonnement of foto\'s',
        'naar Cloudflare R2 te verhuizen.',
        '',
        `Dashboard: https://console.cloudinary.com/console/${cloudName}/usage`,
    );
    return {
        subject: `Cloudinary: ${pct(percent)} van je tegoed gebruikt`,
        text: lines.join('\n'),
    };
}
