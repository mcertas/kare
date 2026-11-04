import type { Command } from "../command";
import type { DocumentTexture, GradientFill, KareDocument, Shape } from "../document";
import { createId } from "../ids";
import { densePolyline } from "../boolean";
import { patchDocument } from "./animation";

// Gradyan ve doku dolgu yardımcıları (v1.3).

export function createDocumentTexture(
  name: string,
  src: string,
  width: number,
  height: number,
): DocumentTexture {
  return { id: createId("tex"), name, src, width, height };
}

/** Dokuyu dokümanın doku listesine ekler (geri alınabilir). */
export function addTexture(doc: KareDocument, texture: DocumentTexture): Command {
  return patchDocument(doc, "Import texture", {
    textures: [...(doc.textures ?? []), texture],
  });
}

/** Şeklin sınır kutusu (konturlar çokgene açılarak); boş şekilde `null`. */
export function shapeBounds(
  shape: Shape,
): { x: number; y: number; width: number; height: number } | null {
  // Otomatik kollar çözülerek örneklenir (eğrinin taşan kısımları da kutuda).
  const points = shape.contours.flatMap((c) => densePolyline(c, 4));
  if (points.length === 0) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/**
 * Şekle oturan varsayılan gradyan: doğrusalda soldan sağa, dairesel gradyanda merkezden kenara;
 * `color`'dan beyaza (renk beyazsa siyaha).
 */
export function defaultGradient(
  shape: Shape,
  type: GradientFill["type"],
  color: string,
): GradientFill {
  const box = shapeBounds(shape) ?? { x: 0, y: 0, width: 100, height: 100 };
  const cy = box.y + box.height / 2;
  const cx = box.x + box.width / 2;
  const end = color.toLowerCase() === "#ffffff" ? "#000000" : "#ffffff";
  const stops = [
    { offset: 0, color },
    { offset: 1, color: end },
  ];
  return type === "linear"
    ? { type, from: { x: box.x, y: cy }, to: { x: box.x + box.width, y: cy }, stops }
    : {
        type,
        from: { x: cx, y: cy },
        to: { x: cx + Math.max(box.width, box.height) / 2, y: cy },
        stops,
      };
}
