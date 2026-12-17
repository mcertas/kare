import type { Vec2 } from "@kare/geometry";
import { omitKeys } from "../animation";
import type { Command } from "../command";
import type {
  Animation,
  KareDocument,
  WarpLayer,
  WarpMesh,
  WarpNet,
  WarpNetPoint,
} from "../document";
import type { Id } from "../ids";
import { createId } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { segmentsCross } from "../warp-net";
import { patchDocument } from "./animation";

// Çizilen warp ağının komutları (ADR 0089): nokta ve çizgi ekleme, dinlenme yerini taşıma, silme.

/** Ağdaki en çok nokta: üçgenleme ve bükme akıcı kalsın. */
export const MAX_NET_POINTS = 400;

function requireNet(doc: KareDocument, layerId: Id): { layer: WarpLayer; net: WarpNet } {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "warp" || !layer.mesh.net) throw new Error(`No drawn mesh: ${layerId}`);
  return { layer, net: layer.mesh.net };
}

const setMesh = (doc: KareDocument, layerId: Id, change: (mesh: WarpMesh) => WarpMesh) =>
  mapLayer(doc.layers, layerId, (l) => (l.type === "warp" ? { ...l, mesh: change(l.mesh) } : l));

const omitNet = (mesh: WarpMesh): WarpMesh => {
  const { x, y, width, height, cols, rows, points } = mesh;
  return { x, y, width, height, cols, rows, points };
};

const samePair = ([a, b]: readonly [Id, Id], c: Id, d: Id) =>
  (a === c && b === d) || (a === d && b === c);

/** Noktaların kanallarını ana animasyondan ve aksiyonlardan siler. */
function withoutChannels(doc: KareDocument, ids: readonly Id[]) {
  const drop = (animation: Animation): Animation =>
    ids.some((id) => animation.points[id])
      ? { ...animation, points: omitKeys(animation.points, ids) }
      : animation;
  return {
    animation: drop(doc.animation),
    actions: doc.actions.map((a) => {
      const animation = drop(a.animation);
      return animation === a.animation ? a : { ...a, animation };
    }),
  };
}

const lerpPoint = (a: WarpNetPoint, b: WarpNetPoint, t: number, id: Id): WarpNetPoint => ({
  id,
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  restX: a.restX + (b.restX - a.restX) * t,
  restY: a.restY + (b.restY - a.restY) * t,
});

const restOf = (p: WarpNetPoint): Vec2 => ({ x: p.restX, y: p.restY });

/** `index` sırasındaki çizgiyi `t` oranında böler; nokta çizginin şu anki bükümünde durur. */
function split(net: WarpNet, index: number, t: number, id: Id): WarpNet {
  const edge = net.edges[index];
  const a = net.points.find((p) => p.id === edge?.[0]);
  const b = net.points.find((p) => p.id === edge?.[1]);
  if (!edge || !a || !b) return net;
  return {
    points: [...net.points, lerpPoint(a, b, t, id)],
    edges: net.edges.flatMap((e, k): (readonly [Id, Id])[] =>
      k === index
        ? [
            [e[0], id],
            [id, e[1]],
          ]
        : [e],
    ),
  };
}

/** İki noktayı bağlar; çizgi başka çizgilerden geçiyorsa kesişimlere nokta konur. */
function link(net: WarpNet, from: Id, to: Id): WarpNet {
  if (from === to || net.edges.some((e) => samePair(e, from, to))) return net;
  const a = net.points.find((p) => p.id === from);
  const b = net.points.find((p) => p.id === to);
  if (!a || !b) return net;
  const at = (id: Id) => net.points.find((p) => p.id === id);
  let hit: { index: number; t: number } | null = null;
  net.edges.forEach((edge, index) => {
    const c = at(edge[0]);
    const d = at(edge[1]);
    if (!c || !d || !segmentsCross(restOf(a), restOf(b), restOf(c), restOf(d))) return;
    const dx = b.restX - a.restX;
    const dy = b.restY - a.restY;
    const side = (p: WarpNetPoint) => dx * (p.restY - a.restY) - dy * (p.restX - a.restX);
    hit ??= { index, t: side(c) / (side(c) - side(d)) };
  });
  const found = hit as { index: number; t: number } | null;
  if (!found || net.points.length >= MAX_NET_POINTS) {
    return { ...net, edges: [...net.edges, [from, to]] };
  }
  const id = createId("pt");
  const cut = split(net, found.index, found.t, id);
  return link(link(cut, from, id), id, to);
}

/** Izgaranın yerine boş bir çizim ağı koyar; ızgaranın anahtarları silinir. */
export function startWarpNet(doc: KareDocument, layerId: Id): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "warp") throw new Error(`Warp layer not found: ${layerId}`);
  const ids = [...layer.mesh.points, ...(layer.mesh.net?.points ?? [])].map((p) => p.id);
  return patchDocument(doc, "Draw mesh", {
    layers: setMesh(doc, layerId, (mesh) => ({ ...mesh, net: { points: [], edges: [] } })),
    ...withoutChannels(doc, ids),
  });
}

