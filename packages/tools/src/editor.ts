import {
  actionView,
  setPerspective,
  commitActionView,
  findAction,
  withAutoPivot,
  layerKeyFrame,
  type Command,
  createId,
  rigOf,
  layerMatrix,
  EMPTY_OVERLAY,
  evaluate,
  commitSymbolView,
  findLayer,
  findSymbol,
  paintRaster,
  symbolDocument,
  rasterDrawingAt,
  hitTestLayer,
  layersAt,
  isLayerEditable,
  matrixScale,
  segmentCubic,
  segmentEnds,
  type DocumentStore,
  type HistoryState,
  type HitResult,
  type Id,
  type KareDocument,
  type Layer,
  type BoneLayer,
  type Overlay,
  type OverlayPoint,
  type ResolvedBoneLayer,
  type ResolvedWarpLayer,
  type WarpLayer,
  layerPointIds,
  type ResolvedLayer,
  type ResolvedScene,
  type ResolvedVectorLayer,
  type ResolvedImageLayer,
  type StrokeBrush,
  type VectorLayer,
  clampFrame,
  lastFrame,
} from "@kare/core";
import {
  IDENTITY,
  invert,
  multiply,
  rectCorners,
  transformPoint,
  type Cubic,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";

import { hitBone } from "./bones";
import type { ToolRegistry } from "./registry";
import type { EditorPointerEvent, Tool, ToolContext, ToolPointerEvent } from "./tool";
import {
  applyPressureCurve,
  DEFAULT_PEN,
  DEFAULT_RASTER_SIZES,
  DEFAULT_TOOL_SIZES,
  LASSO_SHAPES,
  LIQUIFY_MODES,
  MAX_RASTER_SIZE,
  MIN_RASTER_SIZE,
  PRESSURE_CURVES,
  stepToolSize,
  TOOL_SIZES,
  type ToolSizeId,
  type OwnBrushToolId,
  type RasterBrushToolId,
} from "./tool";
import {
  HIT_RADIUS_PX,
  DEFAULT_CURRENT_STYLE,
  DEFAULT_GRID,
  DEFAULT_PERSPECTIVE,
  DEFAULT_SIMPLIFY_STRENGTH,
  type EditorState,
  FILL_GAPS,
  FILL_GAP_PX,
  MIN_POLYGON_SIDES,
  MAX_POLYGON_SIDES,
  type Editor,
  type EditorOptions,
  NEW_KEY_INTERPOLATION,
} from "./editor-types";
import { createOverlays } from "./editor-overlays";
import { createMotionPath } from "./editor-motion-path";
import { createPerspective } from "./editor-perspective";
import { hitPointIds } from "./points";
import { createSelectionOps } from "./editor-selection";

/** Etkin katmanı iskelet olması gereken araçlar. */
const BONE_TOOLS: ReadonlySet<string> = new Set([
  "add-bone",
  "manipulate-bones",
  "translate-bone",
  "scale-bone",
  "bone-strength",
]);

export {
  HIT_RADIUS_PX,
  NUDGE,
  NUDGE_LARGE,
  DEFAULT_CURRENT_STYLE,
  DEFAULT_GRID,
  DEFAULT_PERSPECTIVE,
  FILL_GAPS,
  FILL_GAP_PX,
  MIN_POLYGON_SIDES,
  MAX_POLYGON_SIDES,
  NEW_KEY_INTERPOLATION,
} from "./editor-types";
export type {
  GridSettings,
  PerspectiveSettings,
  EditorState,
  FillGap,
  CanvasPick,
  EditorAction,
  Editor,
  EditorOptions,
} from "./editor-types";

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
    perspective: DEFAULT_PERSPECTIVE,
    polygonSides: 5,
    lassoShape: "freehand",
    liquifyMode: "push",
    editingTextId: null,
    fillGap: "small",
    smudgeStrength: 0.6,
    simplifyStrength: DEFAULT_SIMPLIFY_STRENGTH,
    simplified: null,
    rasterSizes: DEFAULT_RASTER_SIZES,
    toolSizes: DEFAULT_TOOL_SIZES,
    rasterBrushes: {},
    showMotionPath: false,
    showAllPoints: false,
    pen: DEFAULT_PEN,
  };
  /** Aksiyon düzenlemeye girmeden önceki ana animasyon karesi. */
  let mainFrame = 0;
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

  /** Süren raster boyaması; sonraki iz bunu bekler. */
  let rasterQueue: Promise<void> | null = null;

  const setRasterSize = (tool: RasterBrushToolId, size: number) => {
    if (!Number.isFinite(size)) return;
    // Küçük boylarda yarım piksel, büyüklerde tam sayı: alan okunaklı kalır.
    const clamped = Math.min(MAX_RASTER_SIZE, Math.max(MIN_RASTER_SIZE, size));
    const next = clamped < 10 ? Math.round(clamped * 2) / 2 : Math.round(clamped);
    if (next === state.rasterSizes[tool]) return;
    setState({ ...state, rasterSizes: { ...state.rasterSizes, [tool]: next } });
  };

  const setToolSize = (tool: ToolSizeId, size: number) => {
    if (!Number.isFinite(size)) return;
    const { min, max, soft } = TOOL_SIZES[tool];
    const next = Math.round(soft && size <= 0 ? 0 : Math.min(max, Math.max(min, size)));
    if (next === state.toolSizes[tool]) return;
    setState({ ...state, toolSizes: { ...state.toolSizes, [tool]: next } });
  };

  const setSimplifyStrength = (strength: number) => {
    if (!Number.isFinite(strength)) return;
    const next = Math.round(Math.min(100, Math.max(0, strength)));
    if (next === state.simplifyStrength) return;
    setState({ ...state, simplifyStrength: next });
    activeTool().settingsChanged?.(ctx);
  };

  const setRasterBrush = (tool: OwnBrushToolId, brush: StrokeBrush | null | undefined) => {
    const rest = Object.entries(state.rasterBrushes).filter(([key]) => key !== tool);
    const rasterBrushes = Object.fromEntries(
      brush === undefined ? rest : [...rest, [tool, brush]],
    ) as EditorState["rasterBrushes"];
    setState({ ...state, rasterBrushes });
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
    selectDrawingAt(e) {
      const doc = viewDoc();
      const tolerance = HIT_RADIUS_PX * e.worldPixelSize;
      const id = layersAt(doc, scene(), e.worldPoint, tolerance).find((l) =>
        isLayerEditable(doc, l),
      );
      if (id === undefined || id === state.activeLayerId) return false;
      editor.setActiveLayer(id);
      const layer = activeLayer();
      const hit =
        layer && ctx.hitTest(localize({ ...e, point: e.worldPoint, pixelSize: e.worldPixelSize }));
      if (layer && hit) setSelection(hitPointIds(layer, { ...hit, kind: "fill" } as HitResult));
      return true;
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
    smudgeStrength: () => state.smudgeStrength,
    toolSize: (tool) => state.toolSizes[tool],
    stepToolSize: (tool, key) => {
      const next = stepToolSize(tool, state.toolSizes[tool], key);
      if (next !== null) setToolSize(tool, next);
      return next !== null;
    },
    simplifyStrength: () => state.simplifyStrength,
    setSimplifyStrength,
    setSimplified: (counts) => {
      if (counts === null && state.simplified === null) return;
      setState({ ...state, simplified: counts && { ...counts, doc: viewDoc() } });
    },
    rasterSize: (tool) => state.rasterSizes[tool],
    rasterBrush: (tool) => state.rasterBrushes[tool],
    setRasterSize,
    pen: () => state.pen,
    notify: (text) => {
      for (const listener of noticeListeners) listener(text);
    },
    perspective: () =>
      state.symbolId === null ? (store.getState().doc.perspective ?? null) : undefined,
    setPerspective: (guide, label, transaction) => {
      if (state.symbolId !== null) return;
      store.execute(setPerspective(store.getState().doc, guide, label), transaction);
    },
    paintRaster: (layerId, edit) => {
      const notify = (text: string) => {
        for (const listener of noticeListeners) listener(text);
      };
      if (!rasterPainter) {
        notify("Raster painting is not available here.");
        return Promise.resolve();
      }
      // Kare iz bırakılınca belirlenir. Boyama sırayla yapılır: hızlı çizilen ikinci iz, birincinin
      // sonucunun üstüne basılır (yoksa birinci kaybolurdu).
      const frame = keyFrame();
      const paint = async () => {
        const doc = viewDoc();
        const layer = findLayer(doc, layerId);
        if (layer?.type !== "raster") return;
        const drawingId = rasterDrawingAt(doc, layerId, frame);
        const src = layer.drawings.find((d) => d.id === drawingId)?.src ?? "";
        const label = "kind" in edit ? "Fill" : edit.erase ? "Erase pixels" : "Paint";
        await rasterPainter(src, layer.width, layer.height, edit).then(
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
      };
      const done = rasterQueue ? rasterQueue.then(paint) : paint();
      const settled = done
        .catch(() => undefined)
        .finally(() => {
          if (rasterQueue === settled) rasterQueue = null;
        });
      rasterQueue = settled;
      return settled;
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
    // Kareler 0 (kurulum) ..süre (v2.27).
    const last = lastFrame(doc.meta);
    if (state.frame > last) state = { ...state, frame: last };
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

  /** Editörün güncel durumu (kaplama çiziciler her çağrıda okur). */
  const getState = () => state;
  /** Durumu bildirmeden değiştirir (ardından `setState` ile duyurulur). */
  const replaceState = (next: EditorState) => {
    state = next;
  };
  let pathDrag: ((p: Vec2) => void) | null = null;

  const setHover = (next: HitResult | null) => {
    if (hitKey(next) === hitKey(hover)) return;
    hover = next;
    invalidate();
  };

  const { motionPathTarget, motionPathOverlay, hitPathFrame, beginPathDrag } = createMotionPath({
    activeNode,
    getState,
    viewDoc,
    run,
  });
  const perspective = createPerspective({
    getState,
    mainDoc: () => store.getState().doc,
    page: () => scene(),
    activeTool,
  });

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

  const { selectAll, deleteSelection, handleGlobalKey, perform } = createSelectionOps({
    resolvedLayer,
    ctx,
    activeNode,
    setSelection,
    activeBoneLayer,
    getState,
    run,
    viewDoc,
    setSelectedBone,
    activeLayer,
    shortcuts,
    tools,
    setTool: (id: string) => editor.setTool(id),
    replaceState,
    styleFrame,
    setState,
  });

  /** Warp ızgarasının noktaları ve çizgileri, dünya koordinatında. */
  const { meshOverlay, boneOverlay, linkOverlay, regionOverlay, weightOverlay } = createOverlays({
    getState,
    resolvedBoneLayer,
    resolvedRig,
    viewDoc,
  });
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
      // İskeletin içindeki çizim etkinken kemik aracı seçilirse iskelet etkin olur (ADR 0085):
      // kemik araçları yalnızca kemik katmanında çalışır.
      const doc = viewDoc();
      const active = state.activeLayerId;
      const layer = active === null ? undefined : findLayer(doc, active);
      const rig = BONE_TOOLS.has(id) && layer?.type !== "bone" && layer && rigOf(doc, layer.id);
      setState({
        ...state,
        toolId: id,
        editingTextId: null,
        ...(rig ? { activeLayerId: rig.id, selection: new Set<Id>() } : {}),
      });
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
      const next = clampFrame(viewDoc().meta, frame);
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

    setPerspectiveSettings(settings) {
      const p = state.perspective;
      if (settings.show !== p.show || settings.snap !== p.snap) {
        setState({ ...state, perspective: settings });
        invalidate();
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

    setRasterSize,
    setToolSize,
    setSimplifyStrength,
    setRasterBrush,

    setSmudgeStrength(strength) {
      if (!Number.isFinite(strength)) return;
      const next = Math.min(1, Math.max(0, strength));
      if (next !== state.smudgeStrength) setState({ ...state, smudgeStrength: next });
    },

    setPen(pen) {
      if (!PRESSURE_CURVES.includes(pen.pressure)) return;
      const smoothing = Number.isFinite(pen.smoothing)
        ? Math.min(1, Math.max(0, pen.smoothing))
        : state.pen.smoothing;
      const next = {
        pressure: pen.pressure,
        tilt: pen.tilt === true,
        smoothing,
        fade: pen.fade !== false,
      };
      const current = state.pen;
      if (
        next.pressure === current.pressure &&
        next.tilt === current.tilt &&
        next.smoothing === current.smoothing &&
        next.fade === current.fade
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

    pick(worldEvent) {
      const e = localize(worldEvent);
      const { point, pixelSize } = worldEvent;
      return {
        point,
        hit: ctx.hitTest(e),
        boneId: activeNode()?.type === "bone" ? (hitBone(ctx, e)?.boneId ?? null) : null,
        layers: layersAt(viewDoc(), scene(), point, HIT_RADIUS_PX * pixelSize),
        pathFrame: hitPathFrame(point, pixelSize),
      };
    },

    pointerDown(worldEvent) {
      viewPixelSize = worldEvent.pixelSize;
      perspective.begin(worldEvent);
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
      const constrained = pointerDown ? perspective.move(worldEvent) : worldEvent;
      if (!constrained) return;
      const e = localize(constrained);
      activeTool().pointerMove?.(e, ctx);
      if (!pointerDown) setHover(ctx.hitTest(e));
    },

    pointerUp(worldEvent) {
      // Sürükleme sırasında katman dönüşmüş olabilir; olay bırakma anındaki matrisle çevrilir.
      const e = localize(perspective.end(worldEvent));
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
      const withPath = path ? { ...withGrid, motionPath: path } : withGrid;
      const tool = activeTool();
      const hot = tool.editsPerspective ? (tool.overlay?.(ctx).perspectiveHot ?? null) : null;
      const guide = perspective.overlay(hot);
      return guide ? { ...withPath, perspective: guide } : withPath;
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
    const bones = boneOverlay(toolOverlay.hoverBoneId ?? null, toolOverlay.previewBone);
    const boneRegions = regionOverlay(toolOverlay.boneRegions);
    const boneLinks = linkOverlay();
    const brush = toolOverlay.brush ?? null;
    const paintStroke = toolOverlay.paintStroke ?? null;
    const pendingStrokes = toolOverlay.pendingStrokes ?? [];
    const warp = resolvedWarpLayer();
    if (warp) {
      const { points, meshLines } = meshOverlay(warp, toolOverlay.hoverMeshPointId ?? null);
      const { selectionRect } = toolOverlay;
      return {
        ...EMPTY_OVERLAY,
        points: tool.showsPoints === false ? [] : points,
        meshLines,
        previewLine: toolOverlay.meshPreview ?? null,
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
        pendingStrokes,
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
      paintStroke,
      meshLines: [],
      grid: null,
    };
  }

  return editor;
}
