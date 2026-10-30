import type { HitResult, Overlay, ResolvedScene } from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import type { Viewport } from "./viewport";

/**
 * Çizim arka ucu. Canvas2D ile başlıyoruz; WebGL/WebGPU'ya geçmek yalnızca
 * bu arayüzün yeni bir uygulamasını yazmaktır, çekirdek değişmez.
 */
export interface Renderer {
  /** `overlay` editör yardımcılarıdır; oynatıcı ve dışa aktarma onu vermez. */
  render(scene: ResolvedScene, viewport: Viewport, overlay?: Overlay): void;
  /**
   * Sahnenin ihtiyaç duyduğu varlıkları (resimler) yükler. Dışa aktarmada her kare tam
   * çizilsin diye çizmeden önce beklenir; editörde gerekmez (yüklenince yeniden çizilir).
   */
  prepare(scene: ResolvedScene): Promise<void>;
  /** `point` ve `tolerance` dünya birimindedir. */
  hitTest(scene: ResolvedScene, point: Vec2, tolerance: number): HitResult | null;
}
