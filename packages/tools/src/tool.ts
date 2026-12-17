import type {
  BoneLayer,
  BrushSettings,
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
  PerspectiveGuide,
  ResolvedBoneLayer,
  ResolvedLayer,
  ResolvedScene,
  ResolvedVectorLayer,
  ResolvedWarpLayer,
  ShapeStyle,
  StrokeBrush,
  VectorLayer,
  WarpLayer,
} from "@kare/core";
import type { Mat2D, Rect, Segment, Vec2 } from "@kare/geometry";

/** Lasso aracının seçim biçimleri (v2.5): serbest el, dikdörtgen, elips, tıklanan çokgen. */
export type LassoShape = "freehand" | "rectangle" | "ellipse" | "polygon";
export const LASSO_SHAPES: readonly LassoShape[] = ["freehand", "rectangle", "ellipse", "polygon"];

/** Liquify aracının modu (v2.23): it, döndür, topla. */
export type LiquifyMode = "push" | "twirl" | "pinch";
export const LIQUIFY_MODES: readonly LiquifyMode[] = ["push", "twirl", "pinch"];

/** Arayüzün editöre ilettiği, tarayıcıdan bağımsız işaretçi olayı (dünya koordinatı). */
export interface EditorPointerEvent {
  readonly point: Vec2;
  /** Bir ekran pikselinin dünya birimi karşılığı (1 / zoom); tıklama toleransı için. */
  readonly pixelSize: number;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  /** Windows/Linux'ta Ctrl, macOS'ta Cmd. */
  readonly modKey: boolean;
  /**
   * Kalem/tablet basıncı (0–1); fare ve dokunmatikte yok. Editör araçlara verirken kullanıcının
   * basınç eğrisini uygular (v2.9).
   */
  readonly pressure?: number;
  /** İşaretçinin türü (v2.9); bilinmiyorsa yok (fare sayılır). */
  readonly pointerType?: PointerKind;
  /**
   * Kalemin yatıklığı (v2.9): 0 dik, 1 kâğıda yatık. Yalnızca kalemde; kalem eğim bildirmiyorsa
   * ya da kullanıcı eğimi kapattıysa yok.
   */
  readonly tilt?: number;
  /**
   * Tarayıcının tahmin ettiği sonraki konumlar (dünya koordinatı, v2.9). Yalnızca çizim
   * önizlemesi için: gecikme daha az hissedilir; kaydedilen çizgiye girmez.
   */
  readonly predicted?: readonly Vec2[];
}

/** İşaretçi türü (v2.9). */
export type PointerKind = "mouse" | "pen" | "touch";

/** Kalem basıncının kalınlığa nasıl yansıdığı (v2.9). */
export type PressureCurve = "soft" | "medium" | "firm";
export const PRESSURE_CURVES: readonly PressureCurve[] = ["soft", "medium", "firm"];

/** Kalem ayarları (v2.9; arayüz tercihi, dosyaya yazılmaz). */
export interface PenSettings {
  /** Soft: hafif dokunuş da kalın; Firm: kalınlık için bastırmak gerekir. */
  readonly pressure: PressureCurve;
  /** Boya fırçasında basınç rengin koyuluğunu da değiştirsin mi (hafif çizgi soluk). */
  readonly fade: boolean;
  /** Kalem yatırıldıkça çizgi kalınlaşsın mı (kurşun kalemin yanıyla çizmek gibi). */
  readonly tilt: boolean;
  /**
   * Çizgi dengeleyici (v2.9 2. bölüm), 0–1: çizgi imleci ip gibi geriden izler; titreme
   * süzülür. 0 kapalı; 1'de ipin boyu `MAX_SMOOTHING_PX` ekran pikseli. Fareye de uygulanır.
   */
  readonly smoothing: number;
}

export const DEFAULT_PEN: PenSettings = {
  pressure: "medium",
  tilt: true,
  smoothing: 0,
  fade: true,
};

/** Fırça boyu olan raster araçları (Paint Brush, Raster Eraser, Smudge). */
export type RasterBrushToolId = "paint-brush" | "raster-eraser" | "smudge";

export const RASTER_BRUSH_TOOLS: readonly RasterBrushToolId[] = [
  "paint-brush",
  "raster-eraser",
  "smudge",
];

/** Raster fırça boyunun sınırları, katman pikseli. */
export const MIN_RASTER_SIZE = 1;
export const MAX_RASTER_SIZE = 500;

