import { createDocument } from "@kare/core";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { FILE_LIMITS, fileTooLarge, openProject, serializeJson, writeKare } from "../src";

// Açılan dosyaların boyut sınırları (v2.23.1): aşırı büyük dosya ve zip bombası reddedilir.

const small = { fileBytes: 10_000, unpackedBytes: 50_000, entries: 3 };

describe("dosya sınırları", () => {
  it("normal proje sınırlarla açılır", () => {
    const doc = createDocument({ name: "A" });
    expect(openProject(writeKare(doc)).ok).toBe(true);
    expect(openProject(strToU8(serializeJson(doc))).ok).toBe(true);
  });

  it("çok büyük dosya açılmadan reddedilir", () => {
    const big = new Uint8Array(small.fileBytes + 1);
    const result = openProject(big, small);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/too large to open/);
    expect(fileTooLarge(FILE_LIMITS.fileBytes + 1)).toMatch(/limit is 512 MB/);
    expect(fileTooLarge(1000)).toBeNull();
  });

  it("açılınca çok büyüyen paket (zip bombası) reddedilir", () => {
    // 200 KB sıfır: sıkıştırılmış hali birkaç yüz bayt.
    const bomb = zipSync({
      "project.json": strToU8("{}"),
      "assets/a.png": new Uint8Array(200_000),
    });
    expect(bomb.length).toBeLessThan(small.fileBytes);
    const result = openProject(bomb, small);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/package is too large/);
  });

  it("çok sayıda dosya içeren paket reddedilir", () => {
    const files = Object.fromEntries(
      Array.from({ length: 5 }, (_, i) => [`assets/${i}.png`, new Uint8Array(1)]),
    );
    const result = openProject(zipSync({ "project.json": strToU8("{}"), ...files }), small);
    expect(result.ok).toBe(false);
  });
});
