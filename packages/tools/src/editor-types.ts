// Editörün durumu, eylemleri ve arayüzü (editor.ts'ten ayrıldı): arayüzün okuduğu ve çağırdığı
// her şey; uygulaması createEditor'da.

import {
  type Command,
  DEFAULT_STYLE,
  type HitResult,
  type MotionPathTarget,
  type Id,
  type KareDocument,
  type OrderDirection,
  type Overlay,
  type ResolvedScene,
  type ShapeStyle,
  type StrokeBrush,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";

import type { ToolRegistry } from "./registry";
import type {
  CurrentStyle,
  EditorPointerEvent,
  RasterPainter,
  RasterSampler,
  Tool,
  ToolKeyEvent,
  LassoShape,
} from "./tool";
import {
  type LiquifyMode,
  type ToolSizeId,
  type OwnBrushToolId,
  type PenSettings,
  type RasterBrushToolId,
} from "./tool";

/** Tıklama toleransı, ekran pikseli cinsinden (zoom'dan bağımsız). */
export const HIT_RADIUS_PX = 6;

export const NUDGE = 1;

export const NUDGE_LARGE = 10;

export const DEFAULT_CURRENT_STYLE: CurrentStyle = {
  fill: "#ffc83d",
  stroke: DEFAULT_STYLE.stroke,
  strokeWidth: DEFAULT_STYLE.strokeWidth,
};

/** Izgara: aralık (doküman birimi), görünür mü, noktalar ona yapışır mı? */
export interface GridSettings {
  readonly size: number;
  readonly show: boolean;
  readonly snap: boolean;
}

export const DEFAULT_GRID: GridSettings = { size: 20, show: false, snap: false };

/**
 * Perspektif kılavuzu (v2.26): görünür mü, çizgiler kılavuz doğrularına yapışır mı (arayüz
 * tercihi; kılavuzun kendisi dokümandadır).
 */
export interface PerspectiveSettings {
  readonly show: boolean;
  readonly snap: boolean;
}

export const DEFAULT_PERSPECTIVE: PerspectiveSettings = { show: true, snap: false };

/** Dokümana ait olmayan, kaydedilmeyen editör durumu. */
export interface EditorState {
  readonly toolId: string;
  readonly activeLayerId: Id | null;
  readonly selection: ReadonlySet<Id>;
  /**
   * Seçili kemik: etkin kemik katmanında, ya da etkin katman bir iskeletin altındaysa o
   * iskelette (ağırlık boyama, etki alanı için).
   */
  readonly selectedBoneId: Id | null;
  /** Yeni şekillerin ve boya kovasının renkleri. Seçili şeklin renkleri dokümandadır. */
  readonly style: CurrentStyle;
  /** Geçerli kare (0'dan başlar); oynatma sırasında da değişir. */
  readonly frame: number;
  /** Yeni anahtarların geçiş türü. */
  readonly interpolation: string;
  /**
   * Düzenlenen aksiyon; `null`: ana animasyon. Aksiyon düzenlenirken kare aksiyonun karesidir,
   * araçlar aksiyonun kanallarına yazar ve 0. kare (dinlenme duruşu) kilitlidir.
   */
  readonly actionId: Id | null;
  /**
   * Düzenlenen bağlı sembol (v2.0); `null`: ana doküman. Sembol düzenlenirken doküman sembolün
   * görünümüdür (kendi katmanları, kanalları ve süresi); değişiklik bütün örneklere yansır.
   */
  readonly symbolId: Id | null;
  /** Izgara ve snap (arayüz tercihi olarak saklanır, dosyaya yazılmaz). */
  readonly grid: GridSettings;
  /** Perspektif kılavuzunun görünürlüğü ve yapışma (v2.26; arayüz tercihi). */
  readonly perspective: PerspectiveSettings;
  /** Polygon aracının köşe sayısı (3–32). */
  readonly polygonSides: number;
  /** Lasso aracının seçim biçimi (v2.5): serbest, dikdörtgen, elips ya da çokgen. */
  readonly lassoShape: LassoShape;
  /** Liquify aracının modu (v2.23). */
  readonly liquifyMode: LiquifyMode;
  /** Paint Bucket'ın kapattığı boşluk boyu (v1.14; arayüz tercihi). */
  readonly fillGap: FillGap;
  /** Smudge aracının gücü (v2.26, 0–1): taşınan rengin ne kadar bırakıldığı. */
  readonly smudgeStrength: number;
  /** Vektör fırçalarının çapı ve yumuşak seçim yarıçapları, ekran pikseli (`TOOL_SIZES`). */
  readonly toolSizes: Readonly<Record<ToolSizeId, number>>;
  /** Simplify aracının gücü, 0–100 (ADR 0087). */
  readonly simplifyStrength: number;
  /** Son sadeleştirmenin nokta sayıları; doküman o zamandan beri değiştiyse geçersizdir. */
  readonly simplified: {
    readonly doc: KareDocument;
    readonly before: number;
    readonly after: number;
  } | null;
  /**
   * Raster araçlarının fırça boyu, katman pikseli (önceden aracın içindeydi ve hiçbir yerde
   * görünmüyordu; seçenek çubuğu Size alanında gösterir). Her aracın kendi boyu.
   */
  readonly rasterSizes: Readonly<Record<RasterBrushToolId, number>>;
  /**
   * Raster Eraser ve Smudge'ın kendi fırçası (v2.26; önceden Paint Brush'ınkini paylaşıyorlardı).
   * Anahtar yoksa Paint Brush'ınki kullanılır; `null` düz yuvarlak uç.
   */
  readonly rasterBrushes: Readonly<Partial<Record<OwnBrushToolId, StrokeBrush | null>>>;
  /** Hareket yolu gösterilsin mi (View → Motion Path; arayüz tercihi). */
  readonly showMotionPath: boolean;
  /**
   * Etkin katmanın bütün noktaları görünsün mü (v2.23; arayüz tercihi)? Kapalıyken (varsayılan)
   * yalnızca seçili noktası olan ve fareyle üzerine gelinen şekillerin noktaları görünür.
   */
  readonly showAllPoints: boolean;
  /** Kalem ayarları (v2.9; arayüz tercihi): basınç eğrisi ve yatıklık. */
  readonly pen: PenSettings;
  /**
   * Tuvalde yazısı düzenlenen metin katmanı (v2.16, Text aracı); `null`: yok. Arayüz bu katman
   * etkinken yazının yanında bir yazma kutusu açar. Araç ya da etkin katman değişince kapanır.
   */
  readonly editingTextId: Id | null;
}

/** Boya kovasının boşluk kapatma payı (v1.14). */
export type FillGap = "off" | "small" | "medium" | "large";

export const FILL_GAPS: readonly FillGap[] = ["off", "small", "medium", "large"];

/** Kapatılan en geniş boşluk, ekran pikseli (yakınlaştırmadan bağımsız). */
export const FILL_GAP_PX: Readonly<Record<FillGap, number>> = {
  off: 0,
  small: 6,
  medium: 14,
  large: 28,
};

/** Simplify gücünün varsayılanı: serbest çizimde görünüşü bozmadan sadeleştirir. */
export const DEFAULT_SIMPLIFY_STRENGTH = 25;

export const MIN_POLYGON_SIDES = 3;

export const MAX_POLYGON_SIDES = 32;

/** Arayüzün (panel, menü) seçime uyguladığı işlemler. */
export type EditorAction =
  /** Seçili noktaları otomatik yumuşat. */
  | { readonly type: "smooth" }
  /** Seçili noktaları kolsuz keskin köşe yap. */
  | { readonly type: "sharpen" }
  /** Geçerli stili değiştir ve seçili şekillere uygula. */
  | {
      readonly type: "style";
      readonly patch: Partial<ShapeStyle>;
      /** Verilirse aynı kimlikli değişiklikler tek undo adımı olur (ör. renk seçicide sürükleme). */
      readonly transaction?: string;
    }
  | { readonly type: "order"; readonly direction: OrderDirection }
  /** Seçili şekilleri tek şekilde birleştir (iç içe olanlar delik olur). */
  | { readonly type: "combine" }
  /** Seçili şekillerin ayrı duran parçalarını bağımsız şekiller yap. */
  | { readonly type: "separate" }
  /**
   * Seçili noktaları katman koordinatında kaydırır (v2.5, seçenek çubuğundaki X/Y). Sürükleme
   * gibi çalışır: bağlı ve canlandırılmış noktalarda geçerli kareye anahtar yazar.
   */
  | { readonly type: "translate"; readonly dx: number; readonly dy: number }
  /** Seçili noktaları merkezlerinden ölçekler (seçenek çubuğundaki W/H). */
  | { readonly type: "scale"; readonly x: number; readonly y: number };

/** Tuvalde bir noktada ne var (sağ tık menüsü, ADR 0083). */
export interface CanvasPick {
  /** Sayfa (dünya) koordinatı. */
  readonly point: Vec2;
  /** Etkin vektör katmanında imlecin altındaki nokta, çizgi ya da dolgu. */
  readonly hit: HitResult | null;
  /** Etkin kemik katmanında imlecin altındaki kemik. */
  readonly boneId: Id | null;
  /** Burada görünen bütün katmanlar, üstteki önce. */
  readonly layers: readonly Id[];
  /** Görünen hareket yolunun buradaki karesi. */
  readonly pathFrame: number | null;
}

export interface Editor {
  readonly tools: ToolRegistry;
  /** İmlecin altındakiler; hiçbir şeyi değiştirmez. */
  pick(e: EditorPointerEvent): CanvasPick;
  getState(): EditorState;
  activeTool(): Tool;
  /** Durum (araç, seçim, renk) değişince çağrılır; arayüz için. */
  subscribe(listener: () => void): () => void;
  /** Yalnızca yeniden çizim gerektiğinde çağrılır (vurgu, önizleme çizgisi...). */
  subscribeOverlay(listener: () => void): () => void;
  setTool(id: string): void;
  /** Etkin katmanı değiştirir; nokta seçimi temizlenir. */
  setActiveLayer(id: Id): void;
  /**
   * Görünüm değişince (zoom) bir ekran pikselinin dünya birimi karşılığı. Ekranda sabit
   * boyutlu tutamaçların konumu buna göre hesaplanır.
   */
  setViewPixelSize(pixelSize: number): void;
  /** Geçerli kareyi değiştirir (0 ile doküman süresi arasında tutulur). */
  setFrame(frame: number): void;
  setInterpolation(id: string): void;
  setGrid(grid: GridSettings): void;
  /** Perspektif kılavuzunun görünürlüğü ve yapışma (v2.26). */
  setPerspectiveSettings(settings: PerspectiveSettings): void;
  /** Polygon aracının köşe sayısı; 3–32 arasına yuvarlanır. */
  setPolygonSides(sides: number): void;
  /** Lasso aracının seçim biçimi. */
  setLassoShape(shape: LassoShape): void;
  /** Liquify aracının modu (v2.23). */
  setLiquifyMode(mode: LiquifyMode): void;
  /** Metin katmanının yazısını tuvalde düzenlemeye başlar ya da (`null`) bitirir (v2.16). */
  editText(id: Id | null): void;
  /** Paint Bucket'ın boşluk kapatma payı. */
  setFillGap(gap: FillGap): void;
  /** Smudge aracının gücü (v2.26, 0–1). */
  setSmudgeStrength(strength: number): void;
  /** Aracın fırça çapı ya da yumuşak seçim yarıçapı (ekran pikseli). */
  setToolSize(tool: ToolSizeId, size: number): void;
  /** Simplify aracının gücü (0–100); son sadeleştirilen şekil yeni güçle yeniden hesaplanır. */
  setSimplifyStrength(strength: number): void;
  /** Raster aracının fırça boyu (1–500, katman pikseli). */
  setRasterSize(tool: RasterBrushToolId, size: number): void;
  /**
   * Raster Eraser ya da Smudge'ın kendi fırçası (v2.26); `undefined` yeniden Paint Brush'ınkini
   * kullandırır, `null` düz yuvarlak uç.
   */
  setRasterBrush(tool: OwnBrushToolId, brush: StrokeBrush | null | undefined): void;
  /** Kalem ayarları (v2.9). */
  setPen(pen: PenSettings): void;
  /** Araçların kullanıcıya kısa iletisi (ör. "No closed area here"). */
  subscribeNotice(listener: (text: string) => void): () => void;
  /** Hareket yolunu gösterir/gizler. */
  setShowMotionPath(show: boolean): void;
  /** Etkin katmanın bütün noktalarını göster (v2.23, View → Show All Points). */
  setShowAllPoints(show: boolean): void;
  /**
   * Hareket yolunun hedefi: etkin kemik katmanında seçili kemiğin ucu, yoksa etkin katmanın
   * pivotu. Etkin katman yoksa `null`.
   */
  motionPathTarget(): MotionPathTarget | null;
  /** Geçerli karede çözülmüş sahne (önbellekli). */
  getScene(): ResolvedScene;
  pointerDown(e: EditorPointerEvent): void;
  pointerMove(e: EditorPointerEvent): void;
  pointerUp(e: EditorPointerEvent): void;
  pointerLeave(): void;
  /** Tuşu işlediyse `true` döner (çağıran tarayıcı varsayılanını engellemeli). */
  keyDown(e: ToolKeyEvent): boolean;
  /** Etkin vektör katmanının tüm noktalarını seçer; katman yoksa `false`. */
  selectAll(): boolean;
  clearSelection(): void;
  /** Seçili noktaları siler; seçim yoksa `false`. */
  deleteSelection(): boolean;
  /** Seçimi değiştirir (ör. yapıştırılan şekillerin noktalarını seçmek için). */
  setSelection(ids: Iterable<Id>): void;
  /** Etkin kemik katmanında kemik seçer (`null`: seçimi kaldır). */
  setSelectedBone(id: Id | null): void;
  /**
   * Aksiyon düzenlemeye girer (`null`: ana animasyona döner). Girerken ana animasyonun karesi
   * saklanır, çıkınca geri gelir; aksiyon 1. karesinden açılır.
   */
  setEditingAction(id: Id | null): void;
  /**
   * Sembolü düzenlemeye girer (`null`: ana dokümana döner). Girerken ana dokümanın karesi ve
   * etkin katmanı saklanır, çıkınca geri gelir. Aksiyon düzenleniyorsa önce ondan çıkılır.
   * Bir sembol düzenlenirken başka bir sembole girilirse (iç içe örnek, v2.7) düzenlenen sembol
   * de karesi ve etkin katmanıyla saklanır; `exitSymbol` ona döner.
   */
  setEditingSymbol(id: Id | null): void;
  /** Düzenlenen sembolden bir üst düzeye döner (içindeki sembol ya da ana doküman; v2.7). */
  exitSymbol(): void;
  /** Düzenlenen sembolü içeren, düzenlemesi süren semboller (dıştan içe; v2.7). */
  symbolTrail(): readonly Id[];
  /** Düzenlenen doküman: aksiyon düzenlenirken aksiyon görünümü, değilse doküman. */
  document(): KareDocument;
  /**
   * Komutu düzenlenen dokümana uygular. Paneller de bunu kullanmalı: aksiyon düzenlenirken
   * komut aksiyona yazılır; aksiyonun 0. karesinde değişiklik yapılmaz (`false` döner).
   */
  execute(command: Command, transaction?: string): boolean;
  perform(action: EditorAction): void;
  getOverlay(): Overlay;
  dispose(): void;
}

/** Editörün kurulum seçenekleri (`createEditor`). */
export interface EditorOptions {
  /**
   * Araç harfleri, Delete, Esc ve Ctrl+A editör içinde işlensin mi? Arayüz kısayolları
   * kendisi (özelleştirilebilir olarak) yönetiyorsa `false`; ok tuşları her zaman işlenir.
   */
  readonly shortcuts?: boolean;
  /** Raster fırça izlerinin piksellerini hesaplayan işlev (v2.0); yoksa raster boyanamaz. */
  readonly rasterPainter?: RasterPainter;
  /** Raster pikselinin rengini okuyan işlev (v2.25, Alt+tık); yoksa renk alınamaz. */
  readonly rasterSampler?: RasterSampler;
}

/**
 * Yeni anahtarların varsayılan ara değerlemesi (v2.16): yumuşak başlayıp yumuşak biter, Moho'nun
 * "Smooth" varsayılanı gibi. Çekirdeğin varsayılanı (dosyadaki anahtarlar) doğrusal kalır.
 */
export const NEW_KEY_INTERPOLATION = "ease";
