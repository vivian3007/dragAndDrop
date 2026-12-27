import { Capacitor } from '@capacitor/core';
import { APP_BUILD } from '../appVersion';

export const BUG_DESCRIPTION_MAX = 2000;

// Wat er automatisch bij een bugmelding komt, zodat de beheerder hem kan nadoen. Geen
// e-mailadres: dat staat bewust nergens in de database (de beheerder vindt het via de uid in
// Firebase Authentication, als je aanvinkt dat contact mag).
export function bugReportContext(page: string, language: string) {
    return {
        page: page.slice(0, 200),
        appBuild: APP_BUILD.slice(0, 64),
        platform: Capacitor.getPlatform() as 'web' | 'ios' | 'android',
        userAgent: navigator.userAgent.slice(0, 500),
        screen: `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio || 1}`.slice(0, 32),
        language: language.slice(0, 10),
    };
}