/** Çizilen ağı kaldırır; katman ızgarasına döner. */
export function removeWarpNet(doc: KareDocument, layerId: Id): Command {
  const { net } = requireNet(doc, layerId);
  return patchDocument(doc, "Use a grid", {
    layers: setMesh(doc, layerId, (mesh) => omitNet(mesh)),
    ...withoutChannels(
      doc,
      net.points.map((p) => p.id),
    ),
  });
}

/**
 * Ağa nokta ekler. `rest`: dinlenme yeri, `at`: bükülmüş yeri (büküm yoksa aynı). `from`
 * verilirse o noktaya bağlanır; `edge` verilirse nokta o çizginin içine girer.
 */
export function addNetPoint(
  doc: KareDocument,
  layerId: Id,
  point: { readonly id: Id; readonly rest: Vec2; readonly at: Vec2 },
  { from, edge }: { from?: Id | undefined; edge?: { index: number; t: number } | undefined } = {},
): Command {
  const { net } = requireNet(doc, layerId);
  let next: WarpNet = edge
    ? split(net, edge.index, edge.t, point.id)
    : {
        ...net,
        points: [
          ...net.points,
          { id: point.id, ...point.at, restX: point.rest.x, restY: point.rest.y },
        ],
      };
  if (from !== undefined) next = link(next, from, point.id);
  return patchDocument(doc, "Add mesh point", {
    layers: setMesh(doc, layerId, (mesh) => ({ ...mesh, net: next })),
  });
}

/** İki ağ noktasını çizgiyle bağlar. */
export function linkNetPoints(doc: KareDocument, layerId: Id, from: Id, to: Id): Command {
  const { net } = requireNet(doc, layerId);
  const next = link(net, from, to);
  return patchDocument(doc, "Connect mesh points", {
    layers: setMesh(doc, layerId, (mesh) => ({ ...mesh, net: next })),
  });
}

/**
 * Noktaların dinlenme yerini kaydırır (ağı resme oturtmak): resim bükülmez. Bükülmüş yer ve
 * bütün anahtarlar da aynı kadar kayar, hareket korunur.
 */
export function moveNetRest(
  doc: KareDocument,
  layerId: Id,
  ids: ReadonlySet<Id>,
  delta: Vec2,
): Command {
  requireNet(doc, layerId);
  const shift = (animation: Animation): Animation => ({
    ...animation,
    points: Object.fromEntries(
      Object.entries(animation.points).map(([id, channel]) => [
        id,
        ids.has(id)
          ? {
              ...channel,
              keys: channel.keys.map((k) => ({
                ...k,
                value: { x: k.value.x + delta.x, y: k.value.y + delta.y },
              })),
            }
          : channel,
      ]),
    ),
  });
  const keyed = (animation: Animation) => [...ids].some((id) => animation.points[id]);
  return patchDocument(doc, "Move mesh points", {
    layers: setMesh(doc, layerId, (mesh) =>
      mesh.net
        ? {
            ...mesh,
            net: {
              ...mesh.net,
              points: mesh.net.points.map((p) =>
                ids.has(p.id)
                  ? {
                      ...p,
                      x: p.x + delta.x,
                      y: p.y + delta.y,
                      restX: p.restX + delta.x,
                      restY: p.restY + delta.y,
                    }
                  : p,
              ),
            },
          }
        : mesh,
    ),
    ...(keyed(doc.animation) ? { animation: shift(doc.animation) } : {}),
    ...(doc.actions.some((a) => keyed(a.animation))
      ? {
          actions: doc.actions.map((a) =>
            keyed(a.animation) ? { ...a, animation: shift(a.animation) } : a,
          ),
        }
      : {}),
  });
}

/** Ağ noktalarını siler; iki çizginin ortasındaki noktanın komşuları birbirine bağlanır. */
export function deleteNetPoints(doc: KareDocument, layerId: Id, ids: ReadonlySet<Id>): Command {
  const { net } = requireNet(doc, layerId);
  let next = net;
  for (const id of ids) {
    const mine = next.edges.filter((e) => e.includes(id));
    const others = mine.map(([a, b]) => (a === id ? b : a));
    next = {
      points: next.points.filter((p) => p.id !== id),
      edges: next.edges.filter((e) => !e.includes(id)),
    };
    const [a, b] = others;
    if (others.length === 2 && a !== undefined && b !== undefined) next = link(next, a, b);
  }
  return patchDocument(doc, "Delete mesh points", {
    layers: setMesh(doc, layerId, (mesh) => ({ ...mesh, net: next })),
    ...withoutChannels(doc, [...ids]),
  });
}
