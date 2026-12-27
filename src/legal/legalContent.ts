// Teksten van de privacyverklaring en de gebruiksvoorwaarden (LegalPage.tsx), per taal.
// Een blok is een alinea (string) of een opsomming (string[]).
//
// LET OP: dit is een zorgvuldig opgesteld concept dat aansluit op hoe de app werkt (Firebase,
// Cloudinary, Cloudflare, Resend, RevenueCat, wat openbaar is), maar geen juridisch advies. Laat het nalezen voordat de app
// live gaat, en werk het bij als de app verandert (bv. analytics of een nieuwe dienst).

export const LEGAL_CONTACT = {
    name: 'Vivian Vlaanderen',
    email: 'vivian.vlaanderen@gmail.com',
};

export const LEGAL_UPDATED = '2026-12-27';

export type LegalSection = { heading: string; blocks: (string | string[])[] };
export type LegalDocument = { title: string; intro: string; sections: LegalSection[] };

const { name, email } = LEGAL_CONTACT;

const nl: { privacy: LegalDocument; terms: LegalDocument } = {
    privacy: {
        title: 'Privacyverklaring',
        intro: `In deze privacyverklaring lees je welke gegevens Stitchify van je verwerkt, waarom, en welke rechten je hebt. Stitchify gebruikt geen advertenties, geen tracking en geen analytics, en verkoopt geen gegevens.`,
        sections: [
            {
                heading: '1. Wie is verantwoordelijk',
                blocks: [
                    `Stitchify wordt gemaakt en beheerd door ${name}, die verantwoordelijk is voor de verwerking van je gegevens zoals beschreven in deze verklaring. Vragen of verzoeken? Mail naar ${email}.`,
                ],
            },
            {
                heading: '2. Welke gegevens we verwerken',
                blocks: [
                    [
                        'Account: je e-mailadres, je wachtwoord (versleuteld opgeslagen door Firebase Authentication; wij kunnen het niet inzien), je gebruikersnaam en de datum waarop je je account aanmaakte.',
                        "Wat je maakt: je ontwerpen (naam, tags, notities, vormen, kleuren en garen), foto's die je toevoegt aan een ontwerp of als gemaakte amigurumi, en de tekst bij die foto's.",
                        'Favorieten: welke ontwerpen jij favoriet hebt gemaakt. Dat is privé; anderen zien alleen hoe vaak een ontwerp favoriet is.',
                        'Gratis of premium: of je premium hebt (en tot wanneer, en of je abonnement automatisch verlengt), en hoeveel eigen ontwerpen je hebt. Dat is privé; alleen jij ziet het. Koop je premium in de iPhone-app, dan betaal je via Apple: wij krijgen je naam, adres en betaalgegevens niet te zien.',
                        'Volgen en blokkeren: wie jij volgt en wie jou volgt, en wie je geblokkeerd hebt (dat laatste is privé).',
                        'Meldingen: als je inhoud meldt, bewaren we de melding met je account erbij, zodat we hem kunnen afhandelen.',
                        'Bugmeldingen: wat je beschrijft, met je account, de pagina waar je was, de versie van de app, je apparaat en browser, je schermgrootte en je taal, en of we je erover mogen mailen. Een bugmelding komt ook als e-mail bij ons binnen.',
                        'Technische gegevens: bij inloggen en gebruik verwerkt Firebase onder meer je IP-adres en gegevens over je apparaat en browser, voor de werking en beveiliging van de dienst.',
                        'Op je apparaat: je taalkeuze en een tijdelijke kopie (cache) van gegevens, zodat de app snel werkt. Die wordt gewist als je uitlogt.',
                    ],
                ],
            },
            {
                heading: '3. Waarvoor en op welke grond',
                blocks: [
                    [
                        'Om de app te laten werken: je account, je ontwerpen, het maken van patronen, favorieten en volgen. Grondslag: de overeenkomst met jou (artikel 6 lid 1 sub b AVG).',
                        'Om de app veilig te houden: misbruik voorkomen, meldingen afhandelen en blokkeringen toepassen. Grondslag: ons gerechtvaardigd belang bij een veilige community (artikel 6 lid 1 sub f AVG).',
                        'Om premium te leveren als je het koopt. Grondslag: de overeenkomst met jou (artikel 6 lid 1 sub b AVG).',
                        'Om fouten op te lossen die je meldt, en je daarover te mailen als je dat aanvinkt. Grondslag: ons gerechtvaardigd belang bij een goed werkende app (artikel 6 lid 1 sub f AVG).',
                        'Om je e-mails te sturen die bij je account horen, zoals het bevestigen van je e-mailadres of het herstellen van je wachtwoord. Geen nieuwsbrieven of reclame.',
                    ],
                ],
            },
            {
                heading: '4. Wat anderen kunnen zien',
                blocks: [
                    "Andere ingelogde gebruikers zien je gebruikersnaam, je ontwerpen, je foto's, de tekst bij je foto's, en wie je volgt en wie jou volgt. Je e-mailadres, je favorieten en wie je blokkeert zijn nooit zichtbaar voor anderen. Wie niet is ingelogd, ziet niets van je.",
                ],
            },
            {
                heading: '5. Diensten die we gebruiken',
                blocks: [
                    'We schakelen deze verwerkers in, met wie afspraken gelden over de bescherming van je gegevens:',
                    [
                        'Google Firebase (Google Ireland Ltd. / Google LLC): inloggen (Authentication), het opslaan van je account en ontwerpen (Cloud Firestore).',
                        "Cloudinary Ltd.: het opslaan en tonen van foto's.",
                        'RevenueCat, Inc.: het bijhouden van aankopen van premium in de iPhone-app. RevenueCat kent je alleen onder je account-id, niet onder je naam of e-mailadres.',
                        'Cloudflare, Inc.: onze server (een Cloudflare Worker), die je premium-status bijwerkt na een aankoop en bugmeldingen doorstuurt.',
                        'Resend (Plus Five Five, Inc.): het per e-mail naar ons doorsturen van bugmeldingen.',
                    ],
                    'Koop je premium in de iPhone-app, dan handelt Apple de betaling af. Daarvoor is Apple zelf verantwoordelijk, en geldt het privacybeleid van Apple.',
                    'Deze diensten kunnen gegevens verwerken in de Verenigde Staten. Die doorgifte is geregeld via het EU-VS Data Privacy Framework en/of de standaardcontractbepalingen van de Europese Commissie.',
                ],
            },
            {
                heading: '6. Hoe lang we gegevens bewaren',
                blocks: [
                    [
                        'Zolang je account bestaat, bewaren we je gegevens.',
                        "Verwijder je je account (via Accountinstellingen → Account verwijderen), dan worden je account, ontwerpen, foto-gegevens, favorieten, volgrelaties en blokkeringen direct uit onze database verwijderd. De foto-bestanden zelf staan bij Cloudinary; die verwijderen we binnen 30 dagen.",
                        'Meldingen bewaren we tot ze zijn afgehandeld en daarna nog maximaal een jaar, om herhaald misbruik te kunnen herkennen.',
                        'Bugmeldingen bewaren we tot de fout is opgelost, en maximaal een jaar.',
                        'Gegevens over aankopen bewaren Apple en RevenueCat zolang de wet (onder meer de fiscale bewaarplicht) dat vraagt.',
                        "Wat blijft: kopieën die anderen (met jouw toestemming) van je ontwerpen maakten, en foto's die anderen plaatsten van iets dat ze naar jouw patroon maakten. Die zijn van hen.",
                    ],
                ],
            },
            {
                heading: '7. Je rechten',
                blocks: [
                    'Je hebt het recht om je gegevens in te zien, te laten corrigeren, te laten verwijderen en over te laten dragen, en om bezwaar te maken tegen de verwerking. Veel kun je zelf in de app (gebruikersnaam wijzigen, ontwerpen en foto\'s verwijderen, je account verwijderen). Voor de rest mail je naar ' + email + '; we reageren binnen een maand.',
                    'Ben je het niet eens met hoe we met je gegevens omgaan? Dan kun je een klacht indienen bij de Autoriteit Persoonsgegevens (autoriteitpersoonsgegevens.nl).',
                ],
            },
            {
                heading: '8. Leeftijd',
                blocks: [
                    'Stitchify is bedoeld voor mensen van 16 jaar en ouder. Ben je jonger, dan heb je toestemming van een ouder of verzorger nodig.',
                ],
            },
            {
                heading: '9. Beveiliging',
                blocks: [
                    'Verbindingen met de app zijn versleuteld. Toegang tot gegevens is in de database zelf afgeschermd: je kunt alleen je eigen gegevens wijzigen, en privégegevens zoals je favorieten en blokkeringen kan alleen jij lezen.',
                ],
            },
            {
                heading: '10. Wijzigingen',
                blocks: [
                    'Als we deze verklaring aanpassen, zie je de nieuwe datum bovenaan. Bij belangrijke wijzigingen laten we het je in de app weten.',
                ],
            },
        ],
    },
    terms: {
        title: 'Gebruiksvoorwaarden',
        intro: 'Deze voorwaarden gelden voor het gebruik van Stitchify. Door een account aan te maken ga je ermee akkoord.',
        sections: [
            {
                heading: '1. Over Stitchify',
                blocks: [
                    `Stitchify is een app waarmee je amigurumi ontwerpt en er een haakpatroon bij krijgt, en ontwerpen van anderen kunt bekijken. Stitchify wordt gemaakt door ${name} (${email}). Het gebruik is gratis.`,
                ],
            },
            {
                heading: '2. Je account',
                blocks: [
                    [
                        'Je bent 16 jaar of ouder, of je hebt toestemming van een ouder of verzorger.',
                        'Een account is persoonlijk. Houd je wachtwoord geheim; je bent verantwoordelijk voor wat er met je account gebeurt.',
                        'Je kunt je account op elk moment zelf verwijderen in de accountinstellingen.',
                    ],
                ],
            },
            {
                heading: '3. Jouw ontwerpen en foto\'s',
                blocks: [
                    'Wat je maakt en plaatst, blijft van jou. Je geeft Stitchify toestemming om het op te slaan en aan andere gebruikers te tonen zolang het in de app staat; meer niet.',
                    'Staat "kopiëren toestaan" aan bij een ontwerp, dan mogen andere gebruikers het als basis voor een eigen ontwerp gebruiken. Zo\'n kopie blijft bestaan, ook als jij je ontwerp later verwijdert. Je kunt kopiëren per ontwerp uitzetten.',
                    'Plaats alleen ontwerpen en foto\'s die van jou zijn of waarvoor je toestemming hebt.',
                ],
            },
            {
                heading: '4. Wat niet mag',
                blocks: [
                    [
                        'Inhoud die illegaal, haatdragend, discriminerend, gewelddadig of seksueel expliciet is.',
                        'Anderen lastigvallen, bedreigen of zich voordoen als iemand anders.',
                        'Inhoud plaatsen die inbreuk maakt op rechten van anderen, zoals het auteursrecht op een patroon of foto.',
                        'Spam, reclame of misleidende inhoud.',
                        'De app misbruiken, bijvoorbeeld door beveiliging te omzeilen of de dienst te overbelasten.',
                    ],
                ],
            },
            {
                heading: '5. Melden en moderatie',
                blocks: [
                    'Zie je iets wat niet mag? Meld het via het menu ⋯ bij een ontwerp, het vlagje op een foto, of het menu op iemands profiel. Je kunt ook gebruikers blokkeren; je ziet hun inhoud dan niet meer en zij kunnen je niet meer volgen.',
                    'We bekijken meldingen zo snel mogelijk, in de regel binnen 24 uur. Inhoud die in strijd is met deze voorwaarden halen we weg, en bij (herhaalde) overtredingen kunnen we een account blokkeren of verwijderen.',
                ],
            },
            {
                heading: '6. Patronen',
                blocks: [
                    'Patronen worden automatisch berekend uit je ontwerp. We doen ons best om ze kloppend te maken, maar kunnen niet garanderen dat ze foutloos zijn of precies het resultaat geven dat je verwacht. Let op: amigurumi met kleine onderdelen (zoals veiligheidsoogjes) zijn niet geschikt voor kinderen onder de 3 jaar.',
                ],
            },
            {
                heading: '7. Premium',
                blocks: [
                    'Een groot deel van Stitchify is gratis. Met premium krijg je meer, zoals onbeperkt eigen patronen en alle vormen (zie de pagina Premium in de app). Premium koop je in de iPhone-app via de App Store, als abonnement of eenmalige aankoop; de prijs en looptijd zie je voordat je koopt.',
                    'De betaling loopt via je Apple ID. Een abonnement wordt automatisch verlengd voor dezelfde periode, tenzij je het minstens 24 uur voor het einde van de periode opzegt in de instellingen van je Apple ID. Na opzeggen houd je premium tot het einde van de periode die je al betaald hebt. Terugbetalingen vraag je aan bij Apple. Voor aankopen in de App Store gelden ook de voorwaarden van Apple.',
                    'Loopt premium af, dan blijft alles wat je gemaakt hebt van jou en zichtbaar. Je kunt dan alleen geen nieuwe patronen maken boven de gratis limiet, en geen premium-vormen meer opslaan.',
                ],
            },
            {
                heading: '8. Beschikbaarheid en aansprakelijkheid',
                blocks: [
                    'Stitchify wordt aangeboden zoals het is. We streven naar een goed werkende app, maar kunnen niet garanderen dat die altijd beschikbaar en foutloos is. Maak zelf een kopie van wat belangrijk voor je is. Voor zover de wet dat toestaat, zijn we niet aansprakelijk voor schade door het gebruik van de app of het (tijdelijk) niet beschikbaar zijn ervan.',
                ],
            },
            {
                heading: '9. Wijzigingen',
                blocks: [
                    'We kunnen deze voorwaarden aanpassen. De datum bovenaan laat zien wanneer dat voor het laatst gebeurde; bij belangrijke wijzigingen laten we het je in de app weten. Gebruik je de app daarna nog, dan gelden de nieuwe voorwaarden.',
                ],
            },
            {
                heading: '10. Toepasselijk recht',
                blocks: [
                    'Op deze voorwaarden is Nederlands recht van toepassing. Komen we er samen niet uit, dan is de bevoegde rechter in Nederland aan zet; als consument behoud je daarnaast de bescherming van het recht van het land waar je woont.',
                ],
            },
            {
                heading: '11. Contact',
                blocks: [`Vragen over deze voorwaarden? Mail naar ${email}.`],
            },
        ],
    },
};

