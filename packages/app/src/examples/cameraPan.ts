import {
  createDocument,
  createPoint,
  createShape,
  createTextLayer,
  createVectorLayer,
  setCameraValues,
  setKeysInterpolation,
  type KareDocument,
  type PathPoint,
  type Shape,
} from "@kare/core";

// Örnek proje: kamera sağa kayıp yaklaşırken katmanlar derinliklerine göre farklı hızda kayar
// (parallax). Uzak tepeler %30, ağaçlar %70, ön plandaki çimen %130; başlık ekrana sabit (%0).

const W = 1920;
const H = 1080;
/** Kamera sağa kayınca sahnenin kenarı görünmesin diye katmanlar sayfadan geniş. */
const SPAN = 3200;

const smooth = (points: PathPoint[]): PathPoint[] => points.map((p) => ({ ...p, mode: "auto" }));

/** Sol alttan başlayıp `tops` tepe noktalarından geçen ve sağ altta kapanan dolu bir şekil. */
function hills(tops: readonly [number, number][], bottom: number, fill: string): Shape {
  const ridge = smooth(tops.map(([x, y]) => createPoint(x, y)));
  const first = tops[0] ?? [0, bottom];
  const last = tops.at(-1) ?? [SPAN, bottom];
  return createShape(
    [createPoint(first[0], bottom), ...ridge, createPoint(last[0], bottom)],
    { fill, stroke: null },
    true,
  );
}

function tree(x: number, base: number, size: number): Shape[] {
  const trunk = createShape(
    [
      createPoint(x - size * 0.08, base),
      createPoint(x + size * 0.08, base),
      createPoint(x + size * 0.08, base - size * 0.5),
      createPoint(x - size * 0.08, base - size * 0.5),
    ],
    { fill: "#7a5236", stroke: null },
    true,
  );
  const crown = createShape(
    smooth([
      createPoint(x, base - size * 1.25),
      createPoint(x + size * 0.45, base - size * 0.75),
      createPoint(x, base - size * 0.4),
      createPoint(x - size * 0.45, base - size * 0.75),
    ]),
    { fill: "#3f8f4e", stroke: null },
    true,
  );
  return [trunk, crown];
}

export function cameraPanExample(): KareDocument {
  // Süre son karedir (v2.27): kameranın son anahtarı 95. karede.
  const base = createDocument({ name: "Camera Pan", duration: 95 });
  const sky = {
    ...createVectorLayer("Sky"),
    parallax: 0,
    shapes: [
      createShape(
        [createPoint(0, 0), createPoint(W, 0), createPoint(W, H), createPoint(0, H)],
        { fill: "#cfe8ff", stroke: null },
        true,
      ),
    ],
  };
  const far = {
    ...createVectorLayer("Far hills"),
    parallax: 0.3,
    shapes: [
      hills(
        [
          [-400, 640],
          [300, 480],
          [900, 600],
          [1600, 450],
          [2300, 590],
          [SPAN, 500],
        ],
        H + 400,
        "#9bb8d6",
      ),
    ],
  };
  const trees = {
    ...createVectorLayer("Trees"),
    parallax: 0.7,
    shapes: [
      hills(
        [
          [-400, 780],
          [800, 740],
          [1800, 790],
          [SPAN, 750],
        ],
        H + 400,
        "#7cb87a",
      ),
      ...[200, 650, 1150, 1700, 2250, 2800].flatMap((x, i) => tree(x, 780, 240 + (i % 3) * 60)),
    ],
  };
  const grass = {
    ...createVectorLayer("Grass"),
    parallax: 1.3,
    shapes: [
      hills(
        [
          [-600, 960],
          [700, 920],
          [1900, 970],
          [SPAN + 600, 930],
        ],
        H + 600,
        "#4e9a4a",
      ),
    ],
  };
  const title = {
    ...createTextLayer("Title", "Parallax", { x: 80, y: 60 }, { size: 80, bold: true }),
    parallax: 0,
  };
  let doc: KareDocument = { ...base, layers: [sky, far, trees, grass, title] };
  doc = setCameraValues(doc, { x: 900, zoom: 1.25 }, 95, "Camera", "ease").apply(doc);
  // 0. karedeki anahtarlar yolculuğu yönetir: yavaş başlayıp yavaş dursun.
  const start = (["x", "zoom"] as const).map((property) => ({
    channel: { kind: "camera" as const, property },
    frame: 0,
  }));
  return setKeysInterpolation(doc, start, "ease").apply(doc);
}
