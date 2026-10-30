import {
  combineShapes,
  createId,
  DEFAULT_STYLE,
  deletePoints,
  EMPTY_OVERLAY,
  evaluate,
  findLayer,
  hitTestLayer,
  reorderShapes,
  segmentCubic,
  segmentEnds,
  setShapeStyle,
  updatePoints,
  ZERO_HANDLES,
  type DocumentStore,
  type HitResult,
  type Id,
  type KareDocument,
  type OrderDirection,
  type Overlay,
  type OverlayPoint,
  type PathPoint,
  type ResolvedLayer,
  type ResolvedScene,
  type ShapeStyle,
  type VectorLayer,
} from "@kare/core";
import type { Cubic } from "@kare/geometry";
import { allPointIds, beginPointDrag, selectedShapes } from "./points";
import type { ToolRegistry } from "./registry";
import type { CurrentStyle, Tool, ToolContext, ToolKeyEvent, ToolPointerEvent } from "./tool";

/** Tıklama toleransı, ekran pikseli cinsinden (zoom'dan bağımsız). */
export const HIT_RADIUS_PX = 6;
export const NUDGE = 1;
export const NUDGE_LARGE = 10;

export const DEFAULT_CURRENT_STYLE: CurrentStyle = {
  fill: "#ffc83d",
  stroke: DEFAULT_STYLE.stroke,
  strokeWidth: DEFAULT_STYLE.strokeWidth,
};

/** Dokümana ait olmayan, kaydedilmeyen editör durumu. */
export interface EditorState {
  readonly toolId: string;
  readonly activeLayerId: Id | null;
  readonly selection: ReadonlySet<Id>;
  /** Yeni şekillerin ve boya kovasının renkleri. Seçili şeklin renkleri dokümandadır. */
  readonly style: CurrentStyle;
}

/** Arayüzün (panel, menü) seçime uyguladığı işlemler. */
export type EditorAction =
  /** Seçili noktaları otomatik yumuşat. */
  | { readonly type: "smooth" }
  /** Seçili noktaları kolsuz keskin köşe yap. */
  | { readonly type: "sharpen" }
  /** Geçerli stili değiştir ve seçili şekillere uygula. */
  | { readonly type: "style"; readonly patch: Partial<ShapeStyle> }
  | { readonly type: "order"; readonly direction: OrderDirection }
  /** Seçili şekilleri tek şekilde birleştir (iç içe olanlar delik olur). */
  | { readonly type: "combine" };

export interface Editor {
  readonly tools: ToolRegistry;
  getState(): EditorState;
  activeTool(): Tool;
  /** Durum (araç, seçim, renk) değişince çağrılır; arayüz için. */
  subscribe(listener: () => void): () => void;
  /** Yalnızca yeniden çizim gerektiğinde çağrılır (vurgu, önizleme çizgisi...). */
  subscribeOverlay(listener: () => void): () => void;
  setTool(id: string): void;
  pointerDown(e: ToolPointerEvent): void;
  pointerMove(e: ToolPointerEvent): void;
  pointerUp(e: ToolPointerEvent): void;
  pointerLeave(): void;
  /** Tuşu işlediyse `true` döner (çağıran tarayıcı varsayılanını engellemeli). */
  keyDown(e: ToolKeyEvent): boolean;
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
  if (!hit || hit.kind === "fill") return "";
  return hit.kind === "point" ? `p:${hit.pointId}` : `s:${hit.contourId}:${hit.index}`;
}

function editableVectorLayer(doc: KareDocument, id: Id | null): VectorLayer | null {
  const layer = id === null ? undefined : findLayer(doc, id);
  return layer && layer.type === "vector" && layer.visible && !layer.locked ? layer : null;
}

/**
 * Araçları, seçimi ve işaretçi/klavye olaylarını yöneten, tarayıcıdan bağımsız editör.
 * Arayüz olayları buraya soyut olay olarak iletir; editör de dokümanı yalnızca
 * `DocumentStore` üzerinden komutlarla değiştirir.
 */
