import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Button, CircularProgress, DialogContent, Typography } from "@mui/material";
import { SystemUpdateAltOutlined } from "@mui/icons-material";
import { App as CapacitorApp } from "@capacitor/app";
import AppDialog from "../AppDialog";
import { useT } from "../i18n/LanguageProvider";
import { applyUpdateNow, checkForUpdate, liveUpdatesEnabled, markAppReady } from "./liveUpdate";

// Niet vaker dan dit opnieuw kijken als je de app weer opent.
const CHECK_INTERVAL_MS = 30 * 60 * 1000;

const isEditor = (pathname: string) => /^\/[^/]+\/editor$/.test(pathname);

// In de Android-app: bij opstarten en terugkeren kijken of er een nieuwe versie is (zie
// liveUpdate.ts). Staat die klaar, dan de vraag om te herstarten; niet midden in de editor,
// maar zodra je die verlaat. "Later" is ook goed: de volgende start is het de nieuwe versie.
// Heeft de nieuwe versie een nieuwere APK nodig, dan alleen een melding.
export default function UpdatePrompt() {
    const t = useT();
    const { pathname } = useLocation();
    const [status, setStatus] = useState<"ready" | "native" | null>(null);
    const [dismissed, setDismissed] = useState(false);
    const [restarting, setRestarting] = useState(false);
    const lastCheckRef = useRef(0);

    useEffect(() => {
        markAppReady();
        if (!liveUpdatesEnabled()) return;

        const check = async () => {
            if (Date.now() - lastCheckRef.current < CHECK_INTERVAL_MS) return;
            lastCheckRef.current = Date.now();
            const result = await checkForUpdate();
            if (result !== "none") setStatus(result);
        };
        check();
        const listener = CapacitorApp.addListener("resume", check);
        return () => {
            listener.then((handle) => handle.remove());
        };
    }, []);

    const open = status !== null && !dismissed && !isEditor(pathname);

    const restart = async () => {
        setRestarting(true);
        try {
            await applyUpdateNow();
        } catch (error) {
            console.error("Herstarten voor de update mislukt:", error);
            setRestarting(false);
            setDismissed(true);
        }
    };

    return (
        <AppDialog open={open} onClose={() => setDismissed(true)} maxWidth="xs">
            <DialogContent sx={{ padding: 4 }}>
                <Typography variant="h5" gutterBottom sx={{ pr: 4, display: "flex", alignItems: "center", gap: 1 }}>
                    <SystemUpdateAltOutlined sx={{ color: "var(--color-secondary)" }} />
                    {t(status === "native" ? "update.native.title" : "update.ready.title")}
                </Typography>
                <Typography sx={{ mb: 2 }}>
                    {t(status === "native" ? "update.native.text" : "update.ready.text")}
                </Typography>
                <div className="premium-dialog-actions">
                    {status === "ready" && (
                        <Button variant="contained" onClick={restart} disabled={restarting}>
                            {restarting ? <CircularProgress size={20} sx={{ color: "var(--color-bg)" }} /> : t("update.ready.restart")}
                        </Button>
                    )}
                    <Button variant="outlined" onClick={() => setDismissed(true)} disabled={restarting}>
                        {t(status === "native" ? "update.native.ok" : "update.ready.later")}
                    </Button>
                </div>
            </DialogContent>
        </AppDialog>
    );
}
