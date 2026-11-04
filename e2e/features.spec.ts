import { expect, test } from "@playwright/test";

// Tarayıcının kare'nin kullandığı API'leri sunup sunmadığı; sonuç docs/browser-support.md'deki
// tabloya yazılır. Zorunlu olanlar yoksa test başarısız olur, isteğe bağlılar yalnızca
// raporlanır (uygulama onlarsız da çalışır).
test("browser features", async ({ page }, testInfo) => {
  await page.goto("/");
  const features = await page.evaluate(async () => {
    const w = window as unknown as Record<string, unknown>;
    const videoEncoder = typeof w["VideoEncoder"] === "function";
    const codec = async (codec: string) => {
      if (!videoEncoder) return false;
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width: 640,
        height: 360,
        bitrate: 1_000_000,
        framerate: 24,
      }).catch(() => ({ supported: false }));
      return support.supported === true;
    };
    return {
      required: {
        canvas2d: !!document.createElement("canvas").getContext("2d"),
        createImageBitmap: typeof createImageBitmap === "function",
        indexedDB: typeof indexedDB !== "undefined",
        pointerEvents: typeof PointerEvent === "function",
      },
      optional: {
        fileSystemAccess: "showSaveFilePicker" in w,
        videoEncoder,
        h264: await codec("avc1.42001f"),
        vp9: await codec("vp09.00.10.08"),
        offscreenCanvas: typeof OffscreenCanvas === "function",
        webAudio: typeof AudioContext === "function",
        serviceWorker: "serviceWorker" in navigator,
        launchQueue: "launchQueue" in w,
        canvasFilter: "filter" in (document.createElement("canvas").getContext("2d") ?? {}),
      },
    };
  });
  testInfo.annotations.push({ type: "features", description: JSON.stringify(features) });
  console.log(`${testInfo.project.name}: ${JSON.stringify(features)}`);
  for (const [name, ok] of Object.entries(features.required)) {
    expect(ok, `${name} is required`).toBe(true);
  }
});
