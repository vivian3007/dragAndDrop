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

### Premium kopen (App Store)

Kopen gaat met In-App Purchase van Apple, met **RevenueCat** ertussen (gratis tot $2.500
omzet per maand). De app (`src/premium/purchases.ts`) koopt onder de Firebase-uid van de
gebruiker; twee Cloud Functions (`functions/index.js`) zetten daarna `entitlements/{uid}`
met `source: revenuecat`, `until` (einde van de periode) en `willRenew`:

- `syncPremium`: de app roept hem aan na kopen en "Aankopen herstellen";
- `revenuecatWebhook`: RevenueCat meldt verlengingen, opzeggingen en terugbetalingen.

Een tester-premium blijft staan als er niets gekocht is; een aankoop gaat erboven.

**Eenmalig instellen:**

1. **App Store Connect:** maak de app aan, vul onder Business de overeenkomst voor betaalde
   apps (Paid Apps Agreement), bank- en belastinggegevens in, en maak onder Monetization →
   Subscriptions een groep met de abonnementen (bv. `premium_monthly`, `premium_yearly`).
   Maak onder Users and Access → Integrations een **In-App Purchase-sleutel** (.p8).
2. **RevenueCat** (app.revenuecat.com): nieuw project, voeg een App Store-app toe
   (bundle-id `nl.vlaanderen.stitchify`, de .p8-sleutel). Maak een entitlement met id
   **`premium`**, koppel de producten eraan, en zet ze in het offering `default` (current).
   Zet onder App Store Server Notifications de URL die RevenueCat geeft in App Store Connect.
3. **Firebase:** zet het project op het **Blaze**-abonnement (nodig voor Cloud Functions;
   dit gebruik valt ruim in het gratis deel, zet wel een budgetmelding aan) en sla de
   geheimen op:
   ```sh
   npx firebase-tools functions:secrets:set REVENUECAT_SECRET_KEY    # RevenueCat: API keys → Secret API key (v1)
   npx firebase-tools functions:secrets:set REVENUECAT_WEBHOOK_AUTH  # zelf verzonnen lange willekeurige tekst
   npx firebase-tools deploy --only functions
   ```
4. **Webhook:** RevenueCat → Integrations → Webhooks: URL van `revenuecatWebhook` (staat in de
   uitvoer van de deploy, `https://europe-west1-stitchify-854f7.cloudfunctions.net/revenuecatWebhook`),
   Authorization header = dezelfde tekst als `REVENUECAT_WEBHOOK_AUTH`.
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

**Per mail:** de Cloud Function `mailBugReport` (`functions/index.js`) mailt elke nieuwe
melding naar vivian.vlaanderen@gmail.com, via Gmail. Mag de melder gemaild worden, dan gaat
"Beantwoorden" direct naar hem of haar. Eenmalig instellen (Firebase moet op Blaze staan,
zie hierboven):

1. Zet tweestapsverificatie aan voor het Google-account, en maak een **app-wachtwoord** op
   https://myaccount.google.com/apppasswords (naam bv. "Stitchify").
2. Sla het op en deploy:
   ```sh
   npx firebase-tools functions:secrets:set GMAIL_APP_PASSWORD     # het app-wachtwoord, zonder spaties
   npx firebase-tools deploy --only functions
   ```

Komt er geen mail, kijk dan in de Firebase-console bij Functions → Logs.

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
(Firebase Cloud Functions, Blaze-abonnement), die uploads ondertekent.
