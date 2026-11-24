import type {
  BoneLayer,
  Command,
  HitResult,
  HitTestOptions,
  Id,
  KareDocument,
  Layer,
  OverlayBrush,
  OverlayPaintStroke,
  OverlayHandle,
  OverlayLayerBox,
  ResolvedBoneLayer,
  ResolvedLayer,
  ResolvedScene,
  ResolvedVectorLayer,
  ResolvedWarpLayer,
  ShapeStyle,
  VectorLayer,
  WarpLayer,
} from "@kare/core";
import type { Mat2D, Rect, Segment, Vec2 } from "@kare/geometry";

/** Lasso aracının seçim biçimleri (v2.5): serbest el, dikdörtgen, elips, tıklanan çokgen. */
export type LassoShape = "freehand" | "rectangle" | "ellipse" | "polygon";
export const LASSO_SHAPES: readonly LassoShape[] = ["freehand", "rectangle", "ellipse", "polygon"];

/** Arayüzün editöre ilettiği, tarayıcıdan bağımsız işaretçi olayı (dünya koordinatı). */
export interface EditorPointerEvent {
  readonly point: Vec2;
  /** Bir ekran pikselinin dünya birimi karşılığı (1 / zoom); tıklama toleransı için. */
  readonly pixelSize: number;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  /** Windows/Linux'ta Ctrl, macOS'ta Cmd. */
  readonly modKey: boolean;
  /** Kalem/tablet basıncı (0–1); fare ve dokunmatikte yok. */
  readonly pressure?: number;
}

/**
 * Araçların aldığı olay. `point` ve `pixelSize` etkin vektör katmanının kendi koordinatına
 * çevrilmiştir; böylece katman dönüştürülmüş olsa da araçlar doğrudan nokta verisiyle çalışır.
 * Dünya koordinatı gereken araçlar (ör. katman dönüştürme) `world*` alanlarını kullanır.
 */
export interface ToolPointerEvent extends EditorPointerEvent {
  readonly worldPoint: Vec2;
  readonly worldPixelSize: number;
}

export interface ToolKeyEvent {
  /** `KeyboardEvent.key` değeri. */
  readonly key: string;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly modKey: boolean;
}

/** Yeni şekillere ve boya kovasına uygulanan geçerli renkler ve fırça. */
export type CurrentStyle = Pick<ShapeStyle, "fill" | "stroke" | "strokeWidth" | "brush">;

/** Editörün araçlara sunduğu her şey. Araçlar dokümanı yalnızca `execute` ile değiştirir. */
export interface ToolContext {
  doc(): KareDocument;
  /** Geçerli karede çözülmüş sahne. */
  scene(): ResolvedScene;
  /**
   * Düzenlemelerin yazıldığı kare (otomatik anahtar): etkin katmanın kendi zamanında, yani
   * katman zamanı kaydırılmışsa ana kareden farklı (tam sayıya yuvarlanmış).
   */
  frame(): number;
  /** Yeni anahtarların geçiş türü. */
  interpolation(): string;
  /** Stil (renk, kalınlık) değişikliklerinin otomatik anahtar karesi; aksiyon düzenlerken 0. */
  styleFrame(): number;
  /** Etkin katman düzenlenebilir (kendisi ve üst grupları görünür, kilitsiz) bir vektörse. */
  activeLayer(): VectorLayer | null;
  /** Etkin katman (her türden), düzenlenebilirse. */
  activeNode(): Layer | null;
  /** Etkin katman düzenlenebilir bir warp katmanıysa. */
  activeWarpLayer(): WarpLayer | null;
  /** Etkin warp katmanının geçerli karede çözülmüş hali (ızgara görünen konumlarıyla). */
  resolvedWarpLayer(): ResolvedWarpLayer | null;
  /** Etkin katman düzenlenebilir bir kemik katmanıysa. */
  activeBoneLayer(): BoneLayer | null;
  /** Etkin kemik katmanının geçerli karede çözülmüş hali (kemik matrisleri dahil). */
  resolvedBoneLayer(): ResolvedBoneLayer | null;
  /** Etkin katman bir iskeletin altındaysa en yakın üst kemik katmanının çözülmüş hali. */
  resolvedRig(): ResolvedBoneLayer | null;
  selectedBone(): Id | null;
  setSelectedBone(id: Id | null): void;
  /** Etkin katmanı değiştirir (ör. aracın yeni eklediği katman). */
  setActiveLayer(id: Id): void;
  /**
   * Etkin vektör katmanının geçerli karede çözülmüş hali (katman koordinatında; canlandırılmış
   * konumlar ve otomatik kollar uygulanmış). Araçlar konumları buradan okumalıdır.
   */
  resolvedLayer(): ResolvedVectorLayer | null;
  /** Herhangi bir katmanın geçerli karede çözülmüş hali (dönüşüm, saydamlık, matris). */
  resolvedNode(layerId: Id): ResolvedLayer | null;
  /** Geçerli karede katman koordinatından dünya koordinatına. */
  worldMatrix(layerId: Id): Mat2D;
  /** Geçerli karede üst katmanların dünya matrisi (kök katman için kamera matrisi). */
  parentMatrix(layerId: Id): Mat2D;
  /**
   * Kök katmanların üst matrisi: sahne kamerasının dönüşümü (v1.10; kamera hareketsizken birim
   * matris). Yeni kök katmanın koordinatına çevirmek için tersi kullanılır.
   */
  rootMatrix(): Mat2D;
  /**
   * Kameranın anahtar yazılacağı kare (ana zaman çizelgesi; katman zamanından bağımsız).
   * Aksiyon düzenlenirken `null`: kamera ana animasyona aittir.
   */
  cameraFrame(): number | null;
  selection(): ReadonlySet<Id>;
  setSelection(ids: Iterable<Id>): void;
  currentStyle(): CurrentStyle;
  setCurrentStyle(patch: Partial<CurrentStyle>): void;
  execute(command: Command, transaction?: string): void;
  /** Etkin katmanda, ekranda sabit piksel toleransıyla arar. */
  hitTest(e: ToolPointerEvent, options?: HitTestOptions): HitResult | null;
  /** Ekranda sabit piksel toleransının katman birimi karşılığı. */
  tolerance(e: ToolPointerEvent): number;
  /**
   * Noktayı ızgaraya yapıştırır (View → Snap to Grid açıksa; Alt basılıyken yapıştırmaz).
   * Nokta etkin vektör katmanının koordinatında (yoksa dünya koordinatında).
   */
  snap(p: Vec2, e?: { readonly altKey: boolean }): Vec2;
  /** Polygon aracının köşe sayısı (editör durumu). */
  polygonSides(): number;
  /** Lasso aracının seçim biçimi (v2.5, editör durumu). */
  lassoShape(): LassoShape;
  /** Paint Bucket'ın kapattığı en geniş boşluk, ekran pikseli. */
  fillGap(): number;
  /** Kullanıcıya kısa bir ileti gösterir (arayüz bildirim olarak). */
  notify(text: string): void;
  /**
   * Raster fırça izini (v2.0) katmanın o karede görünen çizimine uygular. Pikselleri arayüzün
   * verdiği `RasterPainter` hesaplar (eşzamansız); sonuç tek bir komut olur.
   */
  paintRaster(layerId: Id, stroke: RasterStroke): void;
  /** Dünya koordinatında bir kaydırmayı ızgara adımlarına yuvarlar (katman taşıma). */
  snapDelta(delta: Vec2, e?: { readonly altKey: boolean }): Vec2;
  /** Şu anki görünümde bir ekran pikselinin dünya birimi karşılığı (1 / zoom). */
  viewPixelSize(): number;
  /** Yeni bir undo adımı kimliği; aynı kimlikle gönderilen komutlar tek adımda birleşir. */
  beginTransaction(): string;
  /** Aracın kendi çizimi (önizleme çizgisi vb.) değişti; yeniden çiz. */
  invalidate(): void;
}

