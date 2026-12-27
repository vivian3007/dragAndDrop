import { describe, expect, it } from "vitest";
import { decideUpdate, type LatestBundle } from "./liveUpdate";

const latest = (builtAt: string, minNativeVersion = 1): LatestBundle => ({
    bundleId: `${builtAt}-abc`,
    builtAt,
    url: "x.zip",
    minNativeVersion,
});
const current = { builtAt: "2026-12-18T12:00:00.000Z", nativeVersion: 1 };

describe("live updates: wanneer bijwerken", () => {
    it("een nieuwere build: downloaden", () => {
        expect(decideUpdate(latest("2026-12-18T13:00:00.000Z"), current)).toBe("download");
    });

    it("dezelfde build: niets", () => {
        expect(decideUpdate(latest(current.builtAt), current)).toBe("none");
    });

    it("een oudere build (bv. een lokaal gebouwde APK die nieuwer is): nooit terug", () => {
        expect(decideUpdate(latest("2026-12-17T12:00:00.000Z"), current)).toBe("none");
    });

    it("een nieuwere build die een nieuwere APK nodig heeft: melding", () => {
        expect(decideUpdate(latest("2026-12-18T13:00:00.000Z", 2), current)).toBe("native");
    });

    it("een oudere build die een nieuwere APK nodig zou hebben: ook niets", () => {
        expect(decideUpdate(latest("2026-12-17T12:00:00.000Z", 2), current)).toBe("none");
    });

    it("onzin in latest.json: niets", () => {
        expect(decideUpdate({ bundleId: "", builtAt: "gisteren", url: "" }, current)).toBe("none");
    });

    it("zonder minNativeVersion: elke APK is goed", () => {
        expect(decideUpdate({ bundleId: "b", builtAt: "2026-12-19T00:00:00.000Z", url: "b.zip" }, current)).toBe("download");
    });
});
