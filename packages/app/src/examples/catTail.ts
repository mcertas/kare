import {
  bindLayer,
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  flexiBindLayer,
  setLayerValues,
  type Bone,
  type KareDocument,
  type PathPoint,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";

// Örnek proje: fizikli kuyruk. Kedinin kuyruğu üç kemikten oluşan bir zincirdir; her kuyruk
// kemiğinde Physics açıktır. Yalnızca iskelet katmanı ileri geri kaydırılır (kedi koşar ve
// durur); kuyruk sallanmasını kare hesaplar, kuyruk kemiklerinde anahtar yoktur.

/** Kuyruğun kökü (kalça) ve kemikleri: dünya açısı (derece, saat yönünde) ve boy. */
const ROOT: Vec2 = { x: 640, y: 660 };
const TAIL = [
  { angle: -150, length: 110 },
  { angle: -120, length: 100 },
  { angle: -95, length: 90 },
] as const;
const PHYSICS = { stiffness: 0.25, damping: 0.12, gravity: 0.3 };

function ellipse(cx: number, cy: number, rx: number, ry: number, n = 12): PathPoint[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    return { ...createPoint(cx + rx * Math.cos(a), cy + ry * Math.sin(a)), mode: "auto" };
  });
}

/** Kemik zinciri boyunca incelen kuyruk çizimi (kapalı, otomatik noktalar). */
function tailOutline(): PathPoint[] {
  const joints: Vec2[] = [ROOT];
  for (const s of TAIL) {
    const last = joints[joints.length - 1] ?? ROOT;
    const a = (s.angle * Math.PI) / 180;
    joints.push({ x: last.x + Math.cos(a) * s.length, y: last.y + Math.sin(a) * s.length });
  }
  const samples: { at: Vec2; normal: Vec2; width: number }[] = [];
  TAIL.forEach((s, i) => {
    const from = joints[i] ?? ROOT;
    const to = joints[i + 1] ?? ROOT;
    const a = (s.angle * Math.PI) / 180;
    const normal = { x: -Math.sin(a), y: Math.cos(a) };
    for (let k = 0; k < 3; k++) {
      const t = k / 3;
      const along = (i + t) / TAIL.length;
      samples.push({
        at: { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t },
        normal,
        width: 26 - 14 * along,
      });
    }
  });
  const tip = joints[joints.length - 1] ?? ROOT;
  const side = (sign: number) =>
    samples.map(({ at, normal, width }) => ({
      ...createPoint(at.x + normal.x * width * sign, at.y + normal.y * width * sign),
      mode: "auto" as const,
    }));
  return [...side(1), { ...createPoint(tip.x, tip.y), mode: "auto" }, ...side(-1).reverse()];
}

const FUR = { fill: "#e8a33d", stroke: "#5a3a12", strokeWidth: 5 };

export function catTailExample(): KareDocument {
  const base = createDocument({ name: "Cat Tail", duration: 72 });
  const body = createBone({ name: "Body", x: ROOT.x, y: ROOT.y, angle: 0, length: 380 });
  const tail: Bone[] = [];
  TAIL.forEach((s, i) => {
    const parent = tail[i - 1];
    const previous = i === 0 ? 0 : (TAIL[i - 1]?.angle ?? 0);
    tail.push(
      createBone({
        name: `Tail ${i + 1}`,
        parentId: parent?.id ?? body.id,
        x: i === 0 ? 0 : (TAIL[i - 1]?.length ?? 0),
        angle: s.angle - previous,
        length: s.length,
        color: "#e05a2a",
        physics: PHYSICS,
      }),
    );
  });
  const cat = {
    ...createVectorLayer("Cat"),
    shapes: [
      // Bacaklar, gövde, baş ve kulaklar.
      ...[700, 760, 940, 1000].map((x) => createShape(ellipse(x, 800, 24, 70, 8), FUR, true)),
      createShape(ellipse(830, 690, 220, 110), FUR, true),
      createShape(
        [createPoint(1010, 560), createPoint(1035, 470), createPoint(1075, 545)],
        FUR,
        true,
      ),
      createShape(
        [createPoint(1095, 545), createPoint(1140, 470), createPoint(1150, 570)],
        FUR,
        true,
      ),
      createShape(ellipse(1080, 610, 95, 85), FUR, true),
      createShape(ellipse(1060, 595, 9, 13, 6), { fill: "#16171b", stroke: null }, true),
      createShape(ellipse(1115, 595, 9, 13, 6), { fill: "#16171b", stroke: null }, true),
    ],
  };
  const tailLayer = {
    ...createVectorLayer("Tail"),
    shapes: [createShape(tailOutline(), FUR, true)],
  };
  const rig = { ...createBoneLayer("Skeleton", [tailLayer, cat]), bones: [body, ...tail] };
  let doc: KareDocument = { ...base, layers: [rig] };
  doc = bindLayer(doc, cat.id, body.id).apply(doc);
  doc = flexiBindLayer(
    doc,
    tailLayer.id,
    tail.map((b) => b.id),
  ).apply(doc);
  // Kedi sağa koşar, durur, geri döner: yalnızca iskelet katmanı kayar; kuyruk fizikle sallanır.
  for (const [frame, x] of [
    [20, 420],
    [34, 420],
    [56, 0],
  ] as const) {
    doc = setLayerValues(doc, rig.id, { x }, frame, "Run", "ease").apply(doc);
  }
  return doc;
}
