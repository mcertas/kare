import { describe, expect, it } from "vitest";
import { createGestureTracker, TAP_MAX_MS } from "../src/gestures";

// Dokunma hareketleri (v2.10).

describe("dokunma hareketleri", () => {
  it("iki parmak birlikte kayınca görünüm kayar", () => {
    const g = createGestureTracker({ panWithOneFinger: () => false });
    g.down(1, { x: 100, y: 100 }, 0);
    g.down(2, { x: 200, y: 100 }, 10);
    const a = g.move(1, { x: 130, y: 120 });
    // Orta nokta (150, 100) → (165, 110).
    expect(a?.pan).toEqual({ x: 15, y: 10 });
    expect(a?.zoom).toBeCloseTo(Math.hypot(70, 20) / 100, 9);
    const b = g.move(2, { x: 230, y: 120 });
    expect(b?.pan.x).toBeCloseTo(15, 9);
    expect(b?.pan.y).toBeCloseTo(10, 9);
    expect(b?.zoom).toBeCloseTo(100 / Math.hypot(70, 20), 9);
  });

  it("parmaklar açılınca yakınlaşır, ortaları çevresinde", () => {
    const g = createGestureTracker({ panWithOneFinger: () => false });
    g.down(1, { x: 100, y: 100 }, 0);
    g.down(2, { x: 200, y: 100 }, 0);
    const change = g.move(2, { x: 300, y: 100 });
    expect(change?.zoom).toBeCloseTo(2, 9);
    expect(change?.center).toEqual({ x: 200, y: 100 });
  });

  it("tek parmak kalem yokken görünümü değiştirmez, kalemden sonra kaydırır", () => {
    let pen = false;
    const g = createGestureTracker({ panWithOneFinger: () => pen });
    g.down(1, { x: 0, y: 0 }, 0);
    expect(g.move(1, { x: 50, y: 0 })).toBeNull();
    pen = true;
    expect(g.move(1, { x: 80, y: 10 })?.pan).toEqual({ x: 30, y: 10 });
  });

  it("iki ve üç parmakla kısa dokunuşlar sayılır", () => {
    const g = createGestureTracker({ panWithOneFinger: () => false });
    g.down(1, { x: 100, y: 100 }, 0);
    g.down(2, { x: 200, y: 100 }, 20);
    expect(g.up(1, 120)).toBeNull();
    expect(g.up(2, 150)).toBe(2);

    g.down(3, { x: 100, y: 100 }, 1000);
    g.down(4, { x: 150, y: 100 }, 1010);
    g.down(5, { x: 200, y: 100 }, 1020);
    g.move(4, { x: 154, y: 103 });
    g.up(3, 1100);
    g.up(4, 1110);
    expect(g.up(5, 1120)).toBe(3);
  });

  it("kıpırdayan, uzun süren ya da kesilen dokunuş sayılmaz", () => {
    const g = createGestureTracker({ panWithOneFinger: () => false });
    g.down(1, { x: 0, y: 0 }, 0);
    g.down(2, { x: 100, y: 0 }, 0);
    g.move(2, { x: 140, y: 0 });
    g.up(1, 50);
    expect(g.up(2, 60)).toBeNull();

    g.down(1, { x: 0, y: 0 }, 1000);
    g.down(2, { x: 100, y: 0 }, 1000);
    g.up(1, 1000 + TAP_MAX_MS + 50);
    expect(g.up(2, 1000 + TAP_MAX_MS + 60)).toBeNull();

    g.down(1, { x: 0, y: 0 }, 5000);
    g.down(2, { x: 100, y: 0 }, 5000);
    g.cancel(1);
    expect(g.up(2, 5050)).toBeNull();
    expect(g.count()).toBe(0);
  });
});
