// Seçim işlemleri (editor.ts'ten ayrıldı): kaydırma, hepsini seçme, silme, genel tuşlar ve
// panellerin seçime uyguladığı eylemler (EditorAction). Durumu `getState` ile okur; bildirimsiz
// değişiklik `replaceState`, duyurma `setState` ile.

import {
  combineShapes,
  type Command,
  deleteBone,
  deleteNetPoints,
  deletePoints,
  reorderShapes,
  separateShapes,
  shapePieces,
  setShapeStyle,
  updatePoints,
  ZERO_HANDLES,
  type Id,
  type KareDocument,
  type Layer,
  type BoneLayer,
  type PointPatch,
  layerPointIds,
  type ResolvedVectorLayer,
  type VectorLayer,
} from "@kare/core";
import { IDENTITY, invert } from "@kare/geometry";
import { beginPointDrag, beginPointTransform, scaleAxes, selectedShapes } from "./points";
import type { ToolRegistry } from "./registry";
import type { CurrentStyle, ToolContext, ToolKeyEvent } from "./tool";

import { NUDGE, NUDGE_LARGE, type EditorState, type EditorAction } from "./editor-types";

/** createSelectionOps'ın kullandığı, çizicinin kendi değerleri. */
export interface SelectionEnv {
  readonly resolvedLayer: () => ResolvedVectorLayer | null;
  readonly ctx: ToolContext;
  readonly activeNode: () => Layer | null;
  readonly setSelection: (ids: Iterable<Id>) => void;
  readonly activeBoneLayer: () => BoneLayer | null;
  readonly getState: () => EditorState;
  readonly run: (command: Command, transaction?: string) => boolean;
  readonly viewDoc: () => KareDocument;
  readonly setSelectedBone: (id: Id | null) => void;
  readonly activeLayer: () => VectorLayer | null;
  readonly shortcuts: boolean;
  readonly tools: ToolRegistry;
  readonly setTool: (id: string) => void;
  readonly replaceState: (next: EditorState) => void;
  readonly styleFrame: () => number;
  readonly setState: (next: EditorState) => void;
}

export function createSelectionOps(env: SelectionEnv) {
  const {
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
    setTool,
    replaceState,
    styleFrame,
    setState,
  } = env;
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
    const { selectedBoneId } = getState();
    if (boneLayer && selectedBoneId !== null) {
      run(deleteBone(viewDoc(), boneLayer.id, selectedBoneId));
      setSelectedBone(null);
      return true;
    }
    const node = activeNode();
    const { selection } = getState();
    if (node?.type === "warp" && node.mesh.net && selection.size > 0) {
      run(deleteNetPoints(viewDoc(), node.id, selection));
      setSelection([]);
      return true;
    }
    const layer = activeLayer();
    if (!layer || getState().selection.size === 0) return false;
    run(deletePoints(viewDoc(), layer.id, getState().selection));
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
    const tool = tools.list().find((t) => t.shortcut !== "" && t.shortcut === e.key.toLowerCase());
    if (!tool) return false;
    setTool(tool.id);
    return true;
  };

  /** Seçili noktaların kol ve modlarını değiştirir (konumlara dokunmaz). */
  const updateSelectedPoints = (label: string, patch: PointPatch) => {
    const layer = activeLayer();
    if (!layer || getState().selection.size === 0) return;
    const changes = new Map<Id, PointPatch>([...getState().selection].map((id) => [id, patch]));
    run(updatePoints(viewDoc(), layer.id, changes, label));
  };

  const perform = (action: EditorAction) => {
    const layer = activeLayer();
    const shapeIds = new Set(
      layer ? selectedShapes(layer, getState().selection).map((s) => s.id) : [],
    );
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
        const previous = getState().style;
        // Fırça `undefined` ile kaldırılır; yamada hiç yoksa değişmez.
        const brush = "brush" in action.patch ? action.patch.brush : previous.brush;
        // Palet bağlantısı (v2.26): örnekle gelen renk bağlanır, örneksiz renk bağlantıyı kaldırır.
        const link = (key: "fillSwatch" | "strokeSwatch", color: string | null | undefined) =>
          key in action.patch ? action.patch[key] : color === undefined ? previous[key] : undefined;
        const fillSwatch = link("fillSwatch", fill);
        const strokeSwatch = link("strokeSwatch", stroke);
        const style: CurrentStyle = {
          fill: fill === undefined ? previous.fill : fill,
          stroke: stroke === undefined ? previous.stroke : stroke,
          strokeWidth: strokeWidth ?? previous.strokeWidth,
          ...(brush ? { brush } : {}),
          ...(fillSwatch ? { fillSwatch } : {}),
          ...(strokeSwatch ? { strokeSwatch } : {}),
        };
        replaceState({ ...getState(), style });
        if (layer && shapeIds.size > 0) {
          // Paletten gelen renk animasyon değil "bu şekil bu rengi kullanır" demektir: anahtar
          // yazılmaz, kayda yazılır.
          const fromPalette = "fillSwatch" in action.patch || "strokeSwatch" in action.patch;
          run(
            setShapeStyle(
              doc,
              layer.id,
              shapeIds,
              action.patch,
              fromPalette ? 0 : styleFrame(),
              getState().interpolation,
            ),
            action.transaction,
          );
        }
        setState(getState());
        return;
      }
      case "order":
        if (layer && shapeIds.size > 0) {
          run(reorderShapes(doc, layer.id, shapeIds, action.direction));
        }
        return;
      case "separate":
        if (!layer) return;
        if (selectedShapes(layer, getState().selection).some((s) => shapePieces(s).length > 1)) {
          run(separateShapes(doc, layer.id, shapeIds));
        } else ctx.notify("The selected shapes have no separate pieces.");
        return;
      case "combine":
        if (layer && shapeIds.size > 1) run(combineShapes(doc, layer.id, shapeIds));
        return;
      case "translate": {
        if (getState().selection.size === 0 || (action.dx === 0 && action.dy === 0)) return;
        beginPointDrag(ctx, { x: 0, y: 0 })?.update({ x: action.dx, y: action.dy });
        return;
      }
      case "scale":
        beginPointTransform(ctx)?.update([scaleAxes(action.x), 0, 0, scaleAxes(action.y)]);
        return;
    }
  };

  return { selectAll, deleteSelection, handleGlobalKey, perform };
}
