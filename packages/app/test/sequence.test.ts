import { describe, expect, it } from "vitest";
import { sequenceName, sequenceOrder, sequenceSize } from "../src/import/sequence";

// Resim dizisi içe aktarma (v2.22).

describe("resim dizisi", () => {
  it("dosyalar içlerindeki numaraya göre sıralanır", () => {
    const names = ["walk_10.png", "walk_2.png", "walk_1.png", "Walk_3.png"];
    expect(sequenceOrder(names.map((name) => ({ name }))).map((f) => f.name)).toEqual([
      "walk_1.png",
      "walk_2.png",
      "Walk_3.png",
      "walk_10.png",
    ]);
  });

  it("katman adı ortak baştır; sondaki numara ve ayraçlar atılır", () => {
    expect(sequenceName(["walk_001.png", "walk_002.png", "walk_010.png"])).toBe("walk");
    expect(sequenceName(["Jump 01.jpg", "Jump 02.jpg"])).toBe("Jump");
    expect(sequenceName(["a.png", "b.png"])).toBe("Image sequence");
    expect(sequenceName(["0001.png", "0002.png"])).toBe("Image sequence");
  });

  it("çok büyük resimler raster sınırına küçültülür, oran korunur", () => {
    expect(sequenceSize(1920, 1080)).toEqual({ width: 1920, height: 1080 });
    expect(sequenceSize(16384, 4096)).toEqual({ width: 8192, height: 2048 });
  });
});
