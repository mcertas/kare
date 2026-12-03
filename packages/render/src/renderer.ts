import type { HitResult, Id, Overlay, ResolvedScene } from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import type { Viewport } from "./viewport";

/** Onion skin: başka bir karenin sahnesi, tek renkte ve soluk çizilir. */
export interface SceneGhost {
  readonly scene: ResolvedScene;
  readonly color: string;
  /** 0–1. */
  readonly opacity: number;
  /**
   * Yalnızca ana hatlar (v2.23): dolgusuz, ekranda ince sabit kalınlıkta çizgiler; dolu
   * çizimlerin altındaki çizgiler de görünür. Resimler yine soluk renkli çizilir.
   */
  readonly outline?: boolean;
  /**
   * Hayalet bu katmanın (en üst düzeydeki atasının) hemen altına çizilir (v2.23): arka plan
   * gibi alttaki katmanlar hayaletin altında, etkin çizim üstünde kalır. Verilmezse sahnenin en
   * altına (opak bir arka plan hayaleti örterdi).
   */
  readonly under?: Id;
}

/**
 * Sahneyi `layerId` katmanının en üst düzeydeki atasından ikiye böler: altında kalan kök
 * katmanlar (alt katmanlarıyla) ve geri kalanı. Sahne katmanları çizim sırasında ve her kap
 * alt katmanlarından hemen önce geldiği için kesim bir kök katmanın başlangıcındadır. Katman
 * yoksa her şey üstte kalır.
 */
export function splitSceneAt(
  scene: ResolvedScene,
  layerId: Id,
): [below: ResolvedScene, above: ResolvedScene] {
  const byId = new Map(scene.layers.map((l) => [l.id, l]));
  let root = byId.get(layerId);
  while (root?.parentId) root = byId.get(root.parentId);
  const index = root ? scene.layers.indexOf(root) : 0;
  return [
    { ...scene, layers: scene.layers.slice(0, Math.max(0, index)) },
    { ...scene, layers: scene.layers.slice(Math.max(0, index)) },
  ];
}

/**
 * Çizim arka ucu. Canvas2D ile başlıyoruz; WebGL/WebGPU'ya geçmek yalnızca
 * bu arayüzün yeni bir uygulamasını yazmaktır, çekirdek değişmez.
 */
export interface Renderer {
  /**
   * `overlay` editör yardımcılarıdır; oynatıcı ve dışa aktarma onu vermez. `ghosts` (onion
   * skin) asıl sahnenin altına çizilir.
   */
  render(
    scene: ResolvedScene,
    viewport: Viewport,
    overlay?: Overlay,
    ghosts?: readonly SceneGhost[],
  ): void;
  /**
   * Sahnenin ihtiyaç duyduğu varlıkları (resimler) yükler. Dışa aktarmada her kare tam
   * çizilsin diye çizmeden önce beklenir; editörde gerekmez (yüklenince yeniden çizilir).
   */
  prepare(scene: ResolvedScene): Promise<void>;
  /** `point` ve `tolerance` dünya birimindedir. */
  hitTest(scene: ResolvedScene, point: Vec2, tolerance: number): HitResult | null;
}
