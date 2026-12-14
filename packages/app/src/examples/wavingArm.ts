import {
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  flexiBindLayer,
  setBoneValues,
  type KareDocument,
  type PathPoint,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";

// Örnek proje: üç kemikli (üst kol, ön kol, el) el sallayan kol. Kol çizimi kemiklere esnek
// bağlıdır (Moho'daki flexi-binding): kemikler dönünce çizim dirsekte yumuşakça bükülür.
// 0. kare kurulum duruşudur; sallama 1. kareden sonraki anahtarlarla yapılır.

const SHOULDER: Vec2 = { x: 850, y: 650 };
/** Kemikler: dünya açısı (derece, saat yönünde) ve boy. */
const SEGMENTS = [
  { name: "Upper Arm", angle: -20, length: 180 },
  { name: "Forearm", angle: -100, length: 160 },
  { name: "Hand", angle: -100, length: 80 },
] as const;
/** Kolun yarı kalınlığı; ön kol biraz incelir, el biraz genişler. */
const WIDTH = 34;
const WIDTHS = [1, 0.85, 1.1] as const;

/** Kemik zinciri boyunca kalın, kapalı kol çizimi (kenarlarda otomatik noktalar). */
function armOutline(): PathPoint[] {
  const joints: Vec2[] = [SHOULDER];
  for (const s of SEGMENTS) {
    const last = joints[joints.length - 1] ?? SHOULDER;
    const a = (s.angle * Math.PI) / 180;
    joints.push({ x: last.x + Math.cos(a) * s.length, y: last.y + Math.sin(a) * s.length });
  }
  // Her kemik boyunca örnekler; sağ kenar ileri, sol kenar geri.
  const samples: { at: Vec2; normal: Vec2; width: number }[] = [];
  SEGMENTS.forEach((s, i) => {
    const from = joints[i] ?? SHOULDER;
    const to = joints[i + 1] ?? SHOULDER;
    const a = (s.angle * Math.PI) / 180;
    const normal = { x: -Math.sin(a), y: Math.cos(a) };
    const steps = i === SEGMENTS.length - 1 ? 3 : 4;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      samples.push({ at, normal, width: WIDTH * (WIDTHS[i] ?? 1) });
    }
  });
  const tip = joints[joints.length - 1] ?? SHOULDER;
  const side = (sign: number) =>
    samples.map(({ at, normal, width }) => ({
      ...createPoint(at.x + normal.x * width * sign, at.y + normal.y * width * sign),
      mode: "auto" as const,
    }));
  return [...side(1), { ...createPoint(tip.x, tip.y), mode: "auto" }, ...side(-1).reverse()];
}

export function wavingArmExample(): KareDocument {
  // Süre son karedir (v2.27): 1..47 döner, son anahtar 47. karede.
  const base = createDocument({ name: "Waving Arm", duration: 47 });
  const upper = createBone({
    name: SEGMENTS[0].name,
    x: SHOULDER.x,
    y: SHOULDER.y,
    angle: SEGMENTS[0].angle,
    length: SEGMENTS[0].length,
    color: "#3d74ff",
  });
  const forearm = createBone({
    name: SEGMENTS[1].name,
    parentId: upper.id,
    x: SEGMENTS[0].length,
    angle: SEGMENTS[1].angle - SEGMENTS[0].angle,
    length: SEGMENTS[1].length,
    color: "#3d74ff",
  });
  const hand = createBone({
    name: SEGMENTS[2].name,
    parentId: forearm.id,
    x: SEGMENTS[1].length,
    angle: SEGMENTS[2].angle - SEGMENTS[1].angle,
    length: SEGMENTS[2].length,
    color: "#3d74ff",
  });
  const arm = {
    ...createVectorLayer("Arm"),
    shapes: [
      createShape(armOutline(), { fill: "#f2c9a0", stroke: "#3b2a20", strokeWidth: 5 }, true),
    ],
  };
  const body = {
    ...createVectorLayer("Body"),
    shapes: [
      createShape(
        [
          { ...createPoint(690, 610), mode: "auto" },
          { ...createPoint(880, 610), mode: "auto" },
          { ...createPoint(930, 1010), mode: "auto" },
          { ...createPoint(640, 1010), mode: "auto" },
        ],
        { fill: "#3d74ff", stroke: "#1d3f99", strokeWidth: 5 },
        true,
      ),
      createShape(
        Array.from({ length: 12 }, (_, k) => {
          const a = (2 * Math.PI * k) / 12;
          return { ...createPoint(785 + 80 * Math.cos(a), 510 + 90 * Math.sin(a)), mode: "auto" };
        }),
        { fill: "#f2c9a0", stroke: "#3b2a20", strokeWidth: 5 },
        true,
      ),
    ],
  };
  const rig = { ...createBoneLayer("Skeleton", [arm]), bones: [upper, forearm, hand] };
  let doc: KareDocument = { ...base, layers: [body, rig] };
  doc = flexiBindLayer(doc, arm.id, null).apply(doc);

  // Sallama: ön kol iki yana, el gecikmeli izler, üst kol hafifçe kalkar.
  const rest = {
    forearm: SEGMENTS[1].angle - SEGMENTS[0].angle,
    hand: SEGMENTS[2].angle - SEGMENTS[1].angle,
  };
  const key = (frame: number, boneId: string, angle: number) => {
    doc = setBoneValues(doc, rig.id, boneId, { angle }, frame, "Wave", "ease").apply(doc);
  };
  key(1, upper.id, SEGMENTS[0].angle);
  key(12, upper.id, SEGMENTS[0].angle - 10);
  key(47, upper.id, SEGMENTS[0].angle - 10);
  for (const [frame, side] of [
    [1, 0],
    [8, 1],
    [16, -1],
    [24, 1],
    [32, -1],
    [40, 1],
    [47, 0],
  ] as const) {
    key(frame, forearm.id, rest.forearm + 28 * side);
    key(Math.min(47, frame + 2), hand.id, rest.hand + 20 * side);
  }
  return doc;
}
