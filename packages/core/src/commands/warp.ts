import {
  IDENTITY,
  rectCorners,
  transformPoint,
  type Mat2D,
  type Rect,
  type Vec2,
} from "@kare/geometry";
import { renameInLayerOrder } from "../layer-order";
import { renameInSkins } from "./skins";
import { omitKeys } from "../animation";
import type { Command } from "../command";
import {
  createWarpLayer,
  createWarpMesh,
  type Action,
  type KareDocument,
  type Layer,
  type WarpLayer,
} from "../document";
import type { Id } from "../ids";
import { findLayer, layerLocalBounds, layerMatrix, locateLayer, mapLayer } from "../layers";
import {
  warpField,
  warpPoint,
  warpPoints,
  warpRestPoint,
  warpRestPoints,
  withWarpPoints,
} from "../warp";
import { keyPointPositions, patchDocument } from "./animation";

// Warp katmanı komutları: katmanı ızgarayla sarmak ve ızgara noktalarını taşımak.

/** Yeni ızgaranın varsayılan hücre sayısı. */
export const DEFAULT_WARP_CELLS = 4;
/** Izgara, sarılan katmanın sınırından bu oranda taşar (kenarlar rahat bükülsün). */
const WARP_MARGIN = 0.1;
/** Izgaranın bir kenarındaki en çok hücre sayısı. */
export const MAX_WARP_CELLS = 32;

/**
 * Katmanın (`matrix` ile dönüştürülmüş) sınırını biraz taşan dikdörtgen; katman boşsa
 * dokümanın kendisi.
 */
function contentRect(doc: KareDocument, layer: Layer, matrix: Mat2D): Rect {
  const bounds = layerLocalBounds(layer, doc.symbols);
  const corners = bounds ? rectCorners(bounds).map((p) => transformPoint(matrix, p)) : [];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const width = Math.max(...xs) - x;
  const height = Math.max(...ys) - y;
  if (corners.length === 0 || !(width > 0) || !(height > 0)) {
    return { x: 0, y: 0, width: doc.meta.width, height: doc.meta.height };
  }
  const mx = width * WARP_MARGIN;
  const my = height * WARP_MARGIN;
  return { x: x - mx, y: y - my, width: width + 2 * mx, height: height + 2 * my };
}

function requireWarp(doc: KareDocument, id: Id): WarpLayer {
  const layer = findLayer(doc, id);
  if (layer?.type !== "warp") throw new Error(`Warp layer not found: ${id}`);
  return layer;
}

/**
 * Katmanı yeni bir warp katmanının içine alır: warp katmanı katmanın yerine geçer, ızgarası
 * katmanın (0. karedeki kayıtlı dönüşümüyle) sınırını biraz taşacak biçimde kaplar. Boş
 * katmanda ızgara dokümanı kaplar.
 */
export function wrapInWarpLayer(
  doc: KareDocument,
  layerId: Id,
  name: string,
  cells = DEFAULT_WARP_CELLS,
): { command: Command; layerId: Id } {
  const location = locateLayer(doc.layers, layerId);
  if (!location) throw new Error(`Layer not found: ${layerId}`);
  const rect = contentRect(doc, location.layer, layerMatrix(location.layer.transform));
  const warp = createWarpLayer(name, createWarpMesh(rect, cells, cells), [location.layer]);
  const replace = (list: KareDocument["layers"]) => list.map((l) => (l.id === layerId ? warp : l));
  const parent = location.parent;
  // Switch'in görünen alt katmanı (kayıt ve anahtarlar) artık warp katmanıdır.
  const swap = (id: Id) => (id === layerId ? warp.id : id);
  const layers =
    parent === null
      ? replace(doc.layers)
      : mapLayer(doc.layers, parent.id, (p) => {
          if (!("children" in p)) return p;
          const children = replace(p.children);
          return p.type === "switch"
            ? { ...p, children, current: p.current === null ? null : swap(p.current) }
            : { ...p, children };
        });
  const skinned = renameInSkins(layers, layerId, warp.id);
  const switchChannel = parent?.type === "switch" ? doc.animation.switches[parent.id] : undefined;
  const switched =
    parent && switchChannel?.keys.some((k) => k.value === layerId)
      ? {
          ...doc.animation,
          switches: {
            ...doc.animation.switches,
            [parent.id]: {
              ...switchChannel,
              keys: switchChannel.keys.map((k) => ({ ...k, value: swap(k.value) })),
            },
          },
        }
      : doc.animation;
  // Üst kabın çizim sırası anahtarlarında da yerini warp katmanı alır (v2.12).
  const renamed = renameInLayerOrder(switched, layerId, warp.id);
  const animation = renamed === doc.animation ? undefined : renamed;
  // Katmanı gösteren layer comp'lar, onu saran warp katmanını da göstersin.
  const comps = doc.comps?.some((c) => c.layers.includes(layerId))
    ? doc.comps.map((c) =>
        c.layers.includes(layerId) ? { ...c, layers: [...c.layers, warp.id] } : c,
      )
    : undefined;
  return {
    command: patchDocument(doc, "Add warp layer", {
      layers: skinned,
      ...(animation ? { animation } : {}),
      ...(comps ? { comps } : {}),
    }),
    layerId: warp.id,
  };
}

