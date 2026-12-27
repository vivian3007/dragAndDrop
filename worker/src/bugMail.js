// De mail aan de beheerder bij een nieuwe bugmelding (worker/src/index.js, /bug-report/notify).
// Zonder Firebase-imports, zodat het los te testen is (bugMail.test.js, via npm test).

const PROJECT_ID = 'stitchify-854f7';

const firstLine = (text, max) => {
    const line = String(text ?? '').trim().split(/\r?\n/)[0];
    return line.length > max ? `${line.slice(0, max - 1)}…` : line;
};

// report: het document uit bugReports; reporter: { username, email } of null-velden.
export function bugReportMail(id, report, reporter) {
    const who = reporter.username ? `@${reporter.username}` : '(geen gebruikersnaam)';
    const contact = report.contactOk
        ? (reporter.email ? `Mag gemaild worden: ${reporter.email} (beantwoorden gaat direct naar de melder)` : 'Mag gemaild worden, maar het e-mailadres is niet gevonden')
        : 'Wil niet gemaild worden';
    const createdAt = report.createdAt instanceof Date ? report.createdAt : null;
    const text = [
        String(report.description ?? '').trim(),
        '',
        '—',
        `Van: ${who} (uid ${report.reporterUid})`,
        contact,
        `Wanneer: ${createdAt ? createdAt.toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam' }) : 'onbekend'}`,
        `Platform: ${report.platform} · versie ${report.appBuild}`,
        `Pagina: ${report.page}`,
        `Scherm: ${report.screen} · taal: ${report.language}`,
        `Browser: ${report.userAgent}`,
        '',
        `In de Firebase-console: https://console.firebase.google.com/project/${PROJECT_ID}/firestore/data/~2FbugReports~2F${encodeURIComponent(id)}`,
    ].join('\n');

    return {
        subject: `Bug in Stitchify (${report.platform}): ${firstLine(report.description, 60)}`,
        text,
        replyTo: report.contactOk && reporter.email ? reporter.email : undefined,
    };
}
