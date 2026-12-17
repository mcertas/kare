// Editörün kaplamaları (editor.ts'ten ayrıldı): warp ağı, kemikler, bağlama çizgileri, kemik
// bölgeleri ve ağırlık noktaları; tuvalin üstündeki yardımcı çizimler. Editörün durumunu her
// çağrıda `getState` ile okur.

import {
  boneEnds,
  findLayer,
  type Id,
  type KareDocument,
  type OverlayBone,
  type OverlayBoneRegion,
  type OverlayPoint,
  type OverlayWeightPoint,
  type ResolvedBoneLayer,
  type ResolvedWarpLayer,
  type ResolvedVectorLayer,
  warpPoints,
} from "@kare/core";
import { multiply, transformPoint, type Segment, type Vec2 } from "@kare/geometry";

import { type EditorState } from "./editor-types";

/** createOverlays'ın kullandığı, çizicinin kendi değerleri. */
export interface OverlayEnv {
  readonly getState: () => EditorState;
  readonly resolvedBoneLayer: () => ResolvedBoneLayer | null;
  readonly resolvedRig: () => ResolvedBoneLayer | null;
  readonly viewDoc: () => KareDocument;
}

export function createOverlays(env: OverlayEnv) {
  const { getState, resolvedBoneLayer, resolvedRig, viewDoc } = env;
  const meshOverlay = (
    warp: ResolvedWarpLayer,
    hoverId: Id | null,
  ): { points: OverlayPoint[]; meshLines: Segment[] } => {
    const { cols, rows, net } = warp.mesh;
    const shown = warpPoints(warp.mesh);
    const world = shown.map((p) => transformPoint(warp.matrix, p));
    const at = (i: number, j: number) => world[j * (cols + 1) + i];
    const meshLines: Segment[] = [];
    if (net) {
      const places = new Map(shown.map((p, k) => [p.id, world[k]]));
      for (const [from, to] of net.edges) {
        const a = places.get(from);
        const b = places.get(to);
        if (a && b) meshLines.push({ a, b });
      }
    }
    for (let j = 0; !net && j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const a = at(i, j);
        const right = i < cols ? at(i + 1, j) : undefined;
        const down = j < rows ? at(i, j + 1) : undefined;
        if (a && right) meshLines.push({ a, b: right });
        if (a && down) meshLines.push({ a, b: down });
      }
    }
    const points = shown.map((p, k): OverlayPoint => {
      const state = pointState(p.id, hoverId);
      return { ...(world[k] ?? p), state };
    });
    return { points, meshLines };
  };

  const pointState = (id: Id, hoverId: Id | null): OverlayPoint["state"] =>
    getState().selection.has(id) ? "selected" : id === hoverId ? "hover" : "normal";

  /** Etkin kemik katmanının görünür kemikleri (dünya koordinatında) ve aracın önizlemesi. */
  const boneOverlay = (
    hoverBoneId: Id | null,
    preview: { origin: Vec2; tip: Vec2 } | undefined,
  ): OverlayBone[] => {
    const active = resolvedBoneLayer();
    const layer = active ?? resolvedRig();
    const out: OverlayBone[] = [];
    const source = layer && findLayer(viewDoc(), layer.id);
    const findBone = (id: Id) =>
      source?.type === "bone" ? source.bones.find((b) => b.id === id) : undefined;
    if (layer) {
      for (const bone of layer.bones) {
        const selected = bone.id === getState().selectedBoneId;
        if (bone.hidden && !selected) continue;
        const ends = boneEnds(multiply(layer.matrix, bone.matrix), bone.values.length);
        const pin = findBone(bone.id)?.pin === true;
        out.push({
          ...ends,
          ...(pin ? { pin } : {}),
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
      const selected = bone.id === getState().selectedBoneId;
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
    const boneId = getState().selectedBoneId;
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

  return { meshOverlay, boneOverlay, linkOverlay, regionOverlay, weightOverlay };
}
