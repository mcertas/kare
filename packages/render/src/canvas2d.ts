import type { Renderer } from "./renderer";

export interface Canvas2DTheme {
  readonly workspace: string;
  readonly paper: string;
  readonly paperBorder: string;
  readonly paperShadow: string;
}

export const DEFAULT_CANVAS_THEME: Canvas2DTheme = {
  workspace: "#1b1c1f",
  paper: "#ffffff",
  paperBorder: "rgba(0, 0, 0, 0.4)",
  paperShadow: "rgba(0, 0, 0, 0.5)",
};

/**
 * Canvas2D renderer. Bağlamı (context) dışarıdan alır ve global DOM'a dokunmaz;
 * böylece ileride OffscreenCanvas ile bir Worker içinde de çalışabilir.
 */
export function createCanvas2DRenderer(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  theme: Canvas2DTheme = DEFAULT_CANVAS_THEME,
): Renderer {
  return {
    render(scene, viewport) {
      const { pixelRatio: dpr, zoom, panX, panY } = viewport;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = theme.workspace;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

      ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);

      ctx.save();
      ctx.shadowColor = theme.paperShadow;
      ctx.shadowBlur = 24 * dpr;
      ctx.shadowOffsetY = 4 * dpr;
      ctx.fillStyle = theme.paper;
      ctx.fillRect(0, 0, scene.width, scene.height);
      ctx.restore();

      ctx.strokeStyle = theme.paperBorder;
      ctx.lineWidth = 1 / zoom;
      ctx.strokeRect(0, 0, scene.width, scene.height);
    },

    hitTest() {
      // Seçilebilir nesneler v0.2'de (noktalar ve şekiller) eklenecek.
      return null;
    },
  };
}