export function createEditor(store: DocumentStore, tools: ToolRegistry): Editor {
  const firstTool = tools.list()[0];
  if (!firstTool) throw new Error("En az bir araç kayıtlı olmalı");

  let state: EditorState = {
    toolId: firstTool.id,
    activeLayerId: store.getState().doc.layers[0]?.id ?? null,
    selection: new Set(),
    style: DEFAULT_CURRENT_STYLE,
  };
  let hover: HitResult | null = null;
  let pointerDown = false;
  let cachedScene: { doc: KareDocument; scene: ResolvedScene } | null = null;

  const stateListeners = new Set<() => void>();
  const overlayListeners = new Set<() => void>();

  const invalidate = () => {
    for (const listener of overlayListeners) listener();
  };

  const setState = (next: EditorState) => {
    state = next;
    for (const listener of stateListeners) listener();
    invalidate();
  };

  const activeTool = (): Tool => tools.get(state.toolId) ?? firstTool;

  const scene = (): ResolvedScene => {
    const doc = store.getState().doc;
    if (cachedScene?.doc !== doc) cachedScene = { doc, scene: evaluate(doc, 0) };
    return cachedScene.scene;
  };

  const activeLayer = () => editableVectorLayer(store.getState().doc, state.activeLayerId);

  const resolvedLayer = (): ResolvedLayer | null => {
    const layer = activeLayer();
    return (layer && scene().layers.find((l) => l.id === layer.id)) ?? null;
  };

  const setSelection = (ids: Iterable<Id>) => {
    const selection = new Set(ids);
    if (!sameSet(selection, state.selection)) setState({ ...state, selection });
  };

  const tolerance = (e: ToolPointerEvent) => HIT_RADIUS_PX * e.pixelSize;

  const ctx: ToolContext = {
    doc: () => store.getState().doc,
    scene,
    activeLayer,
    resolvedLayer,
    selection: () => state.selection,
    setSelection,
    currentStyle: () => state.style,
    setCurrentStyle: (patch) => setState({ ...state, style: { ...state.style, ...patch } }),
    execute: (command, transaction) => store.execute(command, transaction),
    hitTest(e, options) {
      const layer = resolvedLayer();
      return layer ? hitTestLayer(layer, e.point, tolerance(e), options) : null;
    },
    tolerance,
    beginTransaction: () => createId("tx"),
    invalidate,
  };

  // Undo/redo gibi değişikliklerden sonra artık var olmayan noktaları seçimden çıkar.
  const unsubscribeStore = store.subscribe(() => {
    const doc = store.getState().doc;
    if (state.activeLayerId === null || !findLayer(doc, state.activeLayerId)) {
      state = { ...state, activeLayerId: doc.layers[0]?.id ?? null };
    }
    const layer = activeLayer();
    const existing = new Set(layer ? allPointIds(layer) : []);
    hover = null;
    const pruned = [...state.selection].filter((id) => existing.has(id));
    if (pruned.length !== state.selection.size) setSelection(pruned);
    else invalidate();
  });

  const setHover = (next: HitResult | null) => {
    if (hitKey(next) === hitKey(hover)) return;
    hover = next;
    invalidate();
  };

  const nudge = (dx: number, dy: number) => {
    const drag = beginPointDrag(ctx, { x: 0, y: 0 });
    drag?.update({ x: dx, y: dy });
  };

  const handleGlobalKey = (e: ToolKeyEvent): boolean => {
    const layer = activeLayer();
    if (e.modKey) {
      if (e.key.toLowerCase() === "a" && layer) {
        setSelection(allPointIds(layer));
        return true;
      }
      return false;
    }

    const step = e.shiftKey ? NUDGE_LARGE : NUDGE;
    switch (e.key) {
      case "Delete":
      case "Backspace":
        if (!layer || state.selection.size === 0) return false;
        store.execute(deletePoints(store.getState().doc, layer.id, state.selection));
        setSelection([]);
        return true;
      case "Escape":
        setSelection([]);
        return true;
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

    if (e.shiftKey || e.altKey) return false;
    const tool = tools.list().find((t) => t.shortcut === e.key.toLowerCase());
    if (!tool) return false;
    editor.setTool(tool.id);
    return true;
  };

  /** Seçili noktaları dönüştüren komut; değişen yoksa hiçbir şey yapmaz. */
  const updateSelectedPoints = (label: string, edit: (p: PathPoint) => PathPoint) => {
    const layer = activeLayer();
    if (!layer || state.selection.size === 0) return;
    const changes = new Map<Id, PathPoint>();
    for (const shape of layer.shapes) {
      for (const contour of shape.contours) {
        for (const p of contour.points) if (state.selection.has(p.id)) changes.set(p.id, edit(p));
      }
    }
    store.execute(updatePoints(store.getState().doc, layer.id, changes, label));
  };

  const perform = (action: EditorAction) => {
    const layer = activeLayer();
    const shapeIds = new Set(layer ? selectedShapes(layer, state.selection).map((s) => s.id) : []);
    const doc = store.getState().doc;

    switch (action.type) {
      case "smooth":
        updateSelectedPoints("Yumuşat", (p) => ({ ...p, mode: "auto" }));
        return;
      case "sharpen":
        updateSelectedPoints("Keskinleştir", (p) => ({ ...p, mode: "corner", ...ZERO_HANDLES }));
        return;
      case "style": {
        const { fill, stroke, strokeWidth } = action.patch;
        const style: CurrentStyle = {
          fill: fill === undefined ? state.style.fill : fill,
          stroke: stroke === undefined ? state.style.stroke : stroke,
          strokeWidth: strokeWidth ?? state.style.strokeWidth,
        };
        state = { ...state, style };
        if (layer && shapeIds.size > 0) {
          store.execute(setShapeStyle(doc, layer.id, shapeIds, action.patch));
        }
        setState(state);
        return;
      }
      case "order":
        if (layer && shapeIds.size > 0) {
          store.execute(reorderShapes(doc, layer.id, shapeIds, action.direction));
        }
        return;
      case "combine":
        if (layer && shapeIds.size > 1) store.execute(combineShapes(doc, layer.id, shapeIds));
        return;
    }
  };

  const editor: Editor = {
    tools,
    getState: () => state,
    activeTool,
    perform,

    subscribe(listener) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },

    subscribeOverlay(listener) {
      overlayListeners.add(listener);
      return () => overlayListeners.delete(listener);
    },

    setTool(id) {
      if (id === state.toolId || !tools.get(id)) return;
      activeTool().deactivate?.(ctx);
      setState({ ...state, toolId: id });
    },

    pointerDown(e) {
      pointerDown = true;
      setHover(null);
      activeTool().pointerDown?.(e, ctx);
    },

    pointerMove(e) {
      activeTool().pointerMove?.(e, ctx);
      if (!pointerDown) setHover(ctx.hitTest(e));
    },

    pointerUp(e) {
      pointerDown = false;
      activeTool().pointerUp?.(e, ctx);
      setHover(ctx.hitTest(e));
    },

    pointerLeave() {
      setHover(null);
      activeTool().pointerLeave?.(ctx);
    },

    keyDown(e) {
      return activeTool().keyDown?.(e, ctx) === true || handleGlobalKey(e);
    },

    getOverlay() {
      const layer = resolvedLayer();
      if (!layer) return EMPTY_OVERLAY;

      const hoverPointId = hover?.kind === "point" ? hover.pointId : null;
      const points: OverlayPoint[] = [];
      const highlightedCurves: Cubic[] = [];

      for (const shape of layer.shapes) {
        for (const contour of shape.contours) {
          for (const p of contour.points) {
            const pointState = state.selection.has(p.id)
              ? "selected"
              : p.id === hoverPointId
                ? "hover"
                : "normal";
            points.push({ x: p.x, y: p.y, state: pointState });
          }
          if (hover?.kind === "segment" && hover.contourId === contour.id) {
            const ends = segmentEnds(contour, hover.index);
            if (ends) highlightedCurves.push(segmentCubic(ends.a, ends.b));
          }
        }
      }

      const toolOverlay = activeTool().overlay?.(ctx) ?? {};
      return {
        points,
        handles: toolOverlay.handles ?? [],
        highlightedCurves,
        previewLine: toolOverlay.previewLine ?? null,
        selectionRect: toolOverlay.selectionRect ?? null,
      };
    },

    dispose() {
      unsubscribeStore();
      stateListeners.clear();
      overlayListeners.clear();
    },
  };

  return editor;
}
