import { writePsd } from "ag-psd";
import { describe, expect, it } from "vitest";
import { largeFileMessage } from "../src/fileLimits";
import { psdCanvasSize, readPsdFile } from "../src/import/psd";

// Dosya boyutu sınırları (v2.24).

describe("dosya sınırları", () => {
  it("büyük dosya okunmadan bildirilir", () => {
    expect(largeFileMessage({ size: 1000 })).toBeNull();
    const big = { size: 600 * 1024 * 1024 };
    expect(largeFileMessage(big)).toBe(
      "The file is too large to open (600 MB; the limit is 512 MB).",
    );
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
