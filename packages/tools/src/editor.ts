import {
  actionView,
  combineShapes,
  commitActionView,
  findAction,
  withAutoPivot,
  layerKeyFrame,
  type Command,
  createId,
  DEFAULT_STYLE,
  boneEnds,
  deleteBone,
  rigOf,
  layerMatrix,
  deletePoints,
  EMPTY_OVERLAY,
  evaluate,
  commitSymbolView,
  findLayer,
  findSymbol,
  paintRaster,
  symbolDocument,
  rasterDrawingAt,
  hitTestLayer,
  isLayerEditable,
  matrixScale,
  reorderShapes,
  segmentCubic,
  segmentEnds,
  setShapeStyle,
  updatePoints,
  ZERO_HANDLES,
  type DocumentStore,
  type HistoryState,
  layerTimeMap,
  setBoneValues,
  setLayerValues,
  type MotionPathSample,
  type MotionPathTarget,
  type OverlayMotionPath,
  motionPath,
  motionPathFrames,
  motionPathKeyFrames,
  type HitResult,
  type Id,
  type KareDocument,
  type Layer,
  type OrderDirection,
  type BoneLayer,
  type Overlay,
  type OverlayBone,
  type OverlayBoneRegion,
  type OverlayPoint,
  type OverlayWeightPoint,
  type PointPatch,
  type ResolvedBoneLayer,
  type ResolvedWarpLayer,
  type WarpLayer,
  layerPointIds,
  type ResolvedLayer,
  type ResolvedScene,
  type ResolvedVectorLayer,
  type ResolvedImageLayer,
  type ShapeStyle,
  type VectorLayer,
} from "@kare/core";
import {
  IDENTITY,
  invert,
  multiply,
  rectCorners,
  transformPoint,
  type Cubic,
  type Mat2D,
  type Segment,
  type Vec2,
} from "@kare/geometry";
import { beginPointDrag, selectedShapes } from "./points";
import type { ToolRegistry } from "./registry";
import type {
  CurrentStyle,
  EditorPointerEvent,
  RasterPainter,
  RasterSampler,
  Tool,
  ToolContext,
  ToolKeyEvent,
  ToolPointerEvent,
  LassoShape,
} from "./tool";
import {
  applyPressureCurve,
  DEFAULT_PEN,
  LASSO_SHAPES,
  LIQUIFY_MODES,
  type LiquifyMode,
  PRESSURE_CURVES,
  type PenSettings,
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
  /** Polygon aracının köşe sayısı (3–32). */
  readonly polygonSides: number;
  /** Lasso aracının seçim biçimi (v2.5): serbest, dikdörtgen, elips ya da çokgen. */
  readonly lassoShape: LassoShape;
  /** Liquify aracının modu (v2.23). */
  readonly liquifyMode: LiquifyMode;
  /** Paint Bucket'ın kapattığı boşluk boyu (v1.14; arayüz tercihi). */
  readonly fillGap: FillGap;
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
  /**
   * Seçili noktaları katman koordinatında kaydırır (v2.5, seçenek çubuğundaki X/Y). Sürükleme
   * gibi çalışır: bağlı ve canlandırılmış noktalarda geçerli kareye anahtar yazar.
   */
  | { readonly type: "translate"; readonly dx: number; readonly dy: number };

export interface Editor {
  readonly tools: ToolRegistry;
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

function sameSet<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) if (!b.has(item)) return false;
  return true;
}

function hitKey(hit: HitResult | null): string {
  if (!hit) return "";
  // Dolgu da sayılır (v2.23): üzerine gelinen şeklin noktaları görünür.
  if (hit.kind === "fill") return `f:${hit.shapeId}`;
  return hit.kind === "point" ? `p:${hit.pointId}` : `s:${hit.contourId}:${hit.index}`;
}

function editableLayer(doc: KareDocument, id: Id | null): Layer | null {
  if (id === null || !isLayerEditable(doc, id)) return null;
  return findLayer(doc, id) ?? null;
}

/**
 * Araçları, seçimi ve işaretçi/klavye olaylarını yöneten, tarayıcıdan bağımsız editör.
 * Arayüz olayları buraya soyut olay olarak iletir; editör de dokümanı yalnızca
 * `DocumentStore` üzerinden komutlarla değiştirir.
 */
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

