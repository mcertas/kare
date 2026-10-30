import type { Id, ResolvedScene } from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import type { Viewport } from "./viewport";

export interface HitResult {
  readonly kind: "layer" | "shape" | "point";
  readonly id: Id;
}

/**
 * Çizim arka ucu. Canvas2D ile başlıyoruz; WebGL/WebGPU'ya geçmek yalnızca
 * bu arayüzün yeni bir uygulamasını yazmaktır, çekirdek değişmez.
 */
export interface Renderer {
  render(scene: ResolvedScene, viewport: Viewport): void;
  /** `point` dünya koordinatındadır. */
  hitTest(scene: ResolvedScene, point: Vec2): HitResult | null;
}
