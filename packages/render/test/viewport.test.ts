import { vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  createViewport,
  fitRect,
  MAX_ZOOM,
  MIN_ZOOM,
  panBy,
  normalizeAngle,
  resizeViewport,
  rotateAt,
  screenToWorld,
  setRotation,
  snapRotation,
  viewMatrix,
  worldToScreen,
  zoomAt,
} from "../src";

describe("viewport", () => {
  const base = { ...createViewport(800, 600), panX: 30, panY: -20, zoom: 1.5 };

  it("dünya ↔ ekran dönüşümü birbirinin tersidir", () => {
    const p = vec2(123, -45);
    const back = screenToWorld(base, worldToScreen(base, p));
    expect(back.x).toBeCloseTo(p.x);
    expect(back.y).toBeCloseTo(p.y);
  });

  it("zoomAt imlecin altındaki noktayı sabit tutar", () => {
    const cursor = vec2(250, 410);
    const before = screenToWorld(base, cursor);
    const zoomed = zoomAt(base, cursor, 2.5);
    const after = screenToWorld(zoomed, cursor);
    expect(zoomed.zoom).toBeCloseTo(3.75);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("zoom sınırlar içinde kalır", () => {
    expect(zoomAt(base, vec2(0, 0), 1e6).zoom).toBe(MAX_ZOOM);
    expect(zoomAt(base, vec2(0, 0), 1e-6).zoom).toBe(MIN_ZOOM);
  });

  it("panBy kaydırır", () => {
    const moved = panBy(base, 10, 5);
    expect([moved.panX, moved.panY]).toEqual([40, -15]);
  });

  it("fitRect dikdörtgeni ortalar ve sığdırır", () => {
    const v = fitRect(createViewport(1000, 600), { x: 0, y: 0, width: 1920, height: 1080 }, 0);
    expect(v.zoom).toBeCloseTo(1000 / 1920);
    const center = worldToScreen(v, vec2(960, 540));
    expect(center.x).toBeCloseTo(500);
    expect(center.y).toBeCloseTo(300);
  });

  it("resizeViewport ekran merkezindeki dünya noktasını korur", () => {
    const centerBefore = screenToWorld(base, vec2(400, 300));
    const resized = resizeViewport(base, 1000, 700, 2);
    const centerAfter = screenToWorld(resized, vec2(500, 350));
    expect(resized.pixelRatio).toBe(2);
    expect(centerAfter.x).toBeCloseTo(centerBefore.x);
    expect(centerAfter.y).toBeCloseTo(centerBefore.y);
  });
});

describe("görünüm döndürme (v2.11)", () => {
  const base = { ...createViewport(800, 600), panX: 30, panY: -20, zoom: 1.5, rotation: 0.4 };

  it("döndürülmüş görünümde dünya ↔ ekran dönüşümü birbirinin tersidir", () => {
    const p = vec2(123, -45);
    const back = screenToWorld(base, worldToScreen(base, p));
    expect(back.x).toBeCloseTo(p.x);
    expect(back.y).toBeCloseTo(p.y);
  });

  it("viewMatrix worldToScreen ile aynı noktayı verir", () => {
    const m = viewMatrix(base);
    const p = vec2(10, 70);
    const s = worldToScreen(base, p);
    expect(m[0] * p.x + m[2] * p.y + m[4]).toBeCloseTo(s.x);
    expect(m[1] * p.x + m[3] * p.y + m[5]).toBeCloseTo(s.y);
  });

  it("90° döndürmede dünyanın +x yönü ekranda aşağıyı gösterir", () => {
    const v = { ...createViewport(100, 100), rotation: Math.PI / 2 };
    const s = worldToScreen(v, vec2(10, 0));
    expect(s.x).toBeCloseTo(0);
    expect(s.y).toBeCloseTo(10);
  });

  it("rotateAt verilen ekran noktasını yerinde tutar", () => {
    const pivot = vec2(320, 180);
    const before = screenToWorld(base, pivot);
    const rotated = rotateAt(base, pivot, 1.1);
    expect(rotated.rotation).toBeCloseTo(1.5);
    const after = screenToWorld(rotated, pivot);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("setRotation noktası verilmezse tuvalin ortası çevresinde döner", () => {
    const center = vec2(400, 300);
    const before = screenToWorld(base, center);
    const after = screenToWorld(setRotation(base, -2), center);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("zoomAt döndürülmüş görünümde de imlecin altını sabit tutar", () => {
    const cursor = vec2(250, 410);
    const before = screenToWorld(base, cursor);
    const after = screenToWorld(zoomAt(base, cursor, 2), cursor);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("fitRect döndürülmüş dikdörtgeni sığdırır ve ortalar", () => {
    const v = { ...createViewport(800, 600), rotation: Math.PI / 2 };
    const fitted = fitRect(v, { x: 0, y: 0, width: 400, height: 200 }, 0);
    // Dik duran sayfa 200 geniş, 400 yüksek: yükseklik sınırlar.
    expect(fitted.zoom).toBeCloseTo(1.5);
    const c = worldToScreen(fitted, vec2(200, 100));
    expect(c.x).toBeCloseTo(400);
    expect(c.y).toBeCloseTo(300);
    expect(fitted.rotation).toBeCloseTo(Math.PI / 2);
  });

  it("açı (-π, π] aralığına getirilir ve 90°'nin katlarına yapışır", () => {
    expect(normalizeAngle(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(normalizeAngle(-Math.PI / 2 - 2 * Math.PI)).toBeCloseTo(-Math.PI / 2);
    const deg = Math.PI / 180;
    expect(snapRotation(3 * deg)).toBe(0);
    expect(snapRotation(87 * deg)).toBeCloseTo(Math.PI / 2);
    expect(snapRotation(30 * deg)).toBeCloseTo(30 * deg);
    expect(snapRotation(-178 * deg)).toBeCloseTo(Math.PI);
  });
});
