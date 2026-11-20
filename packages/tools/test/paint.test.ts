import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

function drawSquare(h: Harness, x: number, y: number, size: number) {
  h.editor.setTool("add-point");
  h.key("Escape");
  h.click(x, y);
  h.click(x + size, y);
  h.click(x + size, y + size);
  h.click(x, y + size);
  h.click(x, y); // kapat
}

describe("şekli kapatmak", () => {
  it("geçerli dolgu rengiyle boyar; kapatma ve boyama tek undo adımıdır", () => {
    const h = createHarness();
    h.editor.perform({ type: "style", patch: { fill: "#123456" } });
    drawSquare(h, 0, 0, 100);
    expect(h.shapes()[0]?.style.fill).toBe("#123456");
    h.store.undo();
    expect(h.shapes()[0]?.contours[0]?.closed).toBe(false);
    expect(h.shapes()[0]?.style.fill).toBeNull();
  });
});

describe("Boya kovası", () => {
  it("içe tıklamak dolguyu, çizgiye tıklamak çizgi rengini uygular", () => {
    const h = createHarness();
    drawSquare(h, 0, 0, 100);
    h.editor.setTool("paint-bucket");
    h.editor.perform({
      type: "style",
      patch: { fill: "#aa0000", stroke: "#00bb00", strokeWidth: 7 },
    });

    h.click(50, 50);
    expect(h.shapes()[0]?.style.fill).toBe("#aa0000");
    expect(h.shapes()[0]?.style.stroke).not.toBe("#00bb00");

    h.click(50, 2);
    expect(h.shapes()[0]?.style).toMatchObject({ stroke: "#00bb00", strokeWidth: 7 });
  });

  it("dolgusuz kapalı şekli de boyar", () => {
    const h = createHarness();
    h.editor.perform({ type: "style", patch: { fill: null } });
    drawSquare(h, 0, 0, 100);
    expect(h.shapes()[0]?.style.fill).toBeNull();
    h.editor.perform({ type: "style", patch: { fill: "#0000ff" } });
    h.editor.setTool("paint-bucket");
    h.click(50, 50);
    expect(h.shapes()[0]?.style.fill).toBe("#0000ff");
  });

  it("Alt+tıklama şeklin renklerini geçerli renk yapar", () => {
    const h = createHarness();
    h.editor.perform({ type: "style", patch: { fill: "#abcdef" } });
    drawSquare(h, 0, 0, 100);
    h.editor.perform({ type: "style", patch: { fill: "#000000" } });
    h.editor.setTool("paint-bucket");
    h.click(50, 50, { altKey: true });
    expect(h.editor.getState().style.fill).toBe("#abcdef");
  });
});

describe("sıra ve birleştirme", () => {
  it("dolguya tıklamak şeklin tüm noktalarını seçer", () => {
    const h = createHarness();
    drawSquare(h, 0, 0, 100);
    h.editor.setTool("select");
    h.click(50, 50);
    expect(h.editor.getState().selection.size).toBe(4);
  });

  it("en öne getir sırayı değiştirir", () => {
    const h = createHarness();
    drawSquare(h, 0, 0, 100);
    drawSquare(h, 50, 50, 100);
    const [first] = h.shapes();
    h.editor.setTool("select");
    h.click(10, 10); // alttaki şeklin dolgusu (üstteki buraya ulaşmıyor)
    h.editor.perform({ type: "order", direction: "front" });
    expect(h.shapes()[1]?.id).toBe(first?.id);
  });

  it("iç içe iki şekli birleştirmek delikli şekil yapar", () => {
    const h = createHarness();
    drawSquare(h, 0, 0, 100);
    drawSquare(h, 25, 25, 50);
    h.editor.setTool("select");
    h.key("a", { modKey: true });
    h.editor.perform({ type: "combine" });

    expect(h.shapes()).toHaveLength(1);
    expect(h.shapes()[0]?.contours).toHaveLength(2);
    // Deliğin içine tıklamak hiçbir şeye isabet etmez; seçim temizlenir.
    h.click(50, 50);
    expect(h.editor.getState().selection.size).toBe(0);
    h.click(10, 50);
    expect(h.editor.getState().selection.size).toBe(8);
  });
});

describe("Boya kovası: boşluk kapatma (v1.14)", () => {
  /** Sol üstte (16 birimlik; Add Point başlangıca yakın tıklamayı kapatma sayar) bir açıklık bırakan açık çizgi (dolgu kapalı). */
  function drawGappedBox(h: Harness, end: number) {
    h.editor.perform({ type: "style", patch: { fill: null } });
    h.editor.setTool("add-point");
    h.key("Escape");
    h.click(0, 0);
    h.click(100, 0);
    h.click(100, 100);
    h.click(0, 100);
    h.click(0, end);
    h.key("Escape");
  }

  it("çizgilerle çevrili boş alanı yeni bir şekille doldurur; tek undo adımı", () => {
    const h = createHarness();
    drawGappedBox(h, 16);
    const notices: string[] = [];
    h.editor.subscribeNotice((t) => notices.push(t));
    h.editor.setFillGap("large");
    h.editor.setTool("paint-bucket");
    h.editor.perform({ type: "style", patch: { fill: "#00aa00" } });
    const steps = h.undoSteps();
    h.click(50, 50);
    expect(notices).toEqual([]);
    const shapes = h.shapes();
    expect(shapes).toHaveLength(2);
    // Yeni dolgu çizginin altında.
    expect(shapes[0]?.style).toMatchObject({ fill: "#00aa00", stroke: null });
    expect(h.undoSteps()).toBe(steps + 1);
    h.store.undo();
    expect(h.shapes()).toHaveLength(1);
  });

  it("boşluk kapatma kapalıysa açıklıktan taşar ve bildirir", () => {
    const h = createHarness();
    drawGappedBox(h, 16);
    const notices: string[] = [];
    h.editor.subscribeNotice((t) => notices.push(t));
    h.editor.setFillGap("off");
    h.editor.setTool("paint-bucket");
    h.editor.perform({ type: "style", patch: { fill: "#00aa00" } });
    h.click(50, 50);
    expect(h.shapes()).toHaveLength(1);
    expect(notices[0]).toMatch(/No closed area/);
    h.editor.setFillGap("large");
    h.click(50, 50);
    expect(h.shapes()).toHaveLength(2);
  });
});
