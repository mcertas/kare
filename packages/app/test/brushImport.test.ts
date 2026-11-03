import { describe, expect, it } from "vitest";
import { brushName } from "../src/brushImport";

describe("brushName", () => {
  it("dosya adından uzantıyı atar; boşsa varsayılan ad", () => {
    expect(brushName("yıldız.png")).toBe("yıldız");
    expect(brushName("kara.kalem.webp")).toBe("kara.kalem");
    expect(brushName(".png")).toBe("Brush");
  });
});
