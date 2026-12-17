import type { PolylinePoint } from "./brush";
import type { Cubic, Mat2D, Segment, Vec2 } from "@kare/geometry";
import type { BrushSettings } from "./document";

export type OverlayPointState = "normal" | "selected" | "hover";

export interface OverlayPoint extends Vec2 {
  readonly state: OverlayPointState;
}

/** Bezier kolu: noktadan kol ucuna çizgi ve ucunda tutamaç. */
export interface OverlayHandle {
  readonly anchor: Vec2;
  /** Kol ucunun dünya konumu. */
  readonly tip: Vec2;
  readonly hover: boolean;
}

/** Dönüştürme kutusu: köşeler (ölçek), varsa kenar ve döndürme tutamaçları, pivot. */
export interface OverlayLayerBox {
  /** Sol üstten saat yönünde dört köşe. */
  readonly corners: readonly Vec2[];
  /** Scale aracının kutusunda yok. */
  readonly rotateHandle?: Vec2;
  /** Kenar ortaları: yalnızca eni ya da boyu ölçekleyen tutamaçlar (Scale aracı). */
  readonly sides?: readonly Vec2[];
  readonly pivot: Vec2;
}

/** `inactive`: etkin katman iskelete bağlı bir alt katmanken başvuru için soluk gösterilir. */
export type OverlayBoneState = "normal" | "selected" | "hover" | "preview" | "inactive";

/** Kemik: başlangıçtan uca, editörde baklava biçiminde çizilir. Dünya koordinatında. */
export interface OverlayBone {
  readonly origin: Vec2;
  readonly tip: Vec2;
  readonly color: string;
  readonly state: OverlayBoneState;
  /** Pin kemik: iğne başı olarak çizilir (v1.7). */
  readonly pin?: boolean;
}

/** Kemiğin esnek bağlamadaki etki alanı: kemik parçasının çevresinde yarıçaplı kapsül. */
export interface OverlayBoneRegion {
  readonly origin: Vec2;
  readonly tip: Vec2;
  /** Dünya birimi. */
  readonly radius: number;
  readonly color: string;
  readonly selected: boolean;
}

/** Ağırlık görünümünde nokta: seçili kemiğin bu noktadaki ağırlığı (0–1). */
export interface OverlayWeightPoint extends Vec2 {
  readonly weight: number;
}

/** Fırça dairesi (ağırlık boyama). */
/** Raster fırçasının (v2.0) çizilmekte olan izi, dünya koordinatında. */
export interface OverlayPaintStroke {
  readonly points: readonly Vec2[];
  /** Dünya birimi. */
  readonly width: number;
  readonly color: string;
  /** Noktaların kalınlık çarpanları (kalem basıncı); yoksa hep `width`. */
  readonly scales?: readonly number[];
  /** Noktaların koyuluğu, 0–1 (kalem basıncı); yoksa 1. */
  readonly opacities?: readonly number[];
  /** Silgi izi (renk yerine yarı saydam beyazla gösterilir). */
  readonly erase: boolean;
  /**
   * Fırçalı iz (v2.26): bırakınca basılacak damgalar önizlemede de fırçanın görüntüsüyle
   * gösterilir. `scales` noktaların boy çarpanları (basınç), `seed` damgaların tohumu; `src`
   * içe aktarılmış fırçanın görüntüsü (yerleşiklerde yok).
   */
  readonly brush?: {
    readonly id: string;
    readonly settings: BrushSettings;
    readonly src?: string;
    readonly seed: string;
    readonly scales: readonly number[];
    /** Fırça dokusu dokümanın dokusuysa onun görüntüsü (v2.26). */
    readonly grainSrc?: string;
    /** İkili fırçanın ikinci ucu dokümana yüklenmiş fırçaysa onun görüntüsü (v2.26). */
    readonly dualSrc?: string;
  };
  /**
   * Islak boya ve Smudge önizlemesi (v2.26): karışım alttaki piksellere bağlı olduğu için iz,
   * raster çiziminin bir kopyasında boyacıyla aynı hesapla basılır ve katmanın yerine çizilir.
   * `points` ve `size` katman pikselinde; `matrix` katmandan dünyaya.
   */
  readonly wet?: {
    readonly src: string;
    readonly width: number;
    readonly height: number;
    readonly matrix: Mat2D;
    readonly points: readonly PolylinePoint[];
    readonly size: number;
    /** Smudge'ın gücü; yoksa ıslak boya. */
    readonly smudge?: number;
  };
}

