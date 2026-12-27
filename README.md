# Stitchify

Ontwerp je eigen amigurumi en krijg er meteen een haakpatroon bij. React + Vite, Firebase
(Authentication en Cloud Firestore), foto's via Cloudinary, en Capacitor voor de Android- en
iOS-app.

## Ontwikkelen

```sh
npm install
npm run dev                 # app tegen de echte Firebase
npm test                    # unit tests
```

Met de lokale Firebase-emulator (raakt de echte database niet):

```sh
npm run emulators                       # in een apart venster
npx tsx scripts/emulator-seed.mjs       # testdata: tester@test.nl / maker@test.nl, wachtwoord testwachtwoord123
npm run dev:emulators                   # http://localhost:5174
npm run test:emulator                   # test o.a. firestore.rules
```

## Publiceren

Eenmalig: `npx firebase-tools login`.

```sh
npm run build
npx firebase-tools deploy --only firestore:rules     # na wijzigingen in firestore.rules
npx firebase-tools deploy --only hosting            # webversie, privacyverklaring en voorwaarden
```

De webversie staat daarna op https://stitchify-854f7.web.app. De links voor de app stores:

- Privacyverklaring: https://stitchify-854f7.web.app/privacy
- Gebruiksvoorwaarden: https://stitchify-854f7.web.app/voorwaarden
- Support-URL: https://stitchify-854f7.web.app/support

De teksten staan in `src/legal/legalContent.ts` (Nederlands en Engels). Pas daar ook
`LEGAL_UPDATED` aan als je ze wijzigt.

## Beheer

De app heeft geen eigen server. Een paar dingen doe je daarom zelf als beheerder, in de
Firebase-console (Firestore Database) en het Cloudinary-dashboard. Daar gelden de
beveiligingsregels niet: je kunt alles zien en verwijderen.

### Gratis en premium

Zonder premium kun je maximaal 3 eigen patronen hebben (kopieën tellen mee) en alleen de
basisvormen opslaan; premium-vormen kun je wel uitproberen in de editor. Dat staat in
`firestore.rules` (`freeDesignLimit()`, `basicShape()`), in `src/premium/limits.ts` en in de
vormdefinities (`premium: true` in `src/shapes/definitions/`). Kopen kan in de iPhone-app (zie
hieronder); op Android en het web nog niet.

**Een tester premium geven:** maak in Firestore een document in de collectie
**`entitlements`** met als id de uid van de tester (te vinden onder Authentication):

| veld | type | waarde |
| --- | --- | --- |
| `premium` | boolean | `true` |
| `source` | string | `tester` |
| `until` | timestamp | optioneel: tot wanneer (zonder: voor altijd) |

Premium weer uitzetten: zet `premium` op `false` of verwijder het document. Testers houden
alles wat ze gemaakt hebben, maar kunnen geen premium-vormen meer toevoegen en geen nieuw
patroon maken zolang ze op 3 of meer zitten. De app zelf kan `entitlements` nooit wijzigen.

**Eenmalig, vóór het deployen van de rules met gratis/premium:** tel de bestaande ontwerpen
(collectie `usage`), anders kunnen bestaande ontwerpen niet eens verwijderd worden:

```sh
node scripts/migrate-design-counts.mjs            # droge run
node scripts/migrate-design-counts.mjs --apply    # echt (met back-up in backups/)
```

Zie bovenin het script voor de sleutel (`GOOGLE_APPLICATION_CREDENTIALS`). Geef daarna jezelf
premium als je meer dan 3 ontwerpen hebt.

### Server (Cloudflare Worker)

De app draait op het gratis **Spark**-abonnement van Firebase: er zijn geen Cloud Functions.
Wat de app niet zelf mag of kan, doet een **Cloudflare Worker** (`worker/`, gratis tot
100.000 verzoeken per dag):

- `POST /premium/sync`: na kopen of "Aankopen herstellen" in de iPhone-app;
- `POST /premium/webhook`: RevenueCat meldt verlengingen, opzeggingen en terugbetalingen;
- `POST /bug-report/notify`: mailt een nieuwe bugmelding (via **Resend**) naar de beheerder;
- elke dag om 07:00 UTC (Cron Trigger): het verbruik bij **Cloudinary** controleren, met een mail
  bij 75% en bij 100% van het maandtegoed (één keer per drempel; wat al gemeld is staat in
  Firestore in `admin/cloudinaryUsage`);
