import type { Vec2 } from "@kare/geometry";
import type { Command } from "../command";
import { findLayer, type KareDocument, type PathPoint, type Shape } from "../document";
import type { Id } from "../ids";

type ShapeList = readonly Shape[];

/**
 * Bir katmanın şekil listesini değiştiren komut. Önceki ve sonraki listeyi oluşturulurken
 * yakalar; geçmiş doğrusal olduğu için `apply`/`revert` her zaman aynı duruma uygulanır.
 * Değiştirilmeyen şekiller aynı nesne olarak kalır (yapısal paylaşım).
 */
function editShapes(
  doc: KareDocument,
  layerId: Id,
  label: string,
  edit: (shapes: ShapeList) => ShapeList,
): Command {
  const layer = findLayer(doc, layerId);
  if (!layer) throw new Error(`Katman bulunamadı: ${layerId}`);
  const before = layer.shapes;
  const after = edit(before);

  const withShapes =
    (shapes: ShapeList) =>
    (d: KareDocument): KareDocument => ({
      ...d,
      layers: d.layers.map((l) => (l.id === layerId ? { ...l, shapes } : l)),
    });

  return { label, apply: withShapes(after), revert: withShapes(before) };
}

export function addShape(doc: KareDocument, layerId: Id, shape: Shape): Command {
  return editShapes(doc, layerId, "Şekil ekle", (shapes) => [...shapes, shape]);
}

/** `index` konumuna nokta ekler; sona eklemek için `points.length`, başa eklemek için 0. */
export function insertPoint(
  doc: KareDocument,
  layerId: Id,
  shapeId: Id,
  index: number,
  point: PathPoint,
): Command {
  return editShapes(doc, layerId, "Nokta ekle", (shapes) =>
    shapes.map((s) =>
      s.id === shapeId
        ? { ...s, points: [...s.points.slice(0, index), point, ...s.points.slice(index)] }
        : s,
    ),
  );
}

export function setPointPositions(
  doc: KareDocument,
  layerId: Id,
  positions: ReadonlyMap<Id, Vec2>,
): Command {
  return editShapes(doc, layerId, "Noktaları taşı", (shapes) =>
    shapes.map((s) =>
      s.points.some((p) => positions.has(p.id))
        ? {
            ...s,
            points: s.points.map((p) => {
              const to = positions.get(p.id);
              return to ? { ...p, x: to.x, y: to.y } : p;
            }),
          }
        : s,
    ),
  );
}

/**
 * Noktaları siler; komşu noktalar birbirine bağlanır. Noktası kalmayan şekil silinir,
 * 3'ten az noktası kalan kapalı şekil açılır.
 */
export function deletePoints(doc: KareDocument, layerId: Id, pointIds: ReadonlySet<Id>): Command {
  return editShapes(doc, layerId, "Noktaları sil", (shapes) =>
    shapes.flatMap((s) => {
      if (!s.points.some((p) => pointIds.has(p.id))) return [s];
      const points = s.points.filter((p) => !pointIds.has(p.id));
      if (points.length === 0) return [];
      return [{ ...s, points, closed: s.closed && points.length >= 3 }];
    }),
  );
}

export function setShapeClosed(
  doc: KareDocument,
  layerId: Id,
  shapeId: Id,
  closed: boolean,
): Command {
  return editShapes(doc, layerId, closed ? "Şekli kapat" : "Şekli aç", (shapes) =>
    shapes.map((s) => (s.id === shapeId ? { ...s, closed } : s)),
  );
}