/** Aracın editör katmanına eklediği çizimler. `layerBox` dışındakiler katman koordinatındadır. */
export interface ToolOverlay {
  readonly previewLine?: Segment;
  readonly previewPolyline?: readonly Vec2[];
  readonly selectionRect?: Rect;
  readonly handles?: readonly OverlayHandle[];
  /** Dünya koordinatında. */
  readonly layerBox?: OverlayLayerBox;
  /** Üzerine gelinen kemik (vurgulanır). */
  readonly hoverBoneId?: Id | null;
  /** Seçili kemiğin ucunda tutamak gösterilsin (v2.6, Manipulate Bones). */
  readonly boneTipHandle?: boolean;
  /** Eklenmekte olan kemik, dünya koordinatında. */
  readonly previewBone?: { readonly origin: Vec2; readonly tip: Vec2 };
  /** Kemiklerin etki alanları: hepsi ya da yalnızca seçili kemiğinki. */
  readonly boneRegions?: "all" | "selected";
  /** Etkin vektör katmanının noktaları seçili kemiğin ağırlığına göre renklenir. */
  readonly showWeights?: boolean;
  /** Fırça dairesi, dünya koordinatında. */
  readonly brush?: OverlayBrush;
  /** Raster fırça izi, dünya koordinatında (v2.0). */
  readonly paintStroke?: OverlayPaintStroke;
  /** Üzerine gelinen warp ızgarası noktası (vurgulanır). */
  readonly hoverMeshPointId?: Id | null;
}

export interface Tool {
  readonly id: string;
  readonly label: string;
  /** Tek harflik kısayol (küçük harf). */
  readonly shortcut: string;
  /** CSS imleç değeri. */
  readonly cursor: string;
  /** Panelde gösterilen kısa kullanım ipucu. */
  readonly hint: string;
  /** `false` ise etkin katmanın nokta tutamaçları gösterilmez (varsayılan: gösterilir). */
  readonly showsPoints?: boolean;
  pointerDown?(e: ToolPointerEvent, ctx: ToolContext): void;
  /** Hem sürüklerken hem de üzerinde gezinirken çağrılır. */
  pointerMove?(e: ToolPointerEvent, ctx: ToolContext): void;
  pointerUp?(e: ToolPointerEvent, ctx: ToolContext): void;
  pointerLeave?(ctx: ToolContext): void;
  /** Tuşu işlediyse `true` döndürür; aksi halde editörün genel kısayollarına geçer. */
  keyDown?(e: ToolKeyEvent, ctx: ToolContext): boolean;
  overlay?(ctx: ToolContext): ToolOverlay;
  deactivate?(ctx: ToolContext): void;
}

/** Raster fırça izinin bir örneği, katman pikseli cinsinden. */
export interface RasterStrokePoint {
  readonly x: number;
  readonly y: number;
  /** Kalem basıncı (0–1); fare için yok (tam boy). */
  readonly pressure?: number;
}

/** Raster fırça izi (v2.0). */
export interface RasterStroke {
  readonly points: readonly RasterStrokePoint[];
  /** Fırçanın çapı, katman pikseli. */
  readonly size: number;
  readonly color: string;
  readonly erase: boolean;
}

/**
 * Raster çizimin yeni resmini hesaplar: `src` (`""` = boş) üzerine izi basar ve PNG data URL
 * döndürür. Tuval gerektirdiği için arayüz verir; editör DOM'suz kalır.
 */
export type RasterPainter = (
  src: string,
  width: number,
  height: number,
  stroke: RasterStroke,
) => Promise<string>;
