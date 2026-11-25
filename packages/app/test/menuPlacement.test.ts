import { describe, expect, it } from "vitest";
import { menuPlacement } from "../src/menuPlacement";

// Açılır menünün yönü (v2.15.2): katman ekleme menüsü panelde yarım görünmesin.

const viewport = { width: 1200, height: 800 };
const menu = { width: 170, height: 300 };

describe("açılır menünün yeri", () => {
  it("altında yer varsa aşağı açılır", () => {
    const p = menuPlacement({ top: 100, bottom: 126, left: 900 }, menu, viewport);
    expect(p.direction).toBe("down");
    expect(p.top).toBe(130);
    expect(p.maxHeight).toBeGreaterThanOrEqual(menu.height);
  });

  it("altında yer yoksa yukarı açılır, alt kenarı düğmenin hemen üstünde biter", () => {
    const p = menuPlacement({ top: 700, bottom: 726, left: 900 }, menu, viewport);
    expect(p.direction).toBe("up");
    expect(p.top + menu.height).toBe(696);
  });

  it("iki yön de yetmezse geniş tarafa açılır ve yüksekliği sınırlanır", () => {
    const p = menuPlacement(
      { top: 300, bottom: 326, left: 10 },
      { width: 170, height: 900 },
      viewport,
    );
    expect(p.direction).toBe("down");
    expect(p.top).toBe(330);
    expect(p.maxHeight).toBe(800 - 326 - 4 - 8);
  });

  it("sağ kenara taşmaz", () => {
    const p = menuPlacement({ top: 100, bottom: 126, left: 1150 }, menu, viewport);
    expect(p.left).toBe(1200 - 170 - 8);
  });
});
