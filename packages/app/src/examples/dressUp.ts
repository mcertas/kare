import {
  centeredTransform,
  createDocument,
  createGroupLayer,
  createId,
  createPoint,
  createShape,
  createSwitchLayer,
  createVectorLayer,
  setLayerValues,
  type KareDocument,
  type PathPoint,
  type Shape,
  type ShapeStyle,
  type Skin,
  type VectorLayer,
} from "@kare/core";

// Örnek proje: kostümler (skins). "Character" grubunun içinde iki switch katmanı var: Shirt
// (mavi, kırmızı, çizgili) ve Hat (şapkasız, kasket, silindir). Üç kostüm her switch'in hangi
// çizimi göstereceğini hatırlar; animasyon (hafif sallanma) hepsinde aynıdır.

const CX = 960;
const OUTLINE = { stroke: "#16171b", strokeWidth: 5 };

function ellipse(cx: number, cy: number, rx: number, ry: number, n = 10): PathPoint[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    return { ...createPoint(cx + rx * Math.cos(a), cy + ry * Math.sin(a)), mode: "auto" };
  });
}

function rect(x: number, y: number, width: number, height: number): PathPoint[] {
  return [
    createPoint(x, y),
    createPoint(x + width, y),
    createPoint(x + width, y + height),
    createPoint(x, y + height),
  ];
}

const filled = (points: PathPoint[], fill: string, style: Partial<ShapeStyle> = OUTLINE): Shape =>
  createShape(points, { fill, ...style }, true);

function drawing(name: string, shapes: Shape[], meta: KareDocument["meta"]): VectorLayer {
  return { ...createVectorLayer(name), transform: centeredTransform(meta), shapes };
}

/** Gövde (gömlek): omuzları yuvarlak dörtgen; çizgili olanın üstünde üç şerit. */
function shirt(color: string, stripes = false): Shape[] {
  const body = filled(
    [
      createPoint(CX - 110, 500),
      { ...createPoint(CX, 470), mode: "auto" },
      createPoint(CX + 110, 500),
      createPoint(CX + 120, 760),
      createPoint(CX - 120, 760),
    ],
    color,
  );
  if (!stripes) return [body];
  return [
    body,
    ...[560, 630, 700].map((y) => filled(rect(CX - 112, y, 224, 22), "#ffffff", { stroke: null })),
  ];
}

export function dressUpExample(): KareDocument {
  // Süre son karedir (v2.27): son anahtar 47. karede.
  const base = createDocument({ name: "Dress Up", duration: 47 });
  const meta = base.meta;
  const body = drawing(
    "Body",
    [
      filled(rect(CX - 90, 750, 70, 230), "#3d4a7a"),
      filled(rect(CX + 20, 750, 70, 230), "#3d4a7a"),
      filled(ellipse(CX, 380, 95, 105, 12), "#f2c79b"),
      filled(ellipse(CX - 35, 370, 10, 14, 6), "#16171b", { stroke: null }),
      filled(ellipse(CX + 35, 370, 10, 14, 6), "#16171b", { stroke: null }),
    ],
    meta,
  );
  const blue = drawing("Blue", shirt("#4a7bd8"), meta);
  const red = drawing("Red", shirt("#d84a4a"), meta);
  const striped = drawing("Striped", shirt("#2e9e6b", true), meta);
  const shirtSwitch = {
    ...createSwitchLayer("Shirt", [blue, red, striped]),
    transform: centeredTransform(meta),
    current: blue.id,
  };
  const noHat = drawing("No hat", [], meta);
  const cap = drawing(
    "Cap",
    [
      filled(rect(CX - 10, 292, 150, 20), "#e8a33d"),
      filled(
        [
          createPoint(CX - 92, 305),
          { ...createPoint(CX - 70, 265), mode: "auto" },
          { ...createPoint(CX, 245), mode: "auto" },
          { ...createPoint(CX + 70, 265), mode: "auto" },
          createPoint(CX + 92, 305),
        ],
        "#e8a33d",
      ),
    ],
    meta,
  );
  const topHat = drawing(
    "Top hat",
    [
      filled(rect(CX - 70, 160, 140, 140), "#22232a"),
      filled(rect(CX - 130, 290, 260, 22), "#22232a"),
      filled(rect(CX - 70, 262, 140, 24), "#c0392b", { stroke: null }),
    ],
    meta,
  );
  const hatSwitch = {
    ...createSwitchLayer("Hat", [noHat, cap, topHat]),
    transform: centeredTransform(meta),
    current: noHat.id,
  };
  const skin = (name: string, shirtId: string, hatId: string): Skin => ({
    id: createId("skin"),
    name,
    choices: { [shirtSwitch.id]: shirtId, [hatSwitch.id]: hatId },
  });
  const skins = [
    skin("Casual", blue.id, cap.id),
    skin("Party", red.id, topHat.id),
    skin("Plain", striped.id, noHat.id),
  ];
  const character = {
    ...createGroupLayer("Character", [body, shirtSwitch, hatSwitch]),
    transform: { ...centeredTransform(meta), pivotY: 980 },
    skins,
    activeSkin: skins[0]?.id,
  };
  let doc: KareDocument = { ...base, layers: [character] };
  // Hafif sallanma: kostüm değişince aynı animasyon başka giysiyle oynar.
  for (const [frame, rotation] of [
    [12, 4],
    [24, 0],
    [36, -4],
    [47, 0],
  ] as const) {
    doc = setLayerValues(doc, character.id, { rotation }, frame, "Sway", "ease").apply(doc);
  }
  return doc;
}