export const DEFAULT_RASTER_SIZES: Readonly<Record<RasterBrushToolId, number>> = {
  "paint-brush": 5,
  "raster-eraser": 30,
  smudge: 30,
};

export function isRasterBrushTool(id: string): id is RasterBrushToolId {
  return (RASTER_BRUSH_TOOLS as readonly string[]).includes(id);
}

/**
 * Kendi fırçasını seçebilen raster araçları (v2.26): Raster Eraser ve Smudge. Paint Brush çizim
 * stilinin fırçasını kullanır.
 */
export type OwnBrushToolId = Exclude<RasterBrushToolId, "paint-brush">;

export function hasOwnBrush(id: string): id is OwnBrushToolId {
  return id === "raster-eraser" || id === "smudge";
}

/**
 * Raster aracının fırçası: Paint Brush için stilin fırçası; Eraser ve Smudge için kendi seçtiği
 * fırça (`null`: düz yuvarlak uç) ya da seçmediyse Paint Brush'ınki.
 */
export function rasterBrushOf(
  tool: RasterBrushToolId,
  styleBrush: StrokeBrush | undefined,
  own: StrokeBrush | null | undefined,
): StrokeBrush | undefined {
  if (!hasOwnBrush(tool) || own === undefined) return styleBrush;
  return own ?? undefined;
}

/** Ekran pikseliyle ölçülen fırçası ya da yumuşak seçimi olan araçlar. */
export type ToolSizeId =
  "blob" | "erase" | "magnet" | "liquify" | "paint-weights" | "line-width" | "warp-mesh";

/**
 * Fırça çapı (`soft`: yumuşak seçimin yarıçapı; 0 kapalı, tuşla `start`'tan açılır), ekran
 * pikseli. Boy editör durumundadır; önceden araçların içindeydi ve hiçbir yerde görünmüyordu.
 */
export const TOOL_SIZES: Readonly<
  Record<ToolSizeId, { start: number; min: number; max: number; soft?: true }>
> = {
  blob: { start: 24, min: 4, max: 400 },
  erase: { start: 30, min: 4, max: 400 },
  magnet: { start: 120, min: 20, max: 1600 },
  liquify: { start: 100, min: 20, max: 1600 },
  "paint-weights": { start: 80, min: 10, max: 600 },
  "line-width": { start: 80, min: 20, max: 800, soft: true },
  "warp-mesh": { start: 80, min: 20, max: 800, soft: true },
};

export const DEFAULT_TOOL_SIZES = Object.fromEntries(
  Object.entries(TOOL_SIZES).map(([id, s]) => [id, s.soft ? 0 : s.start]),
) as Readonly<Record<ToolSizeId, number>>;

export const hasToolSize = (id: string): id is ToolSizeId => id in TOOL_SIZES;

const SIZE_STEP = 1.25;

/** `[` / `]` ile yeni boy; tuş bunlardan biri değilse `null`. */
export function stepToolSize(id: ToolSizeId, size: number, key: string): number | null {
  const { start, min, max, soft } = TOOL_SIZES[id];
  if (key === "]") return size === 0 ? start : Math.min(max, size * SIZE_STEP);
  if (key !== "[") return null;
  const smaller = size / SIZE_STEP;
  return smaller >= min ? smaller : soft ? 0 : min;
}

/** Dengeleyicinin en uzun ip boyu, ekran pikseli. */
export const MAX_SMOOTHING_PX = 40;

/** Dengelenen örnek: konum ve o anki kalem değerleri. */
export interface StabilizedSample {
  readonly x: number;
  readonly y: number;
  readonly pressure?: number;
  readonly tilt?: number;
}

/**
 * "İp" dengeleyicisi (Krita'nın Stabilizer'ı, Procreate'in StreamLine'ı gibi): çizilen nokta
 * imleçten en çok `length` uzakta kalır; imleç bu çemberin içinde kıpırdadıkça nokta durur,
 * dışına çıkınca nokta imlece doğru çekilir. Böylece el titremesi süzülür, köşeler yuvarlanır.
 * `length` 0 ise noktalar aynen geçer.
 */
