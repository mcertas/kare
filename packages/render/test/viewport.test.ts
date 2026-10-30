import { vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  createViewport,
  fitRect,
  MAX_ZOOM,
  MIN_ZOOM,
  panBy,
  resizeViewport,
  screenToWorld,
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