export function createEditor(
  store: DocumentStore,
  tools: ToolRegistry,
  { shortcuts = true, rasterPainter, rasterSampler }: EditorOptions = {},
): Editor {
  const firstTool = tools.list()[0];
  if (!firstTool) throw new Error("At least one tool must be registered");

  let state: EditorState = {
    toolId: firstTool.id,
    activeLayerId: store.getState().doc.layers[0]?.id ?? null,
    selection: new Set(),
    selectedBoneId: null,
    style: DEFAULT_CURRENT_STYLE,
    frame: 0,
    interpolation: NEW_KEY_INTERPOLATION,
    actionId: null,
    symbolId: null,
    grid: DEFAULT_GRID,
    polygonSides: 5,
    lassoShape: "freehand",
    liquifyMode: "push",
    editingTextId: null,
    fillGap: "small",
    showMotionPath: false,
    showAllPoints: false,
    pen: DEFAULT_PEN,
  };
  /** Aksiyon düzenlemeye girmeden önceki ana animasyon karesi. */
  let mainFrame = 0;
  /** Hareket yolu önbelleği: doküman, hedef ve kare aralığı değişmedikçe yeniden çözülmez. */
  let cachedPath: { doc: KareDocument; key: string; samples: MotionPathSample[] } | null = null;
  let cachedView: { doc: KareDocument; actionId: Id; view: KareDocument } | null = null;
  let cachedSymbol: { doc: KareDocument; symbolId: Id; view: KareDocument } | null = null;
  /** Sembol düzenlemeye girmeden önceki etkin katman (örnek). */
  let mainLayerId: Id | null = null;
  /** İç içe düzenlemede (v2.7) dıştaki semboller: kimlik, kare ve etkin katman. */
  let symbolStack: { symbolId: Id; frame: number; activeLayerId: Id | null }[] = [];

  /** Düzenlenen doküman (görünümler önbellekli: aynı doküman aynı görünümü verir). */
  const viewDoc = (): KareDocument => {
    const doc = store.getState().doc;
    const { actionId, symbolId } = state;
    const def = symbolId === null ? undefined : findSymbol(doc, symbolId);
    if (def && symbolId !== null) {
      if (cachedSymbol?.doc !== doc || cachedSymbol.symbolId !== symbolId) {
        cachedSymbol = { doc, symbolId, view: symbolDocument(doc, def) };
      }
      return cachedSymbol.view;
    }
    if (actionId === null || !findAction(doc, actionId)) return doc;
    if (cachedView?.doc !== doc || cachedView.actionId !== actionId) {
      cachedView = { doc, actionId, view: actionView(doc, actionId) };
    }
    return cachedView.view;
  };

  /** Aksiyon düzenlenirken komutu aksiyona çevirir; 0. karede değişiklik yapılmaz. */
  const run = (command: Command, transaction?: string): boolean => {
    const { actionId, symbolId } = state;
    const doc = store.getState().doc;
    if (symbolId !== null && findSymbol(doc, symbolId)) {
      const view = viewDoc();
      const next = withAutoPivot(view, command, state.activeLayerId).apply(view);
      store.execute(commitSymbolView(doc, symbolId, next, command.label), transaction);
      return true;
    }
    if (actionId === null || !findAction(doc, actionId)) {
      // Çizim değişince pivot çizimin ortasında kalır (elle ayarlanmadıysa).
      store.execute(withAutoPivot(doc, command, state.activeLayerId), transaction);
      return true;
    }
    if (state.frame === 0) return false;
    const next = command.apply(viewDoc());
    store.execute(commitActionView(doc, actionId, next, command.label), transaction);
    return true;
  };
  let hover: HitResult | null = null;
  let pointerDown = false;
  let viewPixelSize = 1;
  let cachedScene: { doc: KareDocument; frame: number; scene: ResolvedScene } | null = null;

  const stateListeners = new Set<() => void>();
  const overlayListeners = new Set<() => void>();
  const noticeListeners = new Set<(text: string) => void>();

  const invalidate = () => {
    for (const listener of overlayListeners) listener();
  };

  const setState = (next: EditorState) => {
    state = next;
    for (const listener of stateListeners) listener();
    invalidate();
  };

  const editText = (id: Id | null) => {
    if (id === state.editingTextId) return;
    setState({ ...state, editingTextId: id });
  };

  const activeTool = (): Tool => tools.get(state.toolId) ?? firstTool;

  const scene = (): ResolvedScene => {
    const doc = viewDoc();
    const { frame } = state;
    if (cachedScene?.doc !== doc || cachedScene.frame !== frame) {
      cachedScene = { doc, frame, scene: evaluate(doc, frame) };
    }
    return cachedScene.scene;
  };

  const resolvedNode = (id: Id): ResolvedLayer | null =>
    scene().layers.find((l) => l.id === id) ?? null;

  const activeNode = () => editableLayer(viewDoc(), state.activeLayerId);

  /**
   * Şekilleri düzenlenebilen etkin vektör katmanı. Metin ve not katmanları yalnızca yazılarını
   * taşır: çizim araçları onlara şekil eklemez (notun şekilleri dışa aktarmada görünürdü).
   */
  const activeLayer = (): VectorLayer | null => {
    const layer = activeNode();
    return layer?.type === "vector" && !layer.text && !layer.note ? layer : null;
  };

  const resolvedLayer = (): ResolvedVectorLayer | null => {
    const layer = activeLayer();
    const resolved = layer && scene().layers.find((l) => l.id === layer.id);
    return resolved?.kind === "vector" ? resolved : null;
  };

  /** Etkin katman esnek bağlı resim ya da raster katmanıysa çözülmüş hâli (v2.14). */
  const resolvedBentImage = (): ResolvedImageLayer | null => {
    const layer = activeNode();
    if (!layer || (layer.type !== "image" && layer.type !== "raster")) return null;
    const resolved = scene().layers.find((l) => l.id === layer.id);
    return resolved?.kind === "image" && resolved.boneWeights ? resolved : null;
  };

  const activeWarpLayer = (): WarpLayer | null => {
    const layer = activeNode();
    return layer?.type === "warp" ? layer : null;
  };

  const resolvedWarpLayer = (): ResolvedWarpLayer | null => {
    const layer = activeWarpLayer();
    const resolved = layer && scene().layers.find((l) => l.id === layer.id);
    return resolved?.kind === "warp" ? resolved : null;
  };

  const activeBoneLayer = (): BoneLayer | null => {
    const layer = activeNode();
    return layer?.type === "bone" ? layer : null;
  };

  /** Etkin katman bir iskeletin altındaysa o kemik katmanının çözülmüş hali. */
  const resolvedRig = (): ResolvedBoneLayer | null => {
    const layer = activeNode();
    const rig = layer && rigOf(viewDoc(), layer.id);
    const resolved = rig && scene().layers.find((l) => l.id === rig.id);
    return resolved?.kind === "bone" ? resolved : null;
  };

  const resolvedBoneLayer = (): ResolvedBoneLayer | null => {
    const layer = activeBoneLayer();
    const resolved = layer && scene().layers.find((l) => l.id === layer.id);
    return resolved?.kind === "bone" ? resolved : null;
  };

  /** Katmanın kendisi kemik katmanıysa o, değilse en yakın üst iskelet bu kemiği içeriyor mu? */
  const skeletonHas = (layerId: Id | null, boneId: Id): boolean => {
    const doc = viewDoc();
    const layer = layerId === null ? undefined : findLayer(doc, layerId);
    if (!layer) return false;
    const skeleton = layer.type === "bone" ? layer : rigOf(doc, layer.id);
    return skeleton?.bones.some((b) => b.id === boneId) ?? false;
  };

  const setSelectedBone = (id: Id | null) => {
    if (id !== state.selectedBoneId) setState({ ...state, selectedBoneId: id });
  };

  /** Etkin vektör katmanının dünya matrisi; vektör değilse birim matris. */
  const activeMatrix = (): Mat2D => resolvedLayer()?.matrix ?? IDENTITY;

  /** Kalem girdisi (v2.9): basınç kullanıcının eğrisinden geçer, eğim kapalıysa atılır. */
  const penInput = (e: EditorPointerEvent): EditorPointerEvent => {
    const { pressure, tilt, ...rest } = e;
    return {
      ...rest,
      ...(pressure === undefined
        ? {}
        : { pressure: applyPressureCurve(pressure, state.pen.pressure) }),
      ...(tilt === undefined || !state.pen.tilt ? {} : { tilt }),
    };
  };

  /** Dünya koordinatlı olayı etkin katmanın koordinatına çevirir. */
  const localize = (raw: EditorPointerEvent): ToolPointerEvent => {
    const e = penInput(raw);
    const m = activeMatrix();
    const inverse = invert(m);
    return {
      ...e,
      point: inverse ? transformPoint(inverse, e.point) : e.point,
      pixelSize: e.pixelSize / (matrixScale(m) || 1),
      worldPoint: e.point,
      worldPixelSize: e.pixelSize,
      ...(e.predicted
        ? {
            predicted: inverse ? e.predicted.map((p) => transformPoint(inverse, p)) : e.predicted,
            worldPredicted: e.predicted,
          }
        : {}),
    };
  };

  const setSelection = (ids: Iterable<Id>) => {
    const selection = new Set(ids);
    if (!sameSet(selection, state.selection)) setState({ ...state, selection });
  };

  const tolerance = (e: ToolPointerEvent) => HIT_RADIUS_PX * e.pixelSize;

  /**
   * Stil değişikliklerinin yazılacağı kare. Aksiyonlar stili canlandırmaz (henüz); aksiyon
   * düzenlenirken stil anahtarı yerine kayıtlı değer değişir.
   */
  /** Anahtar karesi: etkin katmanın kendi zamanında (katman zamanı kaydırılmışsa). */
  const keyFrame = () =>
    state.actionId === null
      ? layerKeyFrame(viewDoc(), state.activeLayerId, state.frame)
      : state.frame;
  const styleFrame = () => (state.actionId === null ? keyFrame() : 0);

  /**
   * Noktayı ızgaraya yapıştırır (snap açıksa ve Alt basılı değilse). Nokta etkin vektör
   * katmanının koordinatındadır (yoksa dünya); ızgara doküman (dünya) koordinatındadır.
   */
  const snap = (p: Vec2, e?: { readonly altKey: boolean }): Vec2 => {
    const { size, snap: on } = state.grid;
    if (!on || size <= 0 || e?.altKey) return p;
    const m = activeMatrix();
    const inverse = invert(m);
    const world = transformPoint(m, p);
    const snapped = { x: Math.round(world.x / size) * size, y: Math.round(world.y / size) * size };
    return inverse ? transformPoint(inverse, snapped) : p;
  };

  const ctx: ToolContext = {
    setActiveLayer: (id) => editor.setActiveLayer(id),
    doc: viewDoc,
    scene,
    activeLayer,
    activeNode,
    activeBoneLayer,
    activeWarpLayer,
    resolvedWarpLayer,
    resolvedBoneLayer,
    resolvedRig,
    selectedBone: () => state.selectedBoneId,
    setSelectedBone,
    resolvedLayer,
    resolvedNode,
    frame: keyFrame,
    styleFrame,
    interpolation: () => state.interpolation,
    worldMatrix: (id) => resolvedNode(id)?.matrix ?? IDENTITY,
    parentMatrix: (id) => {
      const node = resolvedNode(id);
      // Kemiğe bağlı katmanın etkin üstü, kemiğin hareketini de içerir: dünya matrisi ×
      // katmanın kendi dönüşümünün tersi. Yoksa sürükleme kemik dönükken yanlış yöne gider.
      const rig = node && rigOf(viewDoc(), id);
      if (node && rig?.layerBindings?.[id] !== undefined) {
        const own = invert(layerMatrix(node.transform));
        if (own) return multiply(node.matrix, own);
      }
      // Derinlikli (parallax) katmanın üstü, katmanın kendi kamera düzeltmesiyle görülür:
      // düzeltme × üstün düzeltmesinin tersi × üstün matrisi (kökte: × kamera).
      const parent = node?.parentId ? resolvedNode(node.parentId) : null;
      const fix = node?.cameraFix;
      if (!parent) return fix ? multiply(fix, scene().cameraMatrix) : scene().cameraMatrix;
      if (fix === parent.cameraFix) return parent.matrix;
      const undo = parent.cameraFix ? invert(parent.cameraFix) : IDENTITY;
      return multiply(fix ?? IDENTITY, multiply(undo ?? IDENTITY, parent.matrix));
    },
    rootMatrix: () => scene().cameraMatrix,
    cameraFrame: () =>
      state.actionId === null && state.symbolId === null ? Math.round(state.frame) : null,
    selection: () => state.selection,
    setSelection,
    currentStyle: () => state.style,
    setCurrentStyle: (patch) => setState({ ...state, style: { ...state.style, ...patch } }),
    execute: (command, transaction) => {
      run(command, transaction);
    },
    hitTest(e, options) {
      const layer = resolvedLayer();
      return layer ? hitTestLayer(layer, e.point, tolerance(e), options) : null;
    },
    tolerance,
    snap,
    polygonSides: () => state.polygonSides,
    lassoShape: () => state.lassoShape,
    liquifyMode: () => state.liquifyMode,
    editText: (id) => editText(id),
    editingText: () => state.editingTextId,
    fillGap: () => FILL_GAP_PX[state.fillGap],
    pen: () => state.pen,
    notify: (text) => {
      for (const listener of noticeListeners) listener(text);
    },
    paintRaster: (layerId, edit) => {
      const notify = (text: string) => {
        for (const listener of noticeListeners) listener(text);
      };
      if (!rasterPainter) {
        notify("Raster painting is not available here.");
        return;
      }
      const doc = viewDoc();
      const layer = findLayer(doc, layerId);
      if (layer?.type !== "raster") return;
      // Kare ve çizim iz başlarken belirlenir; resim hazır olunca komut o çizime yazılır.
      const frame = keyFrame();
      const drawingId = rasterDrawingAt(doc, layerId, frame);
      const src = layer.drawings.find((d) => d.id === drawingId)?.src ?? "";
      const label = "kind" in edit ? "Fill" : edit.erase ? "Erase pixels" : "Paint";
      rasterPainter(src, layer.width, layer.height, edit).then(
        (next) => {
          // Değişmeyen resim (ör. zaten o renkle dolu alan) geri alma adımı olmaz.
          if (next === src) {
            if ("kind" in edit) notify("This area already has that color.");
            return;
          }
          const current = viewDoc();
          const target = findLayer(current, layerId);
          if (target?.type !== "raster") return;
          const still = drawingId === null || target.drawings.some((d) => d.id === drawingId);
          if (!still) return;
          run(paintRaster(current, layerId, drawingId, next, { frame, label }));
        },
        () => notify("Couldn't paint on this layer."),
      );
    },
    pickRasterColor: (layerId, x, y) => {
      const notify = (text: string) => {
        for (const listener of noticeListeners) listener(text);
      };
      const doc = viewDoc();
      const layer = findLayer(doc, layerId);
      if (layer?.type !== "raster" || !rasterSampler) return;
      const drawingId = rasterDrawingAt(doc, layerId, keyFrame());
      const src = layer.drawings.find((d) => d.id === drawingId)?.src ?? "";
      rasterSampler(src, layer.width, layer.height, x, y).then(
        (color) => {
          if (color === null) {
            notify("No color here: this pixel is empty.");
            return;
          }
          setState({ ...state, style: { ...state.style, fill: color } });
        },
        () => notify("Couldn't read the drawing."),
      );
    },
    snapDelta: (delta, e) => {
      const { size, snap: on } = state.grid;
      if (!on || size <= 0 || e?.altKey) return delta;
      return { x: Math.round(delta.x / size) * size, y: Math.round(delta.y / size) * size };
    },
    viewPixelSize: () => viewPixelSize,
    beginTransaction: () => createId("tx"),
    invalidate,
  };

  // Undo/redo veya dosya açma gibi değişikliklerden sonra artık var olmayan katmanı ve
  // noktaları bırak; kareyi yeni süreye sığdır.
  const unsubscribeStore = store.subscribe(() => {
    if (state.actionId !== null && !findAction(store.getState().doc, state.actionId)) {
      state = { ...state, actionId: null, frame: mainFrame };
    }
    if (state.symbolId !== null && !findSymbol(store.getState().doc, state.symbolId)) {
      // Sembol kalktıysa (ör. undo) hâlâ var olan en yakın dış sembole, yoksa ana dokümana.
      const current = store.getState().doc;
      symbolStack = symbolStack.filter((s) => findSymbol(current, s.symbolId));
      const outer = symbolStack.pop();
      state = outer
        ? {
            ...state,
            symbolId: outer.symbolId,
            frame: outer.frame,
            activeLayerId: outer.activeLayerId,
          }
        : { ...state, symbolId: null, frame: mainFrame, activeLayerId: mainLayerId };
    }
    const doc = viewDoc();
    if (state.activeLayerId === null || !findLayer(doc, state.activeLayerId)) {
      state = { ...state, activeLayerId: doc.layers.at(-1)?.id ?? null };
    }
    const lastFrame = Math.max(0, doc.meta.duration - 1);
    if (state.frame > lastFrame) state = { ...state, frame: lastFrame };
    // Seçim etkin katmanın noktalarıdır (vektörde şekil, warp katmanında ızgara noktaları).
    const node = activeNode();
    const existing = new Set(node ? layerPointIds(node) : []);
    hover = null;
    if (state.selectedBoneId !== null && !skeletonHas(state.activeLayerId, state.selectedBoneId)) {
      state = { ...state, selectedBoneId: null };
    }
    const pruned = [...state.selection].filter((id) => existing.has(id));
    if (pruned.length !== state.selection.size) setSelection(pruned);
    else invalidate();
  });

  const setHover = (next: HitResult | null) => {
    if (hitKey(next) === hitKey(hover)) return;
    hover = next;
    invalidate();
  };

  const motionPathTarget = (): MotionPathTarget | null => {
    const node = activeNode();
    if (!node) return null;
    if (node.type === "bone" && state.selectedBoneId !== null) {
      if (node.bones.some((b) => b.id === state.selectedBoneId)) {
        return { kind: "bone", layerId: node.id, boneId: state.selectedBoneId };
      }
    }
    return { kind: "layer", layerId: node.id };
  };

  /** Hareket yolunun overlay'i (sayfa koordinatında). */
  const motionPathOverlay = (): OverlayMotionPath | null => {
    const target = motionPathTarget();
    if (!target) return null;
    const doc = viewDoc();
    const frames = motionPathFrames(doc.meta.duration, state.frame);
    const key = `${JSON.stringify(target)}:${frames[0]}:${frames.length}`;
    if (cachedPath?.doc !== doc || cachedPath.key !== key) {
      cachedPath = { doc, key, samples: motionPath(doc, target, frames) };
    }
    const { samples } = cachedPath;
    if (samples.length < 2) return null;
    const index = new Map(samples.map((s, i) => [s.frame, i]));
    const keys = motionPathKeyFrames(doc, target).flatMap((f) => {
      const i = index.get(f);
      return i === undefined ? [] : [i];
    });
    return {
      points: samples.map((s) => s.point),
      keys,
      current: index.get(Math.round(state.frame)) ?? null,
    };
  };

  /** Yol noktasının tutulma payı, ekran pikseli. */
  const PATH_HIT_PX = 7;

  /**
   * Görünen hareket yolunda `p` (sayfa koordinatı) noktasının altındaki karenin numarası. Üst
   * üste binen noktalarda (ör. duran nesne) önce geçerli kare, sonra ona en yakın anahtar, sonra
   * ona en yakın kare. Yol kapalıysa ya da nokta yoksa `null`.
   */
  const hitPathFrame = (p: Vec2, pixelSize: number): number | null => {
    if (!state.showMotionPath) return null;
    const overlay = motionPathOverlay();
    const samples = cachedPath?.samples;
    if (!overlay || !samples) return null;
    const tolerance = PATH_HIT_PX * pixelSize;
    const near = (i: number) => {
      const q = overlay.points[i];
      return q !== undefined && Math.hypot(q.x - p.x, q.y - p.y) <= tolerance;
    };
    const hits = overlay.points.flatMap((_, i) => (near(i) ? [i] : []));
    if (hits.length === 0) return null;
    const keys = new Set(overlay.keys);
    const current = Math.round(state.frame);
    const frameOf = (i: number) => samples[i]?.frame ?? 0;
    const closest = (list: number[]) =>
      list.reduce((a, b) =>
        Math.abs(frameOf(b) - current) < Math.abs(frameOf(a) - current) ? b : a,
      );
    const atCurrent = hits.find((i) => frameOf(i) === current);
    const keyHits = hits.filter((i) => keys.has(i));
    const best = atCurrent ?? (keyHits.length > 0 ? closest(keyHits) : closest(hits));
    return frameOf(best);
  };

  let pathDrag: ((p: Vec2) => void) | null = null;

  /**
   * Yol noktasını sürükleme: o karede katmanın konumu (X/Y anahtarı) ya da kemiğin açısı
   * değişir, böylece nokta imleci izler. Katman zamanı kaydırılmışsa katmanın karesine yazılır.
   */
  const beginPathDrag = (frame: number, start: Vec2): ((p: Vec2) => void) | null => {
    const target = motionPathTarget();
    const doc = viewDoc();
    if (!target) return null;
    // Aksiyonun 0. karesi dinlenme duruşudur, değiştirilmez.
    if (state.actionId !== null && frame === 0) return null;
    const keyFrame = Math.max(0, Math.round(layerTimeMap(doc, target.layerId).toLocal(frame)));
    const at = evaluate(doc, frame);
    const node = at.layers.find((l) => l.id === target.layerId);
    if (!node) return null;
    const transaction = createId("tx");
    if (target.kind === "layer") {
      // Sürükleme sayfada; katmanın konumu üst katmanın koordinatındadır.
      const own = invert(layerMatrix(node.transform));
      const parent = own ? multiply(node.matrix, own) : node.matrix;
      const inverse = invert(parent);
      if (!inverse) return null;
      const { x, y } = node.transform;
      return (p) => {
        const dx = p.x - start.x;
        const dy = p.y - start.y;
        const lx = inverse[0] * dx + inverse[2] * dy;
        const ly = inverse[1] * dx + inverse[3] * dy;
        run(
          setLayerValues(
            viewDoc(),
            target.layerId,
            { x: x + lx, y: y + ly },
            keyFrame,
            "Move on path",
            state.interpolation,
          ),
          transaction,
        );
      };
    }
    if (node.kind !== "bone") return null;
    const bone = node.bones.find((b) => b.id === target.boneId);
    if (!bone) return null;
    const m = multiply(node.matrix, bone.matrix);
    const origin = transformPoint(m, { x: 0, y: 0 });
    const tip = transformPoint(m, { x: bone.values.length, y: 0 });
    const startAngle = Math.atan2(tip.y - origin.y, tip.x - origin.x);
    // Aynalanmış (ters ölçekli) üstte açı ters yönde artar.
    const sign = m[0] * m[3] - m[1] * m[2] < 0 ? -1 : 1;
    const angle = bone.ownValues.angle;
    return (p) => {
      const now = Math.atan2(p.y - origin.y, p.x - origin.x);
      let turn = ((now - startAngle) * 180) / Math.PI;
      turn = ((((turn + 180) % 360) + 360) % 360) - 180;
      run(
        setBoneValues(
          viewDoc(),
          target.layerId,
          target.boneId,
          { angle: angle + sign * turn },
          keyFrame,
          "Turn on path",
          state.interpolation,
        ),
        transaction,
      );
    };
  };

  /** Seçili noktaları ekranda (dx, dy) kadar kaydırır; katman dönük/ölçekli olsa da. */
  /** Sürüklemenin başladığı andaki geçmiş (Esc ile iptal için). */
  let dragStart: HistoryState | null = null;
  let dragCancelled = false;

  /** Sürüklemenin eklediği tek geçmiş adımını geri alır ve aracı sıfırlar. */
  const cancelDrag = () => {
    dragCancelled = true;
    if (pathDrag) pathDrag = null;
    else activeTool().deactivate?.(ctx);
    const start = dragStart;
    const now = store.getState();
    if (start && now.doc !== start.doc && now.past.length === start.past.length + 1) {
      store.undo();
    }
    invalidate();
  };

  const nudge = (dx: number, dy: number) => {
    const inverse = invert(resolvedLayer()?.matrix ?? IDENTITY);
    const d = inverse
      ? { x: inverse[0] * dx + inverse[2] * dy, y: inverse[1] * dx + inverse[3] * dy }
      : { x: dx, y: dy };
    const drag = beginPointDrag(ctx, { x: 0, y: 0 });
    drag?.update(d);
  };

  const selectAll = (): boolean => {
    const node = activeNode();
    if (node?.type !== "vector" && node?.type !== "warp") return false;
    setSelection(layerPointIds(node));
    return true;
  };

  const deleteSelection = (): boolean => {
    const boneLayer = activeBoneLayer();
    if (boneLayer && state.selectedBoneId !== null) {
      run(deleteBone(viewDoc(), boneLayer.id, state.selectedBoneId));
      setSelectedBone(null);
      return true;
    }
    const layer = activeLayer();
    if (!layer || state.selection.size === 0) return false;
    run(deletePoints(viewDoc(), layer.id, state.selection));
    setSelection([]);
    return true;
  };

  const handleGlobalKey = (e: ToolKeyEvent): boolean => {
    const step = e.shiftKey ? NUDGE_LARGE : NUDGE;
    switch (e.key) {
      case "ArrowLeft":
        nudge(-step, 0);
        return true;
      case "ArrowRight":
        nudge(step, 0);
        return true;
      case "ArrowUp":
        nudge(0, -step);
        return true;
      case "ArrowDown":
        nudge(0, step);
        return true;
    }

    // Aşağıdakiler arayüz kendi (özelleştirilebilir) kısayollarını yönetiyorsa kapalıdır.
    if (!shortcuts) return false;
    if (e.modKey) return e.key.toLowerCase() === "a" && selectAll();
    if (e.key === "Delete" || e.key === "Backspace") return deleteSelection();
    if (e.key === "Escape") {
      setSelection([]);
      setSelectedBone(null);
      return true;
    }
    if (e.shiftKey || e.altKey) return false;
    const tool = tools.list().find((t) => t.shortcut === e.key.toLowerCase());
    if (!tool) return false;
    editor.setTool(tool.id);
    return true;
  };

  /** Seçili noktaların kol ve modlarını değiştirir (konumlara dokunmaz). */
  const updateSelectedPoints = (label: string, patch: PointPatch) => {
    const layer = activeLayer();
    if (!layer || state.selection.size === 0) return;
    const changes = new Map<Id, PointPatch>([...state.selection].map((id) => [id, patch]));
    run(updatePoints(viewDoc(), layer.id, changes, label));
  };

  const perform = (action: EditorAction) => {
    const layer = activeLayer();
    const shapeIds = new Set(layer ? selectedShapes(layer, state.selection).map((s) => s.id) : []);
    const doc = viewDoc();

    switch (action.type) {
      case "smooth":
        updateSelectedPoints("Smooth", { mode: "auto" });
        return;
      case "sharpen":
        updateSelectedPoints("Sharpen", { mode: "corner", ...ZERO_HANDLES });
        return;
      case "style": {
        const { fill, stroke, strokeWidth } = action.patch;
        // Fırça `undefined` ile kaldırılır; yamada hiç yoksa değişmez.
        const brush = "brush" in action.patch ? action.patch.brush : state.style.brush;
        const style: CurrentStyle = {
          fill: fill === undefined ? state.style.fill : fill,
          stroke: stroke === undefined ? state.style.stroke : stroke,
          strokeWidth: strokeWidth ?? state.style.strokeWidth,
          ...(brush ? { brush } : {}),
        };
        state = { ...state, style };
        if (layer && shapeIds.size > 0) {
          run(
            setShapeStyle(doc, layer.id, shapeIds, action.patch, styleFrame(), state.interpolation),
            action.transaction,
          );
        }
        setState(state);
        return;
      }
      case "order":
        if (layer && shapeIds.size > 0) {
          run(reorderShapes(doc, layer.id, shapeIds, action.direction));
        }
        return;
      case "combine":
        if (layer && shapeIds.size > 1) run(combineShapes(doc, layer.id, shapeIds));
        return;
      case "translate": {
        if (state.selection.size === 0 || (action.dx === 0 && action.dy === 0)) return;
        beginPointDrag(ctx, { x: 0, y: 0 })?.update({ x: action.dx, y: action.dy });
        return;
      }
    }
  };

  /** Warp ızgarasının noktaları ve çizgileri, dünya koordinatında. */
  const meshOverlay = (
    warp: ResolvedWarpLayer,
    hoverId: Id | null,
  ): { points: OverlayPoint[]; meshLines: Segment[] } => {
    const { cols, rows } = warp.mesh;
    const world = warp.mesh.points.map((p) => transformPoint(warp.matrix, p));
    const at = (i: number, j: number) => world[j * (cols + 1) + i];
    const meshLines: Segment[] = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const a = at(i, j);
        const right = i < cols ? at(i + 1, j) : undefined;
        const down = j < rows ? at(i, j + 1) : undefined;
        if (a && right) meshLines.push({ a, b: right });
        if (a && down) meshLines.push({ a, b: down });
      }
    }
    const points = warp.mesh.points.map((p, k): OverlayPoint => {
      const state = pointState(p.id, hoverId);
      return { ...(world[k] ?? p), state };
    });
    return { points, meshLines };
  };

  const pointState = (id: Id, hoverId: Id | null): OverlayPoint["state"] =>
    state.selection.has(id) ? "selected" : id === hoverId ? "hover" : "normal";

  /** Etkin kemik katmanının görünür kemikleri (dünya koordinatında) ve aracın önizlemesi. */
  const boneOverlay = (
    hoverBoneId: Id | null,
    preview: { origin: Vec2; tip: Vec2 } | undefined,
    tipHandle = false,
  ): OverlayBone[] => {
    const active = resolvedBoneLayer();
    const layer = active ?? resolvedRig();
    const out: OverlayBone[] = [];
    const source = layer && findLayer(viewDoc(), layer.id);
    const findBone = (id: Id) =>
      source?.type === "bone" ? source.bones.find((b) => b.id === id) : undefined;
    if (layer) {
      for (const bone of layer.bones) {
        const selected = bone.id === state.selectedBoneId;
        if (bone.hidden && !selected) continue;
        const ends = boneEnds(multiply(layer.matrix, bone.matrix), bone.values.length);
        const pin = findBone(bone.id)?.pin === true;
        // Uç tutamağı (v2.6) yalnızca Squash & stretch açık kemikte (v2.10.1).
        const squash = findBone(bone.id)?.squash !== undefined;
        out.push({
          ...ends,
          ...(pin ? { pin } : {}),
          ...(tipHandle && selected && active && !pin && squash ? { tipHandle: true } : {}),
          color: bone.color,
          state: selected
            ? "selected"
            : bone.id === hoverBoneId
              ? "hover"
              : !active
                ? "inactive"
                : "normal",
        });
      }
    }
    if (preview) out.push({ ...preview, color: "#ffffff", state: "preview" });
    return out;
  };

  /**
   * IK kısıtlı kemiklerin uçlarından hedeflerine; dönüşüm kısıtlılarda başlangıçtan kopyalanan
   * kemiğe (dünya koordinatında).
   */
  const linkOverlay = (): Segment[] => {
    const layer = resolvedBoneLayer() ?? resolvedRig();
    const source = layer && findLayer(viewDoc(), layer.id);
    if (!layer || source?.type !== "bone") return [];
    const resolved = new Map(layer.bones.map((b) => [b.id, b]));
    const out: Segment[] = [];
    for (const bone of source.bones) {
      const target = bone.constraints?.target;
      const from = resolved.get(bone.id);
      const to = target && resolved.get(target.boneId);
      if (!from || !to || bone.hidden) continue;
      const a = boneEnds(multiply(layer.matrix, from.matrix), from.values.length).tip;
      const b = boneEnds(multiply(layer.matrix, to.matrix), 0).origin;
      out.push({ a, b });
    }
    // Dönüşüm kısıtı (v2.15): kemiğin başlangıcından kopyaladığı kemiğin başlangıcına.
    for (const bone of source.bones) {
      const transform = bone.constraints?.transform;
      const from = resolved.get(bone.id);
      const to = transform && resolved.get(transform.boneId);
      if (!from || !to || bone.hidden) continue;
      const a = boneEnds(multiply(layer.matrix, from.matrix), 0).origin;
      const b = boneEnds(multiply(layer.matrix, to.matrix), 0).origin;
      if (Math.hypot(b.x - a.x, b.y - a.y) > 1e-6) out.push({ a, b });
    }
    return out;
  };

  /** Kemiklerin etki alanları (geçerli duruşta, dünya koordinatında). */
  const regionOverlay = (which: "all" | "selected" | undefined): OverlayBoneRegion[] => {
    const layer = resolvedBoneLayer() ?? resolvedRig();
    if (!layer || !which) return [];
    const bones = new Map(layer.bones.map((b) => [b.id, b]));
    const doc = viewDoc();
    const source = findLayer(doc, layer.id);
    if (source?.type !== "bone") return [];
    const out: OverlayBoneRegion[] = [];
    for (const bone of source.bones) {
      const resolved = bones.get(bone.id);
      const selected = bone.id === state.selectedBoneId;
      if (!resolved || (which === "selected" && !selected) || (bone.hidden && !selected)) continue;
      const m = multiply(layer.matrix, resolved.matrix);
      out.push({
        ...boneEnds(m, resolved.values.length),
        radius: bone.strength * Math.hypot(m[0], m[1]),
        color: bone.color,
        selected,
      });
    }
    return out;
  };

  /** Etkin vektör katmanının noktaları, seçili kemiğin ağırlığıyla (dünya koordinatında). */
  const weightOverlay = (layer: ResolvedVectorLayer): OverlayWeightPoint[] => {
    const boneId = state.selectedBoneId;
    const out: OverlayWeightPoint[] = [];
    for (const shape of layer.shapes) {
      for (const contour of shape.contours) {
        for (const p of contour.points) {
          const weight = boneId === null ? 0 : (layer.boneWeights.get(p.id)?.[boneId] ?? 0);
          out.push({ ...transformPoint(layer.matrix, p), weight });
        }
      }
    }
    return out;
  };

  const editor: Editor = {
    tools,
    getState: () => state,
    activeTool,
    perform,
    selectAll,
    deleteSelection,
    setSelection,
    setSelectedBone,
    clearSelection: () => {
      setSelection([]);
      setSelectedBone(null);
    },

    subscribe(listener) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },

    subscribeNotice(listener) {
      noticeListeners.add(listener);
      return () => noticeListeners.delete(listener);
    },

    subscribeOverlay(listener) {
      overlayListeners.add(listener);
      return () => overlayListeners.delete(listener);
    },

    setTool(id) {
      if (id === state.toolId || !tools.get(id)) return;
      activeTool().deactivate?.(ctx);
      setState({ ...state, toolId: id, editingTextId: null });
    },

    setActiveLayer(id) {
      if (id === state.activeLayerId || !findLayer(viewDoc(), id)) return;
      activeTool().deactivate?.(ctx);
      hover = null;
      // Aynı iskeletin içinde kalınıyorsa (ör. kemik seçip çizime geçmek) kemik seçili kalır.
      const bone = state.selectedBoneId;
      const selectedBoneId = bone !== null && skeletonHas(id, bone) ? bone : null;
      setState({
        ...state,
        activeLayerId: id,
        selection: new Set(),
        selectedBoneId,
        editingTextId: id === state.editingTextId ? id : null,
      });
    },

    setViewPixelSize(pixelSize) {
      viewPixelSize = pixelSize;
    },

    setEditingSymbol(id) {
      const doc = store.getState().doc;
      if (id === state.symbolId || (id !== null && !findSymbol(doc, id))) return;
      activeTool().deactivate?.(ctx);
      hover = null;
      const entering = state.symbolId === null;
      if (entering) {
        mainFrame = state.actionId === null ? state.frame : mainFrame;
        mainLayerId = state.activeLayerId;
      } else if (id !== null) {
        // Sembolün içindeki bir sembole giriliyor: dıştaki sembol saklanır (Done ona döner).
        const symbolId = state.symbolId;
        if (symbolId !== null) {
          symbolStack.push({ symbolId, frame: state.frame, activeLayerId: state.activeLayerId });
        }
      }
      if (id === null) symbolStack = [];
      const def = id === null ? undefined : findSymbol(doc, id);
      const activeLayerId = def ? (def.layers.at(-1)?.id ?? null) : mainLayerId;
      setState({
        ...state,
        actionId: null,
        symbolId: id,
        frame: id === null ? mainFrame : 0,
        activeLayerId,
        selection: new Set(),
        selectedBoneId: null,
      });
    },

    exitSymbol() {
      if (state.symbolId === null) return;
      const doc = store.getState().doc;
      symbolStack = symbolStack.filter((s) => findSymbol(doc, s.symbolId));
      const outer = symbolStack.pop();
      if (!outer) {
        editor.setEditingSymbol(null);
        return;
      }
      activeTool().deactivate?.(ctx);
      hover = null;
      setState({
        ...state,
        symbolId: outer.symbolId,
        frame: outer.frame,
        activeLayerId: outer.activeLayerId,
        selection: new Set(),
        selectedBoneId: null,
      });
    },

    symbolTrail: () => symbolStack.map((s) => s.symbolId),

    setEditingAction(id) {
      const doc = store.getState().doc;
      if (state.symbolId !== null) return;
      if (id === state.actionId || (id !== null && !findAction(doc, id))) return;
      activeTool().deactivate?.(ctx);
      hover = null;
      if (state.actionId === null) mainFrame = state.frame;
      // Aksiyon 1. karesinden açılır (0. kare dinlenme duruşu, düzenlenemez).
      const frame = id === null ? mainFrame : 1;
      setState({ ...state, actionId: id, frame });
    },

    document: viewDoc,

    execute: run,

    setFrame(frame) {
      const last = Math.max(0, viewDoc().meta.duration - 1);
      const next = Math.min(last, Math.max(0, Math.round(frame)));
      if (next === state.frame) return;
      hover = null;
      setState({ ...state, frame: next });
    },

    setInterpolation(id) {
      if (id !== state.interpolation) setState({ ...state, interpolation: id });
    },

    setGrid(grid) {
      const g = state.grid;
      if (grid.size !== g.size || grid.show !== g.show || grid.snap !== g.snap) {
        setState({ ...state, grid });
      }
    },

    setShowMotionPath(show) {
      if (show !== state.showMotionPath) setState({ ...state, showMotionPath: show });
    },

    motionPathTarget,

    setShowAllPoints(show) {
      if (show !== state.showAllPoints) setState({ ...state, showAllPoints: show });
    },

    setFillGap(gap) {
      if (FILL_GAPS.includes(gap) && gap !== state.fillGap) setState({ ...state, fillGap: gap });
    },

    setPen(pen) {
      if (!PRESSURE_CURVES.includes(pen.pressure)) return;
      const smoothing = Number.isFinite(pen.smoothing)
        ? Math.min(1, Math.max(0, pen.smoothing))
        : state.pen.smoothing;
      const next = { pressure: pen.pressure, tilt: pen.tilt === true, smoothing };
      const current = state.pen;
      if (
        next.pressure === current.pressure &&
        next.tilt === current.tilt &&
        next.smoothing === current.smoothing
      ) {
        return;
      }
      setState({ ...state, pen: next });
    },

    editText,

    setLiquifyMode(mode) {
      if (!LIQUIFY_MODES.includes(mode) || mode === state.liquifyMode) return;
      setState({ ...state, liquifyMode: mode });
    },

    setLassoShape(shape) {
      if (!LASSO_SHAPES.includes(shape) || shape === state.lassoShape) return;
      activeTool().deactivate?.(ctx);
      setState({ ...state, lassoShape: shape });
      invalidate();
    },

    setPolygonSides(sides) {
      const n = Math.min(MAX_POLYGON_SIDES, Math.max(MIN_POLYGON_SIDES, Math.round(sides)));
      if (Number.isFinite(n) && n !== state.polygonSides) setState({ ...state, polygonSides: n });
    },

    getScene: scene,

    pointerDown(worldEvent) {
      viewPixelSize = worldEvent.pixelSize;
      const e = localize(worldEvent);
      pointerDown = true;
      dragCancelled = false;
      dragStart = store.getState();
      setHover(null);
      // Görünen hareket yolunun bir noktası tutulduysa hangi araç seçili olursa olsun yol
      // düzenlenir; araç bu sürüklemeyi görmez.
      const frame = hitPathFrame(worldEvent.point, worldEvent.pixelSize);
      pathDrag = frame === null ? null : beginPathDrag(frame, worldEvent.point);
      if (pathDrag) return;
      activeTool().pointerDown?.(e, ctx);
    },

    pointerMove(worldEvent) {
      // Esc ile iptal edilen sürüklemenin kalanı yok sayılır.
      if (pointerDown && dragCancelled) return;
      if (pathDrag) {
        pathDrag(worldEvent.point);
        return;
      }
      const e = localize(worldEvent);
      activeTool().pointerMove?.(e, ctx);
      if (!pointerDown) setHover(ctx.hitTest(e));
    },

    pointerUp(worldEvent) {
      // Sürükleme sırasında katman dönüşmüş olabilir; olay bırakma anındaki matrisle çevrilir.
      const e = localize(worldEvent);
      pointerDown = false;
      dragStart = null;
      if (pathDrag) {
        pathDrag = null;
        return;
      }
      if (dragCancelled) {
        dragCancelled = false;
        setHover(ctx.hitTest(e));
        return;
      }
      activeTool().pointerUp?.(e, ctx);
      setHover(ctx.hitTest(e));
    },

    pointerLeave() {
      setHover(null);
      activeTool().pointerLeave?.(ctx);
    },

    keyDown(e) {
      if (activeTool().keyDown?.(e, ctx) === true) return true;
      // Sürüklerken Esc: sürükleme iptal, belge sürükleme öncesine döner (aracın kendi iptali
      // yoksa). Seçim değişmez.
      if (e.key === "Escape" && pointerDown && !dragCancelled) {
        cancelDrag();
        return true;
      }
      return handleGlobalKey(e);
    },

    getOverlay() {
      const overlay = toolOverlayWithPoints();
      const withGrid = state.grid.show ? { ...overlay, grid: state.grid.size } : overlay;
      const path = state.showMotionPath ? motionPathOverlay() : null;
      return path ? { ...withGrid, motionPath: path } : withGrid;
    },

    dispose() {
      unsubscribeStore();
      stateListeners.clear();
      overlayListeners.clear();
      noticeListeners.clear();
    },
  };

  /** Editör katmanı: aracın çizimleri, noktalar, kemikler (ızgara hariç). */
  function toolOverlayWithPoints(): Overlay {
    const tool = activeTool();
    const toolOverlay = activeNode() ? (tool.overlay?.(ctx) ?? {}) : {};
    const layerBox = toolOverlay.layerBox ?? null;
    const bones = boneOverlay(
      toolOverlay.hoverBoneId ?? null,
      toolOverlay.previewBone,
      toolOverlay.boneTipHandle === true,
    );
    const boneRegions = regionOverlay(toolOverlay.boneRegions);
    const boneLinks = linkOverlay();
    const brush = toolOverlay.brush ?? null;
    const paintStroke = toolOverlay.paintStroke ?? null;
    const warp = resolvedWarpLayer();
    if (warp) {
      const { points, meshLines } = meshOverlay(warp, toolOverlay.hoverMeshPointId ?? null);
      const { selectionRect } = toolOverlay;
      return {
        ...EMPTY_OVERLAY,
        points: tool.showsPoints === false ? [] : points,
        meshLines,
        selectionPolygon: selectionRect ? rectCorners(selectionRect) : null,
        layerBox,
        bones,
        boneLinks,
        brush,
      };
    }
    const layer = resolvedLayer();
    // Esnek bağlı resmin ızgarası (v2.14): Paint Weights noktaları ağırlığa göre renklendirir.
    const image = toolOverlay.showWeights ? resolvedBentImage() : null;
    if (!layer && image?.mesh && image.boneWeights) {
      const boneId = state.selectedBoneId;
      const weights = image.boneWeights;
      return {
        ...EMPTY_OVERLAY,
        weightPoints: image.mesh.points.map((p, k) => ({
          ...transformPoint(image.matrix, p),
          weight: boneId === null ? 0 : (weights[k]?.[boneId] ?? 0),
        })),
        layerBox,
        bones,
        boneRegions,
        boneLinks,
        brush,
      };
    }
    if (!layer) {
      // Metin/not katmanının seçim çerçevesi (katman koordinatında) o katmanın matrisiyle çizilir.
      const node = activeNode();
      const box = toolOverlay.selectionRect;
      const m = node && box ? resolvedNode(node.id)?.matrix : undefined;
      const selectionPolygon = box && m ? rectCorners(box).map((p) => transformPoint(m, p)) : null;
      return {
        ...EMPTY_OVERLAY,
        selectionPolygon,
        layerBox,
        bones,
        boneRegions,
        boneLinks,
        brush,
        paintStroke,
      };
    }
    const weightPoints = toolOverlay.showWeights ? weightOverlay(layer) : [];

    // Araçlar katman koordinatında çalışır; çizim için her şey dünyaya çevrilir.
    const m = layer.matrix;
    const world = (p: Vec2) => transformPoint(m, p);
    const hoverPointId = hover?.kind === "point" ? hover.pointId : null;
    const points: OverlayPoint[] = [];
    const highlightedCurves: Cubic[] = [];

    // Noktalar yalnızca seçili ya da üzerine gelinen şekillerde (v2.23): çok şekilli çizimde
    // nokta kalabalığı çizimi örtmesin. View → Show All Points hepsini gösterir.
    const hoverShapeId = hover && "shapeId" in hover ? hover.shapeId : null;
    const showPointsOf = (shape: (typeof layer.shapes)[number]) =>
      state.showAllPoints ||
      shape.id === hoverShapeId ||
      shape.contours.some((c) => c.points.some((p) => state.selection.has(p.id)));

    for (const shape of layer.shapes) {
      const shapePoints = showPointsOf(shape);
      for (const contour of shape.contours) {
        if (tool.showsPoints !== false && shapePoints) {
          for (const p of contour.points) {
            const pointState = state.selection.has(p.id)
              ? "selected"
              : p.id === hoverPointId
                ? "hover"
                : "normal";
            points.push({ ...world(p), state: pointState });
          }
        }
        if (hover?.kind === "segment" && hover.contourId === contour.id) {
          const ends = segmentEnds(contour, hover.index);
          if (ends) {
            const [p0, p1, p2, p3] = segmentCubic(ends.a, ends.b);
            highlightedCurves.push([world(p0), world(p1), world(p2), world(p3)]);
          }
        }
      }
    }

    const { previewLine, previewPolyline, selectionRect, handles } = toolOverlay;
    return {
      points,
      handles: (handles ?? []).map((h) => ({ ...h, anchor: world(h.anchor), tip: world(h.tip) })),
      highlightedCurves,
      previewLine: previewLine ? { a: world(previewLine.a), b: world(previewLine.b) } : null,
      previewPolyline: previewPolyline ? previewPolyline.map(world) : null,
      selectionPolygon: selectionRect ? rectCorners(selectionRect).map(world) : null,
      layerBox,
      bones,
      boneRegions,
      boneLinks,
      weightPoints,
      brush,
      meshLines: [],
      grid: null,
    };
  }

  return editor;
}