export interface OverlayBrush {
  readonly center: Vec2;
  /** Dünya birimi. */
  readonly radius: number;
}

/**
 * Hareket yolu (v1.11): etkin katmanın pivotunun ya da seçili kemiğin ucunun karelerdeki
 * konumları. `keys` ve `current`, `points` dizisindeki sıralardır.
 */
export interface OverlayMotionPath {
  readonly points: readonly Vec2[];
  /** Anahtarı olan karelerin sıraları. */
  readonly keys: readonly number[];
  /** Geçerli karenin sırası (örnekler arasında değilse `null`). */
  readonly current: number | null;
}

/**
 * Perspektif kılavuzu (v2.26): ufuk, kaçış noktalarından ışınlar (sayfaya kırpılarak çizilir),
 * kaçış noktaları. `editable` iken (Perspective aracı) noktalar tutamaç olarak çizilir.
 */
export interface OverlayPerspective {
  readonly horizon: Segment;
  readonly rays: readonly Segment[];
  readonly vanishing: readonly Vec2[];
  readonly editable: boolean;
  /** Üzerine gelinen ya da sürüklenen kaçış noktasının sırası; ufuk için -1. */
  readonly hot: number | null;
  /** Çizim sırasında yapışılan doğru (uçları sayfanın ötesine uzanır). */
  readonly lock: Segment | null;
}

/**
 * Editörün sahnenin üstüne çizdiği yardımcılar (nokta tutamaçları, vurgular, seçim kutusu).
 * Dokümana ait değildir, dışa aktarmada çizilmez. Koordinatlar dünya koordinatıdır;
 * renderer bunları zoom'dan bağımsız sabit piksel boyutunda çizer.
 */
export interface Overlay {
  readonly points: readonly OverlayPoint[];
  readonly handles: readonly OverlayHandle[];
  readonly highlightedCurves: readonly Cubic[];
  readonly previewLine: Segment | null;
  /** Serbest çizim sırasında fareyle çizilen yol. */
  readonly previewPolyline: readonly Vec2[] | null;
  /** Kutu seçim; katman döndürülmüşse dikdörtgen yerine dörtgen olabilir. */
  readonly selectionPolygon: readonly Vec2[] | null;
  readonly layerBox: OverlayLayerBox | null;
  readonly bones: readonly OverlayBone[];
  readonly boneRegions: readonly OverlayBoneRegion[];
  /** IK bağlantıları: kısıtlı kemiğin ucundan hedef kemiğe kesik çizgi. */
  readonly boneLinks: readonly Segment[];
  readonly weightPoints: readonly OverlayWeightPoint[];
  readonly brush: OverlayBrush | null;
  /** Etkin warp katmanının ızgara çizgileri (noktaları `points` içindedir). */
  readonly meshLines: readonly Segment[];
  /** Hizalama ızgarasının aralığı (dünya birimi); gösterilmiyorsa `null`. */
  readonly grid: number | null;
  /** Hareket yolu (View → Motion Path açıksa). */
  readonly motionPath?: OverlayMotionPath | null;
  /** Raster fırçasının izi (v2.0). */
  readonly paintStroke?: OverlayPaintStroke | null;
  /** Bırakılmış ama resme henüz işlenmemiş izler; işlenene dek ekranda kalır. */
  readonly pendingStrokes?: readonly OverlayPaintStroke[];
  /** Perspektif kılavuzu (v2.26). */
  readonly perspective?: OverlayPerspective | null;
}

export const EMPTY_OVERLAY: Overlay = {
  points: [],
  handles: [],
  highlightedCurves: [],
  previewLine: null,
  previewPolyline: null,
  selectionPolygon: null,
  layerBox: null,
  bones: [],
  boneRegions: [],
  boneLinks: [],
  weightPoints: [],
  brush: null,
  meshLines: [],
  grid: null,
};
