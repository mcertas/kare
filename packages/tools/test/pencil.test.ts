import { describe, expect, it } from "vitest";
import type { EditorPointerEvent } from "../src";
import { createHarness, type Harness } from "./helpers";

const at = (x: number, y: number, pixelSize = 1): EditorPointerEvent => ({
  point: { x, y },
  pixelSize,
  shiftKey: false,
  altKey: false,
  modKey: false,
});

/** Verilen noktalardan geçen bir fare yolu çizer (her adımda bir hareket olayı). */
function stroke(h: Harness, points: [number, number][], pixelSize = 1) {
  const [first, ...rest] = points;
  if (!first) return;
  h.editor.setTool("pencil");
  h.editor.pointerDown(at(first[0], first[1], pixelSize));
  for (const [x, y] of rest) h.editor.pointerMove(at(x, y, pixelSize));
  const last = points.at(-1) ?? first;
  h.editor.pointerUp(at(last[0], last[1], pixelSize));
}

const line = (from: number, to: number, y = 0): [number, number][] =>
  Array.from({ length: to - from + 1 }, (_, i) => [from + i, y]);

describe("Kalem aracı", () => {
  it("düz bir çizgiyi iki uç noktaya sadeleştirir; tek undo adımıdır", () => {
    const h = createHarness();
    stroke(h, line(0, 200));
    expect(h.shapes()).toHaveLength(1);
    expect(h.points().map((p) => [p.x, p.y])).toEqual([
      [0, 0],
      [200, 0],
    ]);
    expect(h.undoSteps()).toBe(1);
  });

  it("eğri yolu yumuşak (otomatik kollu) noktalarla açık şekil yapar", () => {
    const h = createHarness();
    const wave = Array.from({ length: 300 }, (_, i): [number, number] => [
      i,
      Math.sin(i / 20) * 40,
    ]);
    stroke(h, wave);
    const points = h.points();
    expect(points.length).toBeGreaterThan(3);
    expect(points.length).toBeLessThan(40);
    expect(points.every((p) => p.mode === "auto")).toBe(true);
    expect(h.shapes()[0]?.contours[0]?.closed).toBe(false);
    expect(h.shapes()[0]?.style.fill).toBeNull();
  });

  it("başlangıca dönen çizim kapanır ve geçerli dolguyla boyanır", () => {
    const h = createHarness();
    h.editor.perform({ type: "style", patch: { fill: "#00aa00" } });
    const circle = Array.from({ length: 101 }, (_, i): [number, number] => [
      Math.cos((i / 100) * 2 * Math.PI) * 100,
      Math.sin((i / 100) * 2 * Math.PI) * 100,
    ]);
    stroke(h, circle);
    const shape = h.shapes()[0];
    expect(shape?.contours[0]?.closed).toBe(true);
    expect(shape?.style.fill).toBe("#00aa00");
    // Başlangıç ve bitiş birleştirildi: aynı yerde iki nokta yok.
    const pts = h.points();
    expect(pts[0]?.x).not.toBeCloseTo(pts.at(-1)?.x ?? NaN, 0);
  });

  it("çok kısa çizim (tıklama) şekil oluşturmaz", () => {
    const h = createHarness();
    stroke(h, [
      [10, 10],
      [11, 10],
    ]);
    expect(h.shapes()).toHaveLength(0);
    expect(h.undoSteps()).toBe(0);
  });

  it("toleranslar ekrana göredir: uzaklaştırılmışken aynı ekran hareketi aynı sonucu verir", () => {
    const zoomedOut = createHarness();
    // %25 zoom: 1 ekran pikseli = 4 birim. 3 piksellik çizim kısa sayılır.
    stroke(
      zoomedOut,
      [
        [0, 0],
        [12, 0],
      ],
      4,
    );
    expect(zoomedOut.shapes()).toHaveLength(0);
  });

  it("çizim sırasında önizleme gösterir, Esc iptal eder", () => {
    const h = createHarness();
    h.editor.setTool("pencil");
    h.editor.pointerDown(at(0, 0));
    h.editor.pointerMove(at(50, 0));
    h.editor.pointerMove(at(50, 50));
    expect(h.editor.getOverlay().previewPolyline).toHaveLength(3);
    expect(h.key("Escape")).toBe(true);
    h.editor.pointerUp(at(50, 50));
    expect(h.editor.getOverlay().previewPolyline).toBeNull();
    expect(h.shapes()).toHaveLength(0);
  });
});

describe("Kalem: keskin köşeler (kare kare paketi)", () => {
  const segment = (from: [number, number], to: [number, number], steps: number) =>
    Array.from({ length: steps + 1 }, (_, i): [number, number] => [
      from[0] + ((to[0] - from[0]) * i) / steps,
      from[1] + ((to[1] - from[1]) * i) / steps,
    ]);

  it("V çiziminin ucu köşe noktası olur; yumuşatılıp taşmaz", () => {
    const h = createHarness();
    stroke(h, [...segment([0, 0], [100, 170], 200), ...segment([100, 170], [200, 0], 200)]);
    expect(h.points().map((p) => [p.x, p.y, p.mode])).toEqual([
      [0, 0, "auto"],
      [100, 170, "corner"],
      [200, 0, "auto"],
    ]);
  });

  it("yumuşak eğri, daire ve el titremesi köşe üretmez", () => {
    let seed = 7;
    const noise = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return (seed / 4294967296 - 0.5) * 3;
    };
    const wave = Array.from({ length: 401 }, (_, i): [number, number] => [
      i,
      100 * Math.sin((i / 400) * Math.PI * 2),
    ]);
    const circle = Array.from({ length: 301 }, (_, i): [number, number] => [
      100 * Math.cos((i / 300) * 6.2),
      100 * Math.sin((i / 300) * 6.2),
    ]);
    for (const path of [
      wave,
      circle,
      wave.map(([x, y]): [number, number] => [x + noise(), y + noise()]),
    ]) {
      const h = createHarness();
      stroke(h, path);
      expect(h.points().filter((p) => p.mode === "corner")).toHaveLength(0);
    }
  });
});
