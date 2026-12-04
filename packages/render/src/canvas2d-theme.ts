// Canvas2D çizicisinin teması ve bağlam tipi (canvas2d.ts'ten ayrıldı): sahne çizimi ve editör
// kaplamaları birlikte kullanır.

export type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Canvas2DTheme {
  readonly workspace: string;
  readonly paper: string;
  readonly paperBorder: string;
  readonly paperShadow: string;
  readonly accent: string;
  readonly accentFill: string;
  readonly handleFill: string;
  readonly handleStroke: string;
}

export const DEFAULT_CANVAS_THEME: Canvas2DTheme = {
  workspace: "#1b1c1f",
  paper: "#ffffff",
  paperBorder: "rgba(0, 0, 0, 0.4)",
  paperShadow: "rgba(0, 0, 0, 0.5)",
  accent: "#3d74ff",
  accentFill: "rgba(61, 116, 255, 0.12)",
  handleFill: "#ffffff",
  handleStroke: "#16171b",
};
