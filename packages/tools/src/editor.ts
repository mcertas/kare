import {
  createId,
  deletePoints,
  EMPTY_OVERLAY,
  evaluate,
  findLayer,
  hitTestLayer,
  type DocumentStore,
  type HitResult,
  type Id,
  type KareDocument,
  type Overlay,
  type OverlayPoint,
  type ResolvedScene,
  type VectorLayer,
} from "@kare/core";
import type { Segment } from "@kare/geometry";
import { allPointIds, beginPointDrag } from "./points";
import type { ToolRegistry } from "./registry";
import type { Tool, ToolContext, ToolKeyEvent, ToolPointerEvent } from "./tool";

/** Tıklama toleransı, ekran pikseli cinsinden (zoom'dan bağımsız). */
export const HIT_RADIUS_PX = 6;
export const NUDGE = 1;
export const NUDGE_LARGE = 10;

/** Dokümana ait olmayan, kaydedilmeyen editör durumu. */
export interface EditorState {
  readonly toolId: string;
  readonly activeLayerId: Id | null;
  readonly selection: ReadonlySet<Id>;
}

export interface Editor {
  readonly tools: ToolRegistry;
  getState(): EditorState;
  activeTool(): Tool;
  /** Durum (araç, seçim) değişince çağrılır; arayüz için. */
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
  return hit.kind === "point" ? `p:${hit.pointId}` : `s:${hit.shapeId}:${hit.index}`;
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

  const setSelection = (ids: Iterable<Id>) => {
    const next = new Set(ids);
    if (!sameSet(next, state.selection)) setState({ ...state, selection: next });
  };

  const ctx: ToolContext = {
    doc: () => store.getState().doc,
    scene,
    activeLayer,
    selection: () => state.selection,
    setSelection,
    execute: (command, transaction) => store.execute(command, transaction),
    hitTest(e) {
      const layer = activeLayer();
      const resolved = layer && scene().layers.find((l) => l.id === layer.id);
      return resolved ? hitTestLayer(resolved, e.point, HIT_RADIUS_PX * e.pixelSize) : null;
    },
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

  const editor: Editor = {
    tools,
    getState: () => state,
    activeTool,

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
      const layer = activeLayer();
      if (!layer) return EMPTY_OVERLAY;

      const hoverPointId = hover?.kind === "point" ? hover.pointId : null;
      const points: OverlayPoint[] = [];
      const highlightedSegments: Segment[] = [];

      for (const shape of layer.shapes) {
        for (const p of shape.points) {
          const pointState = state.selection.has(p.id)
            ? "selected"
            : p.id === hoverPointId
              ? "hover"
              : "normal";
          points.push({ x: p.x, y: p.y, state: pointState });
        }
        if (hover?.kind === "segment" && hover.shapeId === shape.id) {
          const a = shape.points[hover.index];
          const b = shape.points[(hover.index + 1) % shape.points.length];
          if (a && b) highlightedSegments.push({ a, b });
        }
      }

      const toolOverlay = activeTool().overlay?.(ctx) ?? {};
      return {
        points,
        highlightedSegments,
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