const en: { privacy: LegalDocument; terms: LegalDocument } = {
    privacy: {
        title: 'Privacy policy',
        intro: 'This privacy policy explains which data Stitchify processes about you, why, and what your rights are. Stitchify has no ads, no tracking and no analytics, and does not sell data.',
        sections: [
            {
                heading: '1. Who is responsible',
                blocks: [
                    `Stitchify is made and run by ${name}, who is the controller of your data as described in this policy. Questions or requests? Email ${email}.`,
                ],
            },
            {
                heading: '2. What data we process',
                blocks: [
                    [
                        'Account: your email address, your password (stored encrypted by Firebase Authentication; we cannot see it), your username and the date you created your account.',
                        'What you make: your designs (name, tags, notes, shapes, colours and yarn), photos you add to a design or as a finished amigurumi, and the text with those photos.',
                        'Favourites: which designs you favourited. This is private; others only see how often a design was favourited.',
                        'Free or premium: whether you have premium (and until when, and whether your subscription renews automatically), and how many designs of your own you have. This is private; only you can see it. If you buy premium in the iPhone app, you pay through Apple: we never see your name, address or payment details.',
                        'Following and blocking: who you follow and who follows you, and who you blocked (the latter is private).',
                        'Reports: if you report content, we keep the report together with your account so we can handle it.',
                        'Bug reports: what you describe, with your account, the page you were on, the app version, your device and browser, your screen size and language, and whether we may email you about it. A bug report also reaches us by email.',
                        'Technical data: when you sign in and use the app, Firebase processes data such as your IP address and information about your device and browser, to run and secure the service.',
                        'On your device: your language choice and a temporary copy (cache) of data so the app is fast. It is cleared when you sign out.',
                    ],
                ],
            },
            {
                heading: '3. Purposes and legal basis',
                blocks: [
                    [
                        'To run the app: your account, your designs, generating patterns, favourites and following. Legal basis: our agreement with you (Article 6(1)(b) GDPR).',
                        'To keep the app safe: preventing abuse, handling reports and applying blocks. Legal basis: our legitimate interest in a safe community (Article 6(1)(f) GDPR).',
                        'To provide premium when you buy it. Legal basis: the agreement with you (Article 6(1)(b) GDPR).',
                        'To fix bugs you report, and to email you about them if you allow it. Legal basis: our legitimate interest in a well-working app (Article 6(1)(f) GDPR).',
                        'To send emails that belong to your account, such as verifying your email address or resetting your password. No newsletters or advertising.',
                    ],
                ],
            },
            {
                heading: '4. What others can see',
                blocks: [
                    'Other signed-in users can see your username, your designs, your photos and their text, and who you follow and who follows you. Your email address, your favourites and who you block are never visible to others. People who are not signed in cannot see anything of yours.',
                ],
            },
            {
                heading: '5. Services we use',
                blocks: [
                    'We use these processors, bound by agreements on protecting your data:',
                    [
                        'Google Firebase (Google Ireland Ltd. / Google LLC): sign-in (Authentication), storing your account and designs (Cloud Firestore).',
                        'Cloudinary Ltd.: storing and showing photos.',
                        'RevenueCat, Inc.: keeping track of premium purchases in the iPhone app. RevenueCat only knows you by your account id, not by your name or email address.',
                        'Cloudflare, Inc.: our server (a Cloudflare Worker), which updates your premium status after a purchase and forwards bug reports.',
                        'Resend (Plus Five Five, Inc.): forwarding bug reports to us by email.',
                    ],
                    'If you buy premium in the iPhone app, Apple handles the payment. Apple is responsible for that itself, and Apple\'s privacy policy applies.',
                    'These services may process data in the United States. Such transfers are covered by the EU-US Data Privacy Framework and/or the European Commission\'s standard contractual clauses.',
                ],
            },
            {
                heading: '6. How long we keep data',
                blocks: [
                    [
                        'We keep your data for as long as your account exists.',
                        'If you delete your account (Account settings → Delete account), your account, designs, photo records, favourites, follows and blocks are removed from our database immediately. The photo files themselves are stored at Cloudinary; we delete them within 30 days.',
                        'We keep reports until they are handled and for at most one year after that, to recognise repeated abuse.',
                        'We keep bug reports until the bug is fixed, and for at most one year.',
                        'Apple and RevenueCat keep purchase records for as long as the law (including tax rules) requires.',
                        'What remains: copies others made of your designs (with your permission) and photos others posted of something they made from your pattern. Those belong to them.',
                    ],
                ],
            },
            {
                heading: '7. Your rights',
                blocks: [
                    `You have the right to access, correct, delete and port your data, and to object to its processing. Much of this you can do in the app yourself (change your username, delete designs and photos, delete your account). For anything else, email ${email}; we respond within one month.`,
                    'If you disagree with how we handle your data, you can lodge a complaint with the Dutch Data Protection Authority (autoriteitpersoonsgegevens.nl) or the authority in your country.',
                ],
            },
            {
                heading: '8. Age',
                blocks: ['Stitchify is intended for people aged 16 and over. If you are younger, you need permission from a parent or guardian.'],
            },
            {
                heading: '9. Security',
                blocks: [
                    'Connections to the app are encrypted. Access to data is restricted in the database itself: you can only change your own data, and only you can read private data such as your favourites and blocks.',
                ],
            },
            {
                heading: '10. Changes',
                blocks: ['If we change this policy, the new date is shown at the top. For important changes we will let you know in the app.'],
            },
        ],
    },
    terms: {
        title: 'Terms of use',
        intro: 'These terms apply to using Stitchify. By creating an account you agree to them.',
        sections: [
            {
                heading: '1. About Stitchify',
                blocks: [
                    `Stitchify is an app for designing amigurumi and getting a crochet pattern for them, and for viewing designs by others. Stitchify is made by ${name} (${email}). Using it is free.`,
                ],
            },
            {
                heading: '2. Your account',
                blocks: [
                    [
                        'You are 16 or older, or you have permission from a parent or guardian.',
                        'An account is personal. Keep your password secret; you are responsible for what happens with your account.',
                        'You can delete your account yourself at any time in the account settings.',
                    ],
                ],
            },
            {
                heading: '3. Your designs and photos',
                blocks: [
                    'What you make and post stays yours. You allow Stitchify to store it and show it to other users for as long as it is in the app; nothing more.',
                    'If "allow copying" is on for a design, other users may use it as the basis for their own design. Such a copy remains even if you later delete your design. You can turn copying off per design.',
                    'Only post designs and photos that are yours or that you have permission to post.',
                ],
            },
            {
                heading: '4. What is not allowed',
                blocks: [
                    [
                        'Content that is illegal, hateful, discriminatory, violent or sexually explicit.',
                        'Harassing or threatening others, or impersonating someone.',
                        "Content that infringes others' rights, such as the copyright in a pattern or photo.",
                        'Spam, advertising or misleading content.',
                        'Abusing the app, for example by circumventing security or overloading the service.',
                    ],
                ],
            },
            {
                heading: '5. Reporting and moderation',
                blocks: [
                    "See something that isn't allowed? Report it via the ⋯ menu on a design, the flag on a photo, or the menu on someone's profile. You can also block users; you will no longer see their content and they can no longer follow you.",
                    'We review reports as quickly as possible, normally within 24 hours. We remove content that breaks these terms, and for (repeated) violations we may suspend or delete an account.',
                ],
            },
            {
                heading: '6. Patterns',
                blocks: [
                    'Patterns are calculated automatically from your design. We do our best to make them correct, but cannot guarantee that they are error-free or give exactly the result you expect. Note: amigurumi with small parts (such as safety eyes) are not suitable for children under 3.',
                ],
            },
            {
                heading: '7. Premium',
                blocks: [
                    'Much of Stitchify is free. Premium gives you more, such as unlimited designs of your own and all shapes (see the Premium page in the app). You buy premium in the iPhone app through the App Store, as a subscription or a one-time purchase; you see the price and duration before you buy.',
                    'Payment is charged to your Apple ID. A subscription renews automatically for the same period unless you cancel it at least 24 hours before the end of the period in your Apple ID settings. After cancelling you keep premium until the end of the period you already paid for. Refunds are requested from Apple. Purchases in the App Store are also subject to Apple\'s terms.',
                    'If premium ends, everything you made stays yours and stays visible. You just can\'t create new designs beyond the free limit or save premium shapes anymore.',
                ],
            },
            {
                heading: '8. Availability and liability',
                blocks: [
                    'Stitchify is provided as is. We aim for a well-working app but cannot guarantee it is always available and free of errors. Keep your own copy of anything important to you. To the extent permitted by law, we are not liable for damage resulting from using the app or from it being (temporarily) unavailable.',
                ],
            },
            {
                heading: '9. Changes',
                blocks: [
                    'We may change these terms. The date at the top shows when they were last changed; for important changes we will let you know in the app. If you keep using the app afterwards, the new terms apply.',
                ],
            },
            {
                heading: '10. Governing law',
                blocks: [
                    'These terms are governed by Dutch law. If we cannot resolve a dispute together, the competent court in the Netherlands has jurisdiction; as a consumer you also keep the protection of the law of the country where you live.',
                ],
            },
            {
                heading: '11. Contact',
                blocks: [`Questions about these terms? Email ${email}.`],
            },
        ],
    },
};

export const LEGAL_CONTENT: Record<string, { privacy: LegalDocument; terms: LegalDocument }> = { nl, en };
