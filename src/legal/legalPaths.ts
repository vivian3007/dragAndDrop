// Openbare pagina's met de privacyverklaring en de voorwaarden (zie LegalPage.tsx). Zonder
// account tonen die geen navigatiebalk of tabbalk.
export const LEGAL_PATHS = ['/privacy', '/voorwaarden', '/terms'];
export const isLegalPath = (pathname: string) => LEGAL_PATHS.includes(pathname);
