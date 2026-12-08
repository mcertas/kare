// Perspektif kılavuzunun çizimi (v2.26, ADR 0077): ışınlar sayfaya kırpılır, ufuk ve çizim
// sırasında yapışılan doğru bütün tuvali geçer. Kaçış noktası ekranın dışındaysa kenarda
// ona bakan küçük bir ok görünür. Ekran pikseliyle çizilir; dışa aktarmaya girmez.

import type { OverlayPerspective } from "@kare/core";
import type { Segment, Vec2 } from "@kare/geometry";
import type { Context2D, Canvas2DTheme } from "./canvas2d-theme";
import { worldToScreen, type Viewport } from "./viewport";

/** Ekran dışındaki kaçış noktasının okunun kenardan uzaklığı, CSS pikseli. */
const EDGE_INSET = 14;
const HANDLE_RADIUS = 5;

/**
 * Ekran dışındaki noktaya bakan kenar konumu: nokta kenardan `EDGE_INSET` içerideki
 * dikdörtgene sıkıştırılır (ufuktaki nokta ufkun hizasında kalır); ok oradan noktaya bakar.
 * Nokta ekrandaysa `null`.
 */
export function edgeIndicator(
  p: Vec2,
  width: number,
  height: number,
): { readonly at: Vec2; readonly angle: number } | null {
  if (p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height) return null;
  const clamp = (v: number, size: number) =>
    Math.min(Math.max(v, Math.min(EDGE_INSET, size / 2)), Math.max(size - EDGE_INSET, size / 2));
  const at = { x: clamp(p.x, width), y: clamp(p.y, height) };
  return { at, angle: Math.atan2(p.y - at.y, p.x - at.x) };
}

export function drawPerspective(
  ctx: Context2D,
  guide: OverlayPerspective,
  scene: { readonly width: number; readonly height: number },
  viewport: Viewport,
  theme: Canvas2DTheme,
) {
  const toScreen = (p: Vec2) => worldToScreen(viewport, p);
  const segments = (list: readonly Segment[]) => {
    ctx.beginPath();
    for (const s of list) {
      const a = toScreen(s.a);
      const b = toScreen(s.b);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
  };
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = theme.accent;

  // Işınlar yalnızca sayfanın üstünde.
  ctx.save();
  const corners = [
    { x: 0, y: 0 },
    { x: scene.width, y: 0 },
    { x: scene.width, y: scene.height },
    { x: 0, y: scene.height },
  ].map(toScreen);
  ctx.beginPath();
  corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
  ctx.closePath();
  ctx.clip();
  segments(guide.rays);
  ctx.globalAlpha = 0.22;
  ctx.stroke();
  ctx.restore();

  // Ufuk.
  segments([guide.horizon]);
  ctx.globalAlpha = guide.hot === -1 ? 1 : 0.7;
  ctx.lineWidth = guide.hot === -1 ? 2.5 : 1.5;
  ctx.stroke();

  // Yapışılan doğru.
  if (guide.lock) {
    segments([guide.lock]);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Kaçış noktaları.
  ctx.globalAlpha = 1;
  guide.vanishing.forEach((vp, i) => {
    const s = toScreen(vp);
    const hot = guide.hot === i;
    const edge = edgeIndicator(s, viewport.width, viewport.height);
    if (edge) {
      ctx.save();
      ctx.translate(edge.at.x, edge.at.y);
      ctx.rotate(edge.angle);
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -6);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fillStyle = theme.accent;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.restore();
      return;
    }
    if (guide.editable) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, hot ? HANDLE_RADIUS + 1.5 : HANDLE_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = hot ? theme.accent : theme.handleFill;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = theme.handleStroke;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(s.x - 5, s.y - 5);
      ctx.lineTo(s.x + 5, s.y + 5);
      ctx.moveTo(s.x + 5, s.y - 5);
      ctx.lineTo(s.x - 5, s.y + 5);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = theme.accent;
      ctx.stroke();
    }
  });
  ctx.restore();
}
