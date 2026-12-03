import { writePsd } from "ag-psd";
import { describe, expect, it } from "vitest";
import { largeFileMessage } from "../src/fileLimits";
import { setLanguage } from "../src/i18n";
import { psdCanvasSize, readPsdFile } from "../src/import/psd";

// Dosya boyutu sınırları (v2.23.1).

describe("dosya sınırları", () => {
  it("büyük dosya okunmadan bildirilir; ileti çevrilir", () => {
    expect(largeFileMessage({ size: 1000 })).toBeNull();
    const big = { size: 600 * 1024 * 1024 };
    expect(largeFileMessage(big)).toBe(
      "The file is too large to open (600 MB; the limit is 512 MB).",
    );
    setLanguage("tr");
    expect(largeFileMessage(big)).toBe("Dosya açılamayacak kadar büyük (600 MB; sınır 512 MB).");
    setLanguage("en");
  });

  it("PSD başlığındaki tuval boyutu okunur; çok büyük tuval reddedilir", () => {
    const bytes = new Uint8Array(writePsd({ width: 40, height: 30, children: [] }));
    expect(psdCanvasSize(bytes)).toEqual({ width: 40, height: 30 });
    expect(psdCanvasSize(new Uint8Array(30))).toBeNull();
    // Başlıktaki boyutu 20 000 × 20 000 yap (katmanlar okunmadan reddedilmeli).
    const view = new DataView(bytes.buffer);
    view.setUint32(14, 20_000);
    view.setUint32(18, 20_000);
    const result = readPsdFile(bytes);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/too large \(20000 × 20000 pixels/);
  });
});
