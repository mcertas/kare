import { describe, expect, it } from "vitest";
import { createFlip, PEEK_HOLD_MS } from "../src/flip";

// Işık masası (v2.23): kısa basış gider, uzun basış bırakınca geri döner.

function setup(targets: Record<string, number | null>) {
  let frame = 10;
  let time = 0;
  const flip = createFlip({
    frame: () => frame,
    setFrame: (f) => (frame = f),
    target: (direction) => targets[direction === -1 ? "back" : "next"] ?? null,
    now: () => time,
  });
  return {
    flip,
    frame: () => frame,
    wait: (ms: number) => (time += ms),
  };
}

describe("ışık masası", () => {
  it("kısa basış o çizime gider ve orada kalır", () => {
    const t = setup({ back: 4 });
    expect(t.flip.press(-1)).toBe(true);
    t.wait(PEEK_HOLD_MS - 50);
    t.flip.release();
    expect(t.frame()).toBe(4);
  });

  it("basılı tutunca bırakınca başlangıç karesine döner", () => {
    const t = setup({ back: 4 });
    t.flip.press(-1);
    expect(t.frame()).toBe(4);
    t.wait(PEEK_HOLD_MS);
    t.flip.release();
    expect(t.frame()).toBe(10);
    expect(t.flip.held()).toBe(false);
  });

  it("gidecek çizim yoksa bir şey olmaz", () => {
    const t = setup({ back: null });
    expect(t.flip.press(-1)).toBe(false);
    expect(t.flip.held()).toBe(false);
    t.flip.release();
    expect(t.frame()).toBe(10);
  });
});