export function createStabilizer(length: number) {
  let anchor: StabilizedSample | null = null;
  return {
    /** Yeni imleç konumu; nokta ilerlediyse yeni noktayı, kıpırdamadıysa `null` döner. */
    push(p: StabilizedSample): StabilizedSample | null {
      if (!anchor || length <= 0) {
        anchor = p;
        return p;
      }
      const dx = p.x - anchor.x;
      const dy = p.y - anchor.y;
      const d = Math.hypot(dx, dy);
      if (d <= length) return null;
      const k = (d - length) / d;
      anchor = { ...p, x: anchor.x + dx * k, y: anchor.y + dy * k };
      return anchor;
    },
    /** Çizginin bitişi: nokta imlecin son konumuna yetişir (çizgi kısa kalmasın). */
    finish(p: StabilizedSample): StabilizedSample {
      anchor = null;
      return p;
    },
  };
}

const CURVE_EXPONENT: Readonly<Record<PressureCurve, number>> = {
  soft: 0.55,
  medium: 1,
  firm: 1.8,
};

/** Ham basıncı (0–1) kullanıcının eğrisinden geçirir. */
export function applyPressureCurve(pressure: number, curve: PressureCurve): number {
  const p = Math.min(1, Math.max(0, pressure));
  return p ** CURVE_EXPONENT[curve];
}

/** Yatıklığın kalınlığa katkısı: tam yatık kalem çizgiyi bu kadar kat kalınlaştırır (+1). */
export const TILT_WIDEN = 1.5;

/** Basınç ve yatıklıktan kalınlık çarpanı; ikisi de yoksa `undefined` (sabit kalınlık). */
export function penWidth(
  pressure: number | undefined,
  tilt: number | undefined,
): number | undefined {
  if (pressure === undefined && tilt === undefined) return undefined;
  // Orta basınç (0,5) normal kalınlık, en hafif 0,25, en güçlü 1,75 (v1.1).
  const base = pressure === undefined ? 1 : 0.25 + 1.5 * Math.min(1, Math.max(0, pressure));
  return base * (1 + TILT_WIDEN * Math.min(1, Math.max(0, tilt ?? 0)));
}

/**
 * Araçların aldığı olay. `point` ve `pixelSize` etkin vektör katmanının kendi koordinatına
 * çevrilmiştir; böylece katman dönüştürülmüş olsa da araçlar doğrudan nokta verisiyle çalışır.
 * Dünya koordinatı gereken araçlar (ör. katman dönüştürme) `world*` alanlarını kullanır.
 */
export interface ToolPointerEvent extends EditorPointerEvent {
  readonly worldPoint: Vec2;
  readonly worldPixelSize: number;
  /** Tahmin edilen konumların dünya koordinatı (`predicted` katman koordinatındadır). */
  readonly worldPredicted?: readonly Vec2[];
}

export interface ToolKeyEvent {
  /** `KeyboardEvent.key` değeri. */
  readonly key: string;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly modKey: boolean;
}

/**
 * Yeni şekillere ve boya kovasına uygulanan geçerli renkler ve fırça; renkler paletteki bir
 * örnekten seçildiyse (v2.26) o örneğe bağlantı da.
 */
export type CurrentStyle = Pick<
  ShapeStyle,
  "fill" | "stroke" | "strokeWidth" | "brush" | "fillSwatch" | "strokeSwatch"
>;

/** Geçerli dolgu rengi bir palet örneğindense yeni şekle geçecek bağlantı (v2.26). */
export const fillLink = (style: CurrentStyle) =>
  style.fillSwatch ? { fillSwatch: style.fillSwatch } : {};