- op maandag (zelfde Cron Trigger): een **weekoverzicht** per mail, met staafgrafiekjes van de
  afgelopen 8 weken (nieuwe gebruikers, patronen, foto's, favorieten) en de totalen;
- `POST /admin/weekly-report`: dat weekoverzicht nu meteen, alleen voor de uids in
  `ADMIN_UIDS` (`wrangler.toml`).

Let op: op het gratis abonnement mag de Worker per keer maximaal 50 verzoeken naar buiten
doen; het weekoverzicht gebruikt er zo'n 16 (één per collectie plus de totalen).

De app roept hem aan met het ID-token van Firebase (`src/api.ts`); de Worker schrijft in
Firestore met een service-account, via de REST-API. Tests: `npm test` (`worker/src/*.test.js`).

**Eenmalig instellen:**

1. **Cloudflare:** maak een (gratis) account op dash.cloudflare.com, en log in vanuit de
   map `worker/`:
   ```sh
   cd worker
   npm install
   npx wrangler login
   ```
2. **Service-account:** Firebase-console → Projectinstellingen → Serviceaccounts → *Nieuwe
   privésleutel genereren* (een aparte sleutel voor de Worker, zodat je hem los kunt
   intrekken). Zet hem in de Worker en verwijder daarna het gedownloade bestand:
   ```powershell
   Get-Content pad\naar\sleutel.json -Raw | npx wrangler secret put FIREBASE_SERVICE_ACCOUNT
   ```
3. **Resend:** maak een (gratis) account op resend.com **met vivian.vlaanderen@gmail.com**
   (zonder eigen domein mag Resend alleen naar het adres van je account mailen), maak onder
   API Keys een sleutel met *Sending access*. Kopieer hem en:
   ```powershell
   Get-Clipboard | npx wrangler secret put RESEND_API_KEY
   ```
4. **Cloudinary** (voor de verbruikscontrole): Cloudinary → Settings → API Keys. Kopieer de
   API Key en zet hem erin, daarna hetzelfde met het API Secret:
   ```powershell
   Get-Clipboard | npx wrangler secret put CLOUDINARY_API_KEY
   Get-Clipboard | npx wrangler secret put CLOUDINARY_API_SECRET
   ```
5. **RevenueCat** (zie hieronder, kan ook later):
   ```sh
   npx wrangler secret put REVENUECAT_SECRET_KEY     # RevenueCat: API keys → Secret API key (v1)
   npx wrangler secret put REVENUECAT_WEBHOOK_AUTH   # zelf verzonnen lange willekeurige tekst
   ```
6. **Deployen:** `npx wrangler deploy`. Het adres staat in de uitvoer
   (`https://stitchify-api.<jouw-naam>.workers.dev`).
7. **App:** zet dat adres in `.env.production` als `VITE_API_URL=https://stitchify-api....workers.dev`,
   en daarna `npm run deploy:web` (en de iPhone-app opnieuw bouwen). Zonder adres werken
   bugmeldingen wel, maar komt er geen mail en wordt premium alleen via de webhook bijgewerkt.

Logs bekijken: `npx wrangler tail`, of in het Cloudflare-dashboard bij de Worker → Logs.

### Premium kopen (App Store)

Kopen gaat met In-App Purchase van Apple, met **RevenueCat** ertussen (gratis tot $2.500
omzet per maand). De app (`src/premium/purchases.ts`) koopt onder de Firebase-uid van de
gebruiker; de Worker zet daarna `entitlements/{uid}` met `source: revenuecat`, `until` (einde
van de periode) en `willRenew`. Een tester-premium blijft staan als er niets gekocht is; een
aankoop gaat erboven.

**Eenmalig instellen:**

1. **App Store Connect:** maak de app aan, vul onder Business de overeenkomst voor betaalde
   apps (Paid Apps Agreement), bank- en belastinggegevens in, en maak onder Monetization →
   Subscriptions een groep met de abonnementen (bv. `premium_monthly`, `premium_yearly`).
   Maak onder Users and Access → Integrations een **In-App Purchase-sleutel** (.p8).
2. **RevenueCat** (app.revenuecat.com): nieuw project, voeg een App Store-app toe
   (bundle-id `nl.vlaanderen.stitchify`, de .p8-sleutel). Maak een entitlement met id
   **`premium`**, koppel de producten eraan, en zet ze in het offering `default` (current).
   Zet onder App Store Server Notifications de URL die RevenueCat geeft in App Store Connect.
3. **Worker:** de twee RevenueCat-geheimen (zie hierboven, stap 5) en opnieuw `npx wrangler deploy`.
4. **Webhook:** RevenueCat → Integrations → Webhooks: URL
   `https://stitchify-api.<jouw-naam>.workers.dev/premium/webhook`, Authorization header =
   dezelfde tekst als `REVENUECAT_WEBHOOK_AUTH`. Stuur een test-event: dat moet 200 geven.
5. **App:** zet de publieke Apple-sleutel van RevenueCat (`appl_...`) in `.env.production`
   als `VITE_REVENUECAT_IOS_KEY=appl_...` en bouw de app opnieuw. Zonder sleutel zijn de
   koopknoppen uit.

Testen kan met een **Sandbox-account** (App Store Connect → Users and Access → Sandbox) op
een TestFlight- of Xcode-build; daar lopen abonnementen versneld af.

### Bugmeldingen

Gebruikers melden bugs via Instellingen → Bug melden, het accountmenu of `/support`. Ze
komen in de collectie **`bugReports`**: de beschrijving, `reporterUid`, de pagina, de
app-versie (`appBuild`), het platform, de user agent, de schermgrootte, de taal en of
contact mag (`contactOk`). Het e-mailadres zoek je zo nodig op via de uid onder
Authentication. Verwijder een melding als de bug is opgelost, en uiterlijk na een jaar (dat
staat in de privacyverklaring).

**Per mail:** daarna vraagt de app de Worker om de melding naar vivian.vlaanderen@gmail.com
te mailen (één keer; de Worker zet dan `mailed: true`). Mag de melder gemaild worden, dan gaat
"Beantwoorden" direct naar hem of haar. Resend mailt gratis tot 100 per dag. Komt er geen
mail, kijk dan met `npx wrangler tail` in de logs van de Worker.

### Meldingen afhandelen

Gemelde ontwerpen, foto's en gebruikers komen in de collectie **`reports`**:

| veld | betekenis |
| --- | --- |
| `type` | `design` (ontwerp), `make` (foto van een gemaakte amigurumi) of `user` |
| `targetId` | id in `amigurumi`, `makes`, of de uid van de gebruiker |
| `targetUserId` | uid van wie de inhoud is |
| `reason`, `details` | reden en toelichting van de melder |
| `reporterUid`, `createdAt` | wie meldde en wanneer |

Kijk minstens dagelijks (in de voorwaarden staat "in de regel binnen 24 uur"). Bij een terechte
melding: verwijder het document in `amigurumi` (met de bijbehorende `shapes`) of `makes`, en de
foto in Cloudinary. Bij herhaalde overtredingen: zet het account uit in Authentication
(Disable account). Verwijder de melding als hij is afgehandeld; meldingen worden hooguit een
jaar bewaard (zie de privacyverklaring).

### Foto's na het verwijderen van een account

Als iemand een account verwijdert, haalt de app alle gegevens uit Firestore, maar de app kan
de fotobestanden bij Cloudinary niet zelf verwijderen. De adressen komen daarom in de
collectie **`photoDeletions`**. Verwijder die foto's in Cloudinary (Media Library, zoek op de
bestandsnaam uit het adres) en daarna het document. Doe dat binnen 30 dagen; dat staat in de
privacyverklaring.

### Cloudinary afschermen

Uploaden gaat met de unsigned upload preset `Stitchify` (zie `src/uploadImage.ts`). Die is
openbaar, dus beperk in Cloudinary (Settings → Upload → Upload presets → Stitchify) wat ermee
kan:

- **Allowed formats:** `jpg, jpeg, png, webp, heic`
- **Max file size:** bijvoorbeeld 10 MB
- **Incoming transformation:** `c_limit,w_2000,h_2000` (grotere foto's worden verkleind)
- **Folder:** `stitchify` en **Overwrite** uit, **Unique filename** aan
- Zet een **usage alert** aan (Settings → Account), zodat je merkt als er ineens veel wordt
  geüpload.

Volledig dichtzetten (alleen uploads vanuit de app) kan pas met een eigen server
(bijvoorbeeld de Worker, zie "Server"), die uploads ondertekent.
