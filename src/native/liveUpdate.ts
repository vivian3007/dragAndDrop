import { Capacitor } from "@capacitor/core";
import { LiveUpdate } from "@capawesome/capacitor-live-update";
import { terminate, waitForPendingWrites } from "firebase/firestore";
import { db } from "../../firebase-config.js";
import { APP_BUILT_AT } from "../appVersion";

// Updates van de webcode in de Android-app, zonder nieuwe APK. Bij elke `npm run deploy:web`
// staat op Firebase Hosting een zip met de nieuwe build en een latest.json die ernaar wijst
// (scripts/build-update-bundle.mjs). De app haalt die op, downloadt een nieuwere build op de
// achtergrond en zet hem klaar; na een herstart (meteen, of de volgende keer dat de app opstart)
// draait de nieuwe versie. Start die niet goed op, dan gaat de plugin vanzelf terug naar de
// vorige (readyTimeout in capacitor.config.ts).

export type LatestBundle = {
    bundleId: string;
    builtAt: string;
    // Adres van de zip, relatief aan latest.json (of volledig).
    url: string;
    checksum?: string;
    minNativeVersion?: number;
};

export type UpdateDecision = "none" | "download" | "native";

// Wat er moet gebeuren met wat er online staat, gegeven deze build en deze APK:
//  - "native": de nieuwe webcode heeft een nieuwere APK nodig (melding, geen live update);
//  - "download": er is een nieuwere build die op deze APK werkt;
//  - "none": niets nieuws (of iets ouders: nooit terug naar een oudere versie).
export function decideUpdate(latest: LatestBundle, current: { builtAt: string; nativeVersion: number }): UpdateDecision {
    const latestTime = Date.parse(latest.builtAt);
    const currentTime = Date.parse(current.builtAt);
    if (!latest.bundleId || Number.isNaN(latestTime)) return "none";
    if (!Number.isNaN(currentTime) && latestTime <= currentTime) return "none";
    if ((latest.minNativeVersion ?? 1) > current.nativeVersion) return "native";
    return "download";
}

const DEFAULT_UPDATE_URL = "https://stitchify-854f7.web.app/updates/latest.json";

// Alleen in de echte app, en niet tijdens ontwikkelen (vite dev, of tegen de emulator), tenzij
// VITE_UPDATE_URL expliciet gezet is (testen met een preview-kanaal van Firebase Hosting).
function updateUrl(): string | null {
    if (!Capacitor.isNativePlatform()) return null;
    if (import.meta.env.VITE_UPDATE_URL) return import.meta.env.VITE_UPDATE_URL;
    if (import.meta.env.DEV || import.meta.env.VITE_USE_EMULATORS === "true") return null;
    return DEFAULT_UPDATE_URL;
}

export const liveUpdatesEnabled = () => updateUrl() !== null;

// Zo snel mogelijk na het opstarten: deze versie werkt, niet terugrollen. Ook als updates uit
// staan, want de plugin rolt anders na readyTimeout terug naar de versie uit de APK.
export async function markAppReady() {
    if (!Capacitor.isNativePlatform()) return;
    try {
        const result = await LiveUpdate.ready();
        if (result.rollback) console.warn("Live update teruggedraaid naar", result.currentBundleId ?? "de versie uit de APK");
    } catch (error) {
        console.error("Live update: ready() mislukt:", error);
    }
}

// Kijkt of er een nieuwere versie is en zet die klaar. "ready": de nieuwe versie staat klaar
// voor de volgende start (of meteen, met applyUpdateNow). Fouten (offline, niets online) zijn
// geen probleem: dan gewoon "none".
export async function checkForUpdate(): Promise<"none" | "ready" | "native"> {
    const url = updateUrl();
    if (!url) return "none";
    try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) return "none";
        const latest = (await response.json()) as LatestBundle;
        const { versionCode } = await LiveUpdate.getVersionCode();
        const decision = decideUpdate(latest, { builtAt: APP_BUILT_AT, nativeVersion: Number(versionCode) || 0 });
        if (decision === "native") return "native";
        if (decision === "none") return "none";

        // Een versie die al eens niet opstartte (teruggedraaid), niet opnieuw proberen: anders
        // zou elke start 10 s hangen. De plugin houdt die lijst bij (autoBlockRolledBackBundles).
        const { bundleIds: blocked } = await LiveUpdate.getBlockedBundles();
        if (blocked.includes(latest.bundleId)) return "none";

        const { bundleIds } = await LiveUpdate.getDownloadedBundles();
        if (!bundleIds.includes(latest.bundleId)) {
            await LiveUpdate.downloadBundle({
                bundleId: latest.bundleId,
                url: new URL(latest.url, url).toString(),
                checksum: latest.checksum,
            });
        }
        await LiveUpdate.setNextBundle({ bundleId: latest.bundleId });
        return "ready";
    } catch (error) {
        console.warn("Live update: controleren mislukt:", error);
        return "none";
    }
}

// Meteen naar de klaargezette versie. Eerst de laatste wijzigingen naar Firestore (hooguit 5 s;
// offline blijven ze in de lokale cache staan) en Firestore netjes afsluiten: de nieuwe versie
// moet de IndexedDB-cache kunnen openen, en reload() herstart alleen de WebView.
export async function applyUpdateNow() {
    await Promise.race([waitForPendingWrites(db), new Promise((resolve) => setTimeout(resolve, 5000))]).catch(() => {});
    await terminate(db).catch(() => {});
    await LiveUpdate.reload();
}
