// Openbare pagina's: privacyverklaring, voorwaarden (LegalPage.tsx) en hulp (SupportPage.tsx).
// Zonder account tonen die geen navigatiebalk of tabbalk.
export const LEGAL_PATHS = ['/privacy', '/voorwaarden', '/terms', '/support'];
export const isLegalPath = (pathname: string) => LEGAL_PATHS.includes(pathname);