/**
 * Izgara noktalarını taşır (otomatik anahtar kuralıyla, şekil noktaları gibi): kanalı olan
 * veya 0 dışındaki karede taşınan nokta kanala yazılır, diğerlerinin kayıtlı konumu değişir.
 */
export function setWarpPointPositions(
  doc: KareDocument,
  layerId: Id,
  positions: ReadonlyMap<Id, Vec2>,
  frame = 0,
  interpolation?: string,
  label = "Move mesh points",
): Command {
  const layer = requireWarp(doc, layerId);
  const bases = new Map(
    warpPoints(layer.mesh).flatMap((p) => (positions.has(p.id) ? [[p.id, p] as const] : [])),
  );
  const { animation, baseChanges } = keyPointPositions(doc, positions, bases, frame, interpolation);
  const layers =
    baseChanges.size === 0
      ? doc.layers
      : mapLayer(doc.layers, layerId, (l) =>
          l.type === "warp"
            ? {
                ...l,
                mesh: withWarpPoints(
                  l.mesh,
                  warpPoints(l.mesh).map((p) => {
                    const to = baseChanges.get(p.id);
                    return to ? { ...p, x: to.x, y: to.y } : p;
                  }),
                ),
              }
            : l,
        );
  return patchDocument(doc, label, {
    ...(animation !== doc.animation ? { animation } : {}),
    ...(layers !== doc.layers ? { layers } : {}),
  });
}

/** Aksiyonlardan verilen noktaların kanallarını kaldırır. */
function withoutPointChannels(actions: readonly Action[], ids: readonly Id[]): Action[] {
  return actions.map((action) =>
    ids.some((id) => action.animation.points[id])
      ? {
          ...action,
          animation: { ...action.animation, points: omitKeys(action.animation.points, ids) },
        }
      : action,
  );
}

/**
 * Izgarayı yeniden kurar: yeni dikdörtgen ve hücre sayısı, yeni nokta kimlikleri. Yeni
 * noktaların kayıtlı konumları eski ızgaranın kayıtlı bükümünden alınır (kurulum duruşundaki
 * büküm korunur). Eski noktaların kanalları ana animasyondan ve aksiyonlardan silinir.
 */
function rebuildMesh(
  doc: KareDocument,
  layerId: Id,
  rect: Rect,
  cols: number,
  rows: number,
  label: string,
): Command {
  const layer = requireWarp(doc, layerId);
  const field = warpField(layer.mesh, layer.mesh.points);
  const fresh = createWarpMesh(rect, cols, rows);
  const points = fresh.points.map((p, k) => {
    const rest = warpRestPoint(fresh, k % (cols + 1), Math.floor(k / (cols + 1)));
    return { ...p, ...(field ? warpPoint(field, rest) : rest) };
  });
  const oldIds = layer.mesh.points.map((p) => p.id);
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "warp" ? { ...l, mesh: { ...fresh, points } } : l,
    ),
    animation: { ...doc.animation, points: omitKeys(doc.animation.points, oldIds) },
    actions: withoutPointChannels(doc.actions, oldIds),
  });
}

/** Izgaranın hücre sayısını değiştirir (1–32); ızgaranın anahtarları silinir. */
export function resizeWarpMesh(
  doc: KareDocument,
  layerId: Id,
  cols: number,
  rows: number,
): Command {
  const { mesh } = requireWarp(doc, layerId);
  const clamp = (n: number) => Math.min(MAX_WARP_CELLS, Math.max(1, Math.round(n)));
  return rebuildMesh(doc, layerId, mesh, clamp(cols), clamp(rows), "Change mesh size");
}

/** Izgarayı alt katmanların sınırına oturtur; ızgaranın anahtarları silinir. */
export function fitWarpMesh(doc: KareDocument, layerId: Id): Command {
  const layer = requireWarp(doc, layerId);
  const rect = contentRect(doc, layer, IDENTITY);
  return rebuildMesh(doc, layerId, rect, layer.mesh.cols, layer.mesh.rows, "Fit mesh");
}

/**
 * Izgara noktalarını `frame` karesinde dinlenme konumlarına döndürür (otomatik anahtar
 * kuralıyla); `ids` verilirse yalnızca onları.
 */
export function resetWarpPoints(
  doc: KareDocument,
  layerId: Id,
  frame = 0,
  interpolation?: string,
  ids?: ReadonlySet<Id>,
): Command {
  const { mesh } = requireWarp(doc, layerId);
  const rest = warpRestPoints(mesh);
  const positions = new Map(
    warpPoints(mesh).flatMap((p, k) => {
      const to = rest[k];
      return to && (!ids || ids.has(p.id)) ? [[p.id, to] as const] : [];
    }),
  );
  return setWarpPointPositions(doc, layerId, positions, frame, interpolation, "Reset mesh");
}
