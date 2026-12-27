import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'nl.vlaanderen.stitchify',
  appName: 'Stitchify',
  webDir: 'dist',
  // Achtergrond van de WebView zolang de pagina nog laadt (gelijk aan --color-bg in
  // styles.css), anders begint de app met een zwart scherm.
  backgroundColor: '#F1E3E0',
  plugins: {
    // Donkere iconen in de status- en navigatiebalk van Android. Standaard volgen die het
    // systeemthema, en in donkere modus werden ze wit op de (altijd lichte) app.
    SystemBars: {
      style: 'LIGHT',
    },
    // Updates van de webcode zonder nieuwe APK (src/native/liveUpdate.ts). Start een nieuwe
    // versie niet goed op (geen ready() binnen 10 s), dan gaat de app terug naar de vorige en
    // slaat hij die versie voortaan over.
    LiveUpdate: {
      readyTimeout: 10000,
      autoDeleteBundles: true,
      autoBlockRolledBackBundles: true,
    },
  },
};

export default config;
