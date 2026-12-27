/// <reference types="vite/client" />

// Uit vite.config.js (define): id en tijdstip van deze build.
declare const __APP_BUILD__: string;
declare const __APP_BUILT_AT__: string;

interface ImportMetaEnv {
    // Waar de app naar updates kijkt (latest.json); standaard de echte webversie.
    readonly VITE_UPDATE_URL?: string;
}
