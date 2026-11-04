import { rectCorners, transformPoint, type Vec2 } from "@kare/geometry";
import type { Command } from "../command";
import { createWarpLayer, createWarpMesh, type KareDocument, type WarpLayer } from "../document";
import type { Id } from "../ids";
import { findLayer, layerLocalBounds, layerMatrix, locateLayer, mapLayer } from "../layers";
import { keyPointPositions, patchDocument } from "./animation";

// Warp katmanı komutları: katmanı ızgarayla sarmak ve ızgara noktalarını taşımak.

/** Yeni ızgaranın varsayılan hücre sayısı. */
export const DEFAULT_WARP_CELLS = 4;
/** Izgara, sarılan katmanın sınırından bu oranda taşar (kenarlar rahat bükülsün). */
const WARP_MARGIN = 0.1;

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
  const bounds = layerLocalBounds(location.layer);
  const m = layerMatrix(location.layer.transform);
  const corners = bounds ? rectCorners(bounds).map((p) => transformPoint(m, p)) : [];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  let rect =
    corners.length > 0
      ? {
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys),
        }
      : { x: 0, y: 0, width: doc.meta.width, height: doc.meta.height };
  if (rect.width <= 0 || rect.height <= 0) {
    rect = { x: 0, y: 0, width: doc.meta.width, height: doc.meta.height };
  } else {
    const mx = rect.width * WARP_MARGIN;
    const my = rect.height * WARP_MARGIN;
    rect = {
      x: rect.x - mx,
      y: rect.y - my,
      width: rect.width + 2 * mx,
      height: rect.height + 2 * my,
    };
  }
  const warp = createWarpLayer(name, createWarpMesh(rect, cells, cells), [location.layer]);
  const replace = (list: KareDocument["layers"]) => list.map((l) => (l.id === layerId ? warp : l));
  const parentId = location.parent?.id;
  const layers =
    parentId === undefined
      ? replace(doc.layers)
      : mapLayer(doc.layers, parentId, (p) =>
          "children" in p ? { ...p, children: replace(p.children) } : p,
        );
  return { command: patchDocument(doc, "Add warp layer", { layers }), layerId: warp.id };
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
): Command {
  const layer = requireWarp(doc, layerId);
  const bases = new Map(
    layer.mesh.points.flatMap((p) => (positions.has(p.id) ? [[p.id, p] as const] : [])),
  );
  const { animation, baseChanges } = keyPointPositions(doc, positions, bases, frame, interpolation);
  const layers =
    baseChanges.size === 0
      ? doc.layers
      : mapLayer(doc.layers, layerId, (l) =>
          l.type === "warp"
            ? {
                ...l,
                mesh: {
                  ...l.mesh,
                  points: l.mesh.points.map((p) => {
                    const to = baseChanges.get(p.id);
                    return to ? { ...p, x: to.x, y: to.y } : p;
                  }),
                },
              }
            : l,
        );
  return patchDocument(doc, "Move mesh points", {
    ...(animation !== doc.animation ? { animation } : {}),
    ...(layers !== doc.layers ? { layers } : {}),
  });
}
