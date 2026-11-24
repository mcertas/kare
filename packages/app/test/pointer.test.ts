import { createViewport } from "@kare/render";
import { describe, expect, it } from "vitest";
import { eraserTool, penTilt, pointerRole, toEditorEvent, type PointerLike } from "../src/pointer";

// Tarayıcı olayından editör olayına (v2.9: kalem).

const base: PointerLike = {
  clientX: 110,
  clientY: 220,
  pointerType: "pen",
  pressure: 0.4,
  shiftKey: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
};

describe("kalem olayları", () => {
  it("yatıklık: doğal tutuş 0, dikeyden 80° ve fazlası 1; fare ve dokunmatikte yok", () => {
    expect(penTilt({ ...base, altitudeAngle: Math.PI / 2 })).toBe(0);
    // Dikeyden 40°: doğal tutuş, kalınlaşmaz.
    expect(penTilt({ ...base, altitudeAngle: (50 * Math.PI) / 180 })).toBeCloseTo(0, 6);
    expect(penTilt({ ...base, altitudeAngle: (30 * Math.PI) / 180 })).toBeCloseTo(0.5, 6);
    expect(penTilt({ ...base, altitudeAngle: 0 })).toBe(1);
    // altitudeAngle yoksa tiltX/tiltY'den: 60° tek eksende → (60 − 40) / 40.
    expect(penTilt({ ...base, tiltX: 60, tiltY: 0 })).toBeCloseTo(0.5, 6);
    expect(penTilt({ ...base, tiltX: 0, tiltY: 0 })).toBe(0);
    expect(penTilt({ ...base })).toBeUndefined();
    expect(penTilt({ ...base, pointerType: "mouse", tiltX: 80, tiltY: 0 })).toBeUndefined();
  });

  it("dünya koordinatı, tür, basınç ve tahminler", () => {
    const viewport = { ...createViewport(800, 600, 1), zoom: 2, panX: 10, panY: 20 };
    const rect = { left: 100, top: 200 };
    const e = toEditorEvent({ ...base, tiltX: 70, tiltY: 0 }, rect, viewport, [
      { ...base, clientX: 130, clientY: 240 },
    ]);
    // Ekranda (10, 20) → dünya ((10 − 10) / 2, (20 − 20) / 2).
    expect(e.point).toEqual({ x: 0, y: 0 });
    expect(e.pixelSize).toBe(0.5);
    expect(e.pointerType).toBe("pen");
    expect(e.pressure).toBe(0.4);
    expect(e.tilt).toBeCloseTo(0.75, 6);
    expect(e.predicted).toEqual([{ x: 10, y: 10 }]);

    const mouse = toEditorEvent({ ...base, pointerType: "mouse", ctrlKey: true }, rect, viewport);
    expect(mouse.pressure).toBeUndefined();
    expect(mouse.tilt).toBeUndefined();
    expect(mouse.predicted).toBeUndefined();
    expect(mouse.modKey).toBe(true);
    expect(mouse.pointerType).toBe("mouse");
  });

  it("basışın rolü: uç, silgi, yan düğme, orta tuş ve avuç içi reddi", () => {
    const press = (pointerType: string, button: number, buttons = 1) => ({
      pointerType,
      button,
      buttons,
    });
    expect(pointerRole(press("mouse", 0), false)).toBe("tool");
    expect(pointerRole(press("mouse", 1, 4), false)).toBe("pan");
    expect(pointerRole(press("mouse", 2, 2), false)).toBe("ignore");
    expect(pointerRole(press("pen", 0), false)).toBe("tool");
    expect(pointerRole(press("pen", 5, 32), false)).toBe("eraser");
    // Bazı sürücüler silgiyi tuş 0 ile ama basılı tuşlarda 32 olarak bildirir.
    expect(pointerRole(press("pen", 0, 32), false)).toBe("eraser");
    expect(pointerRole(press("pen", 2, 2), false)).toBe("pan");
    // Dokunuş: kalem görülmeden çizer, görüldükten sonra hareket olur (çizmez).
    expect(pointerRole(press("touch", 0), false)).toBe("tool");
    expect(pointerRole(press("touch", 0), true)).toBe("gesture");
    expect(pointerRole(press("mouse", 0), true)).toBe("tool");
  });

  it("silgi ucu raster katmanda Raster Eraser, diğerlerinde Erase olur", () => {
    expect(eraserTool("raster")).toBe("raster-eraser");
    expect(eraserTool("vector")).toBe("erase");
    expect(eraserTool(undefined)).toBe("erase");
  });
});