/** Geçerli çizgi rengi bir palet örneğindense yeni şekle geçecek bağlantı (v2.26). */
export const strokeLink = (style: CurrentStyle) =>
  style.strokeSwatch ? { strokeSwatch: style.strokeSwatch } : {};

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
  /**
   * Bu noktada görünen en üstteki düzenlenebilir vektör ya da resim katmanını etkin yapar ve
   * tıklanan şeklini seçer; başka katman yoksa `false` (ADR 0085).
   */
  selectDrawingAt(e: ToolPointerEvent): boolean;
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
  /** Liquify aracının modu (v2.23, editör durumu). */
  liquifyMode(): LiquifyMode;
  /** Metin katmanının yazısını tuvalde düzenlemeye başlar ya da bitirir (v2.16). */
  editText(id: Id | null): void;
  /** Tuvalde yazısı düzenlenen metin katmanı; yoksa `null`. */
  editingText(): Id | null;
  /** Paint Bucket'ın kapattığı en geniş boşluk, ekran pikseli. */
  fillGap(): number;
  /** Smudge aracının gücü (v2.26, 0–1). */
  smudgeStrength(): number;
  /** Aracın fırça çapı ya da yumuşak seçim yarıçapı, ekran pikseli. */
  toolSize(tool: ToolSizeId): number;
  /** `[` / `]` tuşuyla boyu değiştirir; tuş bunlardan biri değilse `false`. */
  stepToolSize(tool: ToolSizeId, key: string): boolean;
  /** Simplify aracının gücü (0–100) ve değiştirilmesi ([ ve ] tuşları). */
  simplifyStrength(): number;
  setSimplifyStrength(strength: number): void;
  /** Son sadeleştirmenin nokta sayılarını arayüze bildirir (`null`: yok). */
  setSimplified(counts: { readonly before: number; readonly after: number } | null): void;
  /** Raster aracının fırça boyu (katman pikseli) ve değiştirilmesi ([ ve ] tuşları). */
  rasterSize(tool: RasterBrushToolId): number;
  setRasterSize(tool: RasterBrushToolId, size: number): void;
  /**
   * Raster Eraser ve Smudge'ın kendi fırçası (v2.26): `undefined` Paint Brush'ınkini kullanır,
   * `null` düz yuvarlak uç.
   */
  rasterBrush(tool: OwnBrushToolId): StrokeBrush | null | undefined;
  /** Kalem ayarları (v2.9): araçlar çizgi dengeleyicisini (Smoothing) buradan okur. */
  pen(): PenSettings;
  /** Kullanıcıya kısa bir ileti gösterir (arayüz bildirim olarak). */
  notify(text: string): void;
  /**
   * Etkin sahnenin perspektif kılavuzu (v2.26); yoksa `null`. Sembol düzenlenirken (başka
   * koordinat) `undefined`: kılavuz düzenlenemez.
   */
  perspective(): PerspectiveGuide | null | undefined;
  /**
   * Kılavuzu ana dokümana yazar (aksiyon düzenlenirken de; kılavuz canlandırılmaz). Sembol
   * düzenlenirken bir şey yapmaz.
   */
  setPerspective(guide: PerspectiveGuide | null, label: string, transaction?: string): void;
  /**
   * Raster fırça izini (v2.0) ya da boya kovası dolgusunu (v2.24) katmanın o karede görünen çizimine uygular. Pikselleri arayüzün
   * verdiği `RasterPainter` hesaplar (eşzamansız); sonuç tek bir komut olur.
   */
  paintRaster(layerId: Id, edit: RasterEdit): Promise<void>;
  /**
   * Raster çizimin (katmanın o karede görünen çizimi) bir pikselinin rengini dolgu rengi yapar
   * (v2.25, boya kovasında Alt+tık). Pikseli arayüzün `RasterSampler`'ı okur (eşzamansız).
   */
  pickRasterColor(layerId: Id, x: number, y: number): void;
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
  /** Bırakılmış, resme işlenmesi süren izler (dünya koordinatında). */
  readonly pendingStrokes?: readonly OverlayPaintStroke[];
  /** Çizilmekte olan ağ çizgisi, dünya koordinatında (Draw Mesh). */
  readonly meshPreview?: Segment;
  /** Üzerine gelinen warp ızgarası noktası (vurgulanır). */
  readonly hoverMeshPointId?: Id | null;
  /** Perspective aracında üzerine gelinen kaçış noktası (sırası; ufuk -1) (v2.26). */
  readonly perspectiveHot?: number | null;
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
  /**
   * Çizgisi perspektif kılavuzuna yapışabilir (v2.26): editör olayları kılavuz doğrusuna
   * izdüşürerek verir (View → Snap to Perspective açıksa).
   */
  readonly perspectiveSnap?: boolean;
  /** Perspektif kılavuzunu düzenler (v2.26): kılavuz gizliyken de görünür, tutamaçlarıyla. */
  readonly editsPerspective?: boolean;
  pointerDown?(e: ToolPointerEvent, ctx: ToolContext): void;
  /** Hem sürüklerken hem de üzerinde gezinirken çağrılır. */
  pointerMove?(e: ToolPointerEvent, ctx: ToolContext): void;
  pointerUp?(e: ToolPointerEvent, ctx: ToolContext): void;
  pointerLeave?(ctx: ToolContext): void;
  /** Tuşu işlediyse `true` döndürür; aksi halde editörün genel kısayollarına geçer. */
  keyDown?(e: ToolKeyEvent, ctx: ToolContext): boolean;
  overlay?(ctx: ToolContext): ToolOverlay;
  /** Seçenek çubuğundaki ayarı değişti (ör. Simplify gücü): araç son işini yeniden yapabilir. */
  settingsChanged?(ctx: ToolContext): void;
  deactivate?(ctx: ToolContext): void;
}

