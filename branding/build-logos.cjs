// Maakt de logo-afbeeldingen voor de app en de opstartschermen (splash) uit de transparante
// bronbestanden in branding/.
// Gebruik: node branding/build-logos.cjs
const path = require('path');
const fs = require('fs');
const sharp = require(path.join(__dirname, '..', 'node_modules', 'sharp'));

const ROOT = path.join(__dirname, '..');
const LOGO = path.join(__dirname, 'stitchify-logo-transparant.png'); // met tekst
const MARK = path.join(__dirname, 'stitchify-bolletje-transparant.png'); // zonder tekst
const SPLASH_BG = '#F1E3E0'; // --color-bg in src/styles.css

const trimmed = (file) => sharp(file).trim({ threshold: 1 }).png().toBuffer();

function findSplashes(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) findSplashes(full, out);
        else if (/^splash.*\.png$/.test(entry.name)) out.push(full);
    }
    return out;
}

(async () => {
    const logo = await trimmed(LOGO);
    const mark = await trimmed(MARK);

    // 1. Web: logo met tekst (navbar, inlogscherm) en zonder tekst (placeholder)
    const webDir = path.join(ROOT, 'src', 'assets');
    fs.mkdirSync(webDir, { recursive: true });
    await sharp(logo).resize({ height: 240 }).png({ compressionLevel: 9, palette: true, quality: 90 })
        .toFile(path.join(webDir, 'stitchify-logo.png'));
    await sharp(mark).resize({ width: 320 }).png({ compressionLevel: 9, palette: true, quality: 90 })
        .toFile(path.join(webDir, 'stitchify-mark.png'));

    // 2. Splash: logo met tekst gecentreerd op de lichte app-achtergrond, in elk bestaand
    //    splashbestand (bronnen in assets/, Android-drawables en iOS-imageset), op eigen maat.
    const splashes = [
        ...findSplashes(path.join(ROOT, 'assets')),
        ...findSplashes(path.join(ROOT, 'android', 'app', 'src', 'main', 'res')),
        ...findSplashes(path.join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'Splash.imageset')),
    ];
    for (const file of splashes) {
        const { width, height } = await sharp(file).metadata();
        const logoWidth = Math.round(Math.min(width, height) * 0.55);
        const resized = await sharp(logo).resize({ width: logoWidth }).png().toBuffer();
        const out = await sharp({ create: { width, height, channels: 4, background: SPLASH_BG } })
            .composite([{ input: resized, gravity: 'center' }])
            .png()
            .toBuffer();
        fs.writeFileSync(file, out);
        console.log('splash', path.relative(ROOT, file), `${width}x${height}`);
    }
})();
