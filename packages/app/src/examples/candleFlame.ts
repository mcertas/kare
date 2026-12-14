import {
  addDrawingAtFrame,
  centeredTransform,
  createDocument,
  createPoint,
  createShape,
  createSwitchLayer,
  createVectorLayer,
  mapLayer,
  type KareDocument,
  type PathPoint,
  type Shape,
} from "@kare/core";

// Örnek proje: kare kare çizilmiş titreyen mum alevi. Alev bir switch katmanıdır; her çizim
// (kullanıcının Shift+N ile eklediği gibi) iki karede bir değişir ("ikişerli" çizim, 12 çizim =
// 24 kare = 1 saniye, döngü). Mum ve koyu arka plan ayrı, kıpırdamayan katmanlardır.

const CENTER_X = 960;
/** Alevin dibi (fitilin ucu). */
const BASE_Y = 520;
/** İki çizim arası kare sayısı. */
const HOLD = 2;
const DRAWINGS = 12;

/** Kapalı damla biçimi: sivri uç, yuvarlak dip (uç dışındaki noktalar otomatik). */
function teardrop(height: number, width: number, lean: number, sway: number): PathPoint[] {
  const auto = (x: number, y: number): PathPoint => ({ ...createPoint(x, y), mode: "auto" });
  const tip = createPoint(CENTER_X + lean, BASE_Y - height);
  return [
    tip,
    auto(CENTER_X + width * 0.75 + sway, BASE_Y - height * 0.45),
    auto(CENTER_X + width, BASE_Y - height * 0.12),
    auto(CENTER_X, BASE_Y + width * 0.35),
    auto(CENTER_X - width, BASE_Y - height * 0.12),
    auto(CENTER_X - width * 0.75 + sway, BASE_Y - height * 0.45),
  ];
}

/** `i`. çizimin alevi: boy, en ve eğim çizimden çizime biraz değişir (titreme). */
function flame(i: number): Shape[] {
  const t = (i / DRAWINGS) * 2 * Math.PI;
  const height = 320 + 40 * Math.sin(t * 2) + 16 * Math.sin(t * 5);
  const width = 86 + 8 * Math.cos(t * 3);
  const lean = 42 * Math.sin(t) + 14 * Math.sin(t * 4);
  const sway = 16 * Math.sin(t * 2 + 1);
  return [
    createShape(
      teardrop(height, width, lean, sway),
      { fill: "#ff9f1c", stroke: "#e2620e", strokeWidth: 4 },
      true,
    ),
    createShape(
      teardrop(height * 0.55, width * 0.5, lean * 0.6, sway * 0.5),
      { fill: "#ffe680", stroke: null },
      true,
    ),
  ];
}

function rect(x: number, y: number, width: number, height: number): PathPoint[] {
  return [
    createPoint(x, y),
    createPoint(x + width, y),
    createPoint(x + width, y + height),
    createPoint(x, y + height),
  ];
}

export function candleFlameExample(): KareDocument {
  const base = createDocument({ name: "Candle Flame", duration: DRAWINGS * HOLD });
  // Koyu arka plan: alev öne çıksın.
  const background = {
    ...createVectorLayer("Background"),
    transform: centeredTransform(base.meta),
    shapes: [
      createShape(
        rect(0, 0, base.meta.width, base.meta.height),
        { fill: "#2b2d42", stroke: null },
        true,
      ),
    ],
  };
  const candle = {
    ...createVectorLayer("Candle"),
    transform: centeredTransform(base.meta),
    shapes: [
      createShape(
        rect(CENTER_X - 120, BASE_Y + 50, 240, 420),
        { fill: "#f1e3c6", stroke: "#16171b", strokeWidth: 5 },
        true,
      ),
      createShape([createPoint(CENTER_X, BASE_Y + 50), createPoint(CENTER_X, BASE_Y + 8)], {
        fill: null,
        stroke: "#16171b",
        strokeWidth: 8,
      }),
    ],
  };
  const switchLayer = { ...createSwitchLayer("Flame"), transform: centeredTransform(base.meta) };
  let doc: KareDocument = { ...base, layers: [background, candle, switchLayer] };
  // Çizimler kullanıcının Shift+N ile eklediği gibi eklenir: adları "Frame 1", "Frame 3"… Animasyon
  // 1. kareden başlar (0. kare kurulum karesi, v2.27); her çizim HOLD kare sürer.
  for (let i = 0; i < DRAWINGS; i++) {
    const { command, layerId } = addDrawingAtFrame(doc, switchLayer.id, 1 + i * HOLD);
    doc = command.apply(doc);
    const shapes = flame(i);
    doc = {
      ...doc,
      layers: mapLayer(doc.layers, layerId, (l) => (l.type === "vector" ? { ...l, shapes } : l)),
    };
  }
  return doc;
}