/** Raster fırça izinin bir örneği, katman pikseli cinsinden. */
export interface RasterStrokePoint {
  readonly x: number;
  readonly y: number;
  /** Kalem basıncı (0–1); fare için yok (tam boy). */
  readonly pressure?: number;
  /** Kalemin yatıklığı (0–1, v2.9); yoksa dik. */
  readonly tilt?: number;
  /** İzin buradaki koyuluğu, 0–1 (hafif basınçta soluk); yoksa 1. */
  readonly opacity?: number;
}

/** Hafif basınçta boyanın koyuluğu: kurşun kalem gibi, değer değmez neredeyse görünmez. */
export const pressureOpacity = (pressure: number) =>
  Math.min(1, 0.04 + 0.96 * Math.min(1, Math.max(0, pressure) * 1.25) ** 1.2);

/** Raster fırçasında basınç: 0 basınçta çapın bu oranı (v2.0). */
export const MIN_PRESSURE_SIZE = 0.2;

/** Raster izinin bir örneğinde çapın çarpanı: basınç inceltir, yatıklık (v2.9) kalınlaştırır. */
export function rasterPointScale(p: RasterStrokePoint): number {
  return (
    (p.pressure === undefined ? 1 : MIN_PRESSURE_SIZE + (1 - MIN_PRESSURE_SIZE) * p.pressure) *
    (1 + TILT_WIDEN * Math.min(1, Math.max(0, p.tilt ?? 0)))
  );
}

/** Raster fırça izi (v2.0). */
export interface RasterStroke {
  readonly points: readonly RasterStrokePoint[];
  /** Fırçanın çapı, katman pikseli. */
  readonly size: number;
  readonly color: string;
  readonly erase: boolean;
  /**
   * Fırça (v2.26): iz bu fırçanın görüntüsüyle ve ayarlarıyla damgalanır; yoksa yuvarlak.
   * `src` içe aktarılmış fırçanın görüntüsü (yerleşiklerde yok), `seed` damgaların tohumu.
   */
  readonly brush?: {
    readonly id: string;
    readonly settings: BrushSettings;
    readonly src?: string;
    readonly seed: string;
    /** Fırça dokusu dokümanın dokusuysa onun görüntüsü (v2.26). */
    readonly grainSrc?: string;
    /** İkili fırçanın ikinci ucu dokümana yüklenmiş fırçaysa onun görüntüsü (v2.26). */
    readonly dualSrc?: string;
  };
  /**
   * Smudge (v2.26): iz boya bırakmaz, alttaki rengi alıp sürükler; değer gücüdür (0–1). Fırça
   * yoksa yumuşak yuvarlak uç kullanılır.
   */
  readonly smudge?: number;
}

/** Raster boya kovası dolgusu (v2.24): tıklanan pikselin alanı. */
export interface RasterFill {
  readonly kind: "fill";
  /** Tıklanan yer, katman pikseli. */
  readonly x: number;
  readonly y: number;
  readonly color: string;
  /** Kapatılacak en büyük boşluk, katman pikseli. */
  readonly gap: number;
}

/** Raster çizime uygulanan işlem: fırça izi ya da dolgu. */
export type RasterEdit = RasterStroke | RasterFill;

/**
 * Raster çizimin yeni resmini hesaplar: `src` (`""` = boş) üzerine izi basar ya da dolguyu
 * uygular ve PNG data URL döndürür; hiçbir piksel değişmiyorsa `src`'yi olduğu gibi döndürür.
 * Tuval gerektirdiği için arayüz verir; editör DOM'suz kalır.
 */
/**
 * Raster çizimin (`src`, `""` = boş) (`x`, `y`) pikselinin rengi, `#rrggbb`; piksel
 * saydamsa `null` (v2.25). Tuval gerektirdiği için arayüz verir.
 */
export type RasterSampler = (
  src: string,
  width: number,
  height: number,
  x: number,
  y: number,
) => Promise<string | null>;

export type RasterPainter = (
  src: string,
  width: number,
  height: number,
  edit: RasterEdit,
) => Promise<string>;
