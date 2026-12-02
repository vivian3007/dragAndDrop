// Toont elke taal in haar eigen taal ("Nederlands", "Deutsch", "Français"), zodat iemand
// die de huidige taal niet leest zijn eigen taal toch terugvindt.
export function nativeLanguageName(locale: string) {
    try {
        const name = new Intl.DisplayNames([locale], { type: "language" }).of(locale) ?? locale;
        return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
    } catch {
        return locale;
    }
}
