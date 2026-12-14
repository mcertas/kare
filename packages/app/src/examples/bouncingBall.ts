import {
  centeredTransform,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  findLayer,
  layerKeysAt,
  setKeysInterpolation,
  setLayerValues,
  type KareDocument,
  type LayerValues,
  type PathPoint,
} from "@kare/core";

// Örnek proje: ezilip uzayan zıplayan top (ana zaman çizelgesinde katman anahtarlarıyla).
// Düşüşte hızlanır (ease-in), yerden yavaşlayarak kalkar (ease-out); yere değmeden hemen önce
// uzar, değdiği karede ezilir. Top sağa doğru ilerler; 24 karelik zıplama iki kez tekrarlanır.

const GROUND = 900;
const RADIUS = 70;
const HEIGHT = 520;

function circle(cx: number, cy: number, r: number, n: number): PathPoint[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    return { ...createPoint(cx + r * Math.cos(a), cy + r * Math.sin(a)), mode: "auto" };
  });
}

export function bouncingBallExample(): KareDocument {
  // Süre son karedir (v2.27): son anahtar 47. karede.
  const base = createDocument({ name: "Bouncing Ball", duration: 47 });
  const ground = {
    ...createVectorLayer("Ground"),
    shapes: [
      createShape([createPoint(0, GROUND), createPoint(base.meta.width, GROUND)], {
        fill: null,
        stroke: "#8a8f98",
        strokeWidth: 4,
      }),
    ],
  };
  // Pivot topun altında: ezilince yere basık kalsın.
  const ball = {
    ...createVectorLayer("Ball"),
    transform: { ...centeredTransform(base.meta), pivotX: 300, pivotY: GROUND },
    shapes: [
      createShape(
        circle(300, GROUND - RADIUS, RADIUS, 12),
        { fill: "#ffc83d", stroke: "#16171b", strokeWidth: 5 },
        true,
      ),
    ],
  };
  let doc: KareDocument = { ...base, layers: [ground, ball] };
  const key = (frame: number, values: LayerValues, interpolation: string) => {
    doc = setLayerValues(doc, ball.id, values, frame, "Bounce", interpolation).apply(doc);
  };
  const up = { scaleX: 1, scaleY: 1 };
  for (const start of [0, 24]) {
    const x = start * 25;
    // Tepe: yavaş başlayan düşüş.
    key(start, { x, y: -HEIGHT, ...up }, "ease-in");
    // Yere değmeden önce dikine uzar.
    key(start + 10, { x: x + 250, y: -60, scaleX: 0.85, scaleY: 1.18 }, "linear");
    // Yerde ezilir, sonra yavaşlayarak yükselir.
    key(start + 12, { x: x + 300, y: 0, scaleX: 1.3, scaleY: 0.72 }, "ease-out");
    key(start + 14, { x: x + 350, y: -60, scaleX: 0.9, scaleY: 1.12 }, "ease-out");
  }
  key(47, { x: 1175, y: -HEIGHT, ...up }, "linear");
  // 0. karede anahtar değil kayıtlı değer yazılır (otomatik anahtar kuralı); kanallar 10. karede
  // açılınca 0. karenin anahtarı doğrusal olur. İlk düşüş de yavaş başlasın.
  const layer = findLayer(doc, ball.id);
  const fall = layer
    ? layerKeysAt(doc, layer, 0).filter(
        (k) => k.channel.kind === "layer" && k.channel.property === "y",
      )
    : [];
  doc = setKeysInterpolation(doc, fall, "ease-in").apply(doc);
  return doc;
}
