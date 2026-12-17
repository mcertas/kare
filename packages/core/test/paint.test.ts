import { describe, expect, it } from "vitest";
import {
  blobPaint,
  createBone,
  createBoneLayer,
  createDocument,
  createVectorLayer,
  findLayer,
  type BoneLayer,
  type KareDocument,
  type VectorLayer,
  createPoint,
  createShape,
  deleteEdge,
  eraseRegion,
  separateShapes,
  strokeRuns,
  toggleHiddenEdge,
  type Contour,
  type Shape,
} from "../src";
import { docWithShapes, shapesIn } from "./fixtures";

const PRECISION = { step: 2, tolerance: 0.5 };

const rect = (x: number, y: number, w: number, h: number, fill = "#ff0000", id = "r") => ({
  ...createShape(
    [
      createPoint(x, y, `${id}0`),
      createPoint(x + w, y, `${id}1`),
      createPoint(x + w, y + h, `${id}2`),
      createPoint(x, y + h, `${id}3`),
    ],
    { fill, stroke: null },
    true,
  ),
  id,
});

/** Kare fırça izi (dış hat çokgeni). */
const square = (x: number, y: number, size: number) => [
  [
    { x, y },
    { x: x + size, y },
    { x: x + size, y: y + size },
    { x, y: y + size },
  ],
];

const bounds = (contour: Contour) => {
  const xs = contour.points.map((p) => p.x);
  const ys = contour.points.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
};

describe("kenar gizleme ve silme", () => {
  const outlined = (): Shape => ({
    ...createShape(
      [
        createPoint(0, 0, "a"),
        createPoint(100, 0, "b"),
        createPoint(100, 100, "c"),
        createPoint(0, 100, "d"),
      ],
      { fill: "#ff0000", stroke: "#000000" },
      true,
    ),
    id: "s",
  });

  it("gizli kenar çizgiyi böler, dolguya dokunmaz; ikinci tıklama geri getirir", () => {
    const { doc, layerId } = docWithShapes(outlined());
    const contourId = shapesIn(doc)[0]?.contours[0]?.id ?? "";
    const hidden = toggleHiddenEdge(doc, layerId, contourId, 1).apply(doc);
    const contour = shapesIn(hidden)[0]?.contours[0];
    if (!contour) throw new Error("kontur yok");
    expect(contour.hiddenEdges).toEqual(["b"]);
    expect(contour.closed).toBe(true);
    const runs = strokeRuns(contour);
    expect(runs).toHaveLength(1);
    expect(runs[0]?.points.map((p) => p.id)).toEqual(["c", "d", "a", "b"]);
    const shown = toggleHiddenEdge(hidden, layerId, contourId, 1).apply(hidden);
    expect(shapesIn(shown)[0]?.contours[0]).not.toHaveProperty("hiddenEdges");
  });

  it("kapalı şeklin kenarı silinince o yerden açılır; açık çizgi ikiye bölünür", () => {
    const { doc, layerId } = docWithShapes(outlined());
    const contourId = shapesIn(doc)[0]?.contours[0]?.id ?? "";
    const opened = deleteEdge(doc, layerId, contourId, 1).apply(doc);
    const contour = shapesIn(opened)[0]?.contours[0];
    expect(contour?.closed).toBe(false);
    expect(contour?.points.map((p) => p.id)).toEqual(["c", "d", "a", "b"]);
    const split = deleteEdge(opened, layerId, contourId, 1).apply(opened);
    expect(shapesIn(split)[0]?.contours.map((c) => c.points.map((p) => p.id))).toEqual([
      ["c", "d"],
      ["a", "b"],
    ]);
  });
});

describe("Blob", () => {
  it("boş katmanda dolu, çizgisiz bir şekil yapar", () => {
    const { doc, layerId } = docWithShapes();
    const next = blobPaint(doc, layerId, square(10, 10, 40), "#00ff00", PRECISION).apply(doc);
    const [shape] = shapesIn(next);
    expect(shape?.style).toMatchObject({ fill: "#00ff00", stroke: null });
    expect(shape?.contours).toHaveLength(1);
    expect(bounds(shape?.contours[0] as Contour)).toEqual({
      minX: 10,
      maxX: 50,
      minY: 10,
      maxY: 50,
    });
  });

  it("aynı renkteki şekle değince birleşir, başka renge değince birleşmez", () => {
    const { doc, layerId } = docWithShapes(
      rect(0, 0, 50, 50),
      rect(200, 0, 50, 50, "#0000ff", "b"),
    );
    const merged = blobPaint(doc, layerId, square(40, 10, 40), "#ff0000", PRECISION).apply(doc);
    const shapes = shapesIn(merged);
    expect(shapes).toHaveLength(2);
    expect(shapes[0]?.id).toBe("r");
    expect(bounds(shapes[0]?.contours[0] as Contour).maxX).toBeCloseTo(80, 6);
    const separate = blobPaint(doc, layerId, square(190, 10, 20), "#ff0000", PRECISION).apply(doc);
    expect(shapesIn(separate)).toHaveLength(3);
  });
});

describe("Erase", () => {
  it("dolu şeklin ortasından geçen silgi onu ikiye ayırır", () => {
    const { doc, layerId } = docWithShapes(rect(0, 0, 100, 50));
    const band = [
      [
        { x: 40, y: -10 },
        { x: 60, y: -10 },
        { x: 60, y: 60 },
        { x: 40, y: 60 },
      ],
    ];
    const next = eraseRegion(doc, layerId, band, PRECISION).apply(doc);
    // Her parça kendi şekli: biri taşınınca öbürü kalır.
    const contours = shapesIn(next).flatMap((s) => s.contours);
    expect(shapesIn(next)).toHaveLength(2);
    expect(contours).toHaveLength(2);
    expect(new Set(shapesIn(next).map((s) => s.id)).size).toBe(2);
    const sides = contours.map(bounds).sort((a, b) => a.minX - b.minX);
    expect(sides[0]?.maxX).toBeCloseTo(40, 6);
    expect(sides[1]?.minX).toBeCloseTo(60, 6);
  });

  it("açık çizgi silinen yerden bölünür; tamamen silinen şekil ve kanalları kalkar", () => {
    const line = createShape([createPoint(0, 0, "l0"), createPoint(100, 0, "l1")], {
      stroke: "#000000",
    });
    const { doc, layerId } = docWithShapes(line, rect(300, 300, 10, 10));
    const withKey = {
      ...doc,
      animation: {
        ...doc.animation,
        points: {
          r0: { keys: [{ frame: 0, value: { x: 300, y: 300 }, interpolation: "linear" }] },
        },
      },
    };
    const cut = eraseRegion(withKey, layerId, square(45, -5, 10), PRECISION).apply(withKey);
    const pieces = shapesIn(cut)
      .slice(0, 2)
      .flatMap((s) => s.contours);
    expect(shapesIn(cut)).toHaveLength(3);
    expect(pieces).toHaveLength(2);
    expect(pieces.every((c) => !c.closed)).toBe(true);
    const gone = eraseRegion(cut, layerId, square(290, 290, 30), PRECISION).apply(cut);
    expect(shapesIn(gone)).toHaveLength(2);
    expect(gone.animation.points["r0"]).toBeUndefined();
  });

  it("silgi değmeyen şekillere dokunmaz", () => {
    const { doc, layerId } = docWithShapes(rect(0, 0, 10, 10));
    const next = eraseRegion(doc, layerId, square(100, 100, 5), PRECISION).apply(doc);
    expect(shapesIn(next)[0]).toBe(shapesIn(doc)[0]);
  });
});

describe("silgi ve Blob kemik bağlarını korur (v2.15.3)", () => {
  /** İki dikdörtgen: sol yarı "a" kemiğine, sağ yarı "b" kemiğine nokta nokta bağlı. */
  function rigged() {
    const shape = rect(0, 0, 100, 40);
    const art = { ...createVectorLayer("Art"), id: "art", shapes: [shape] };
    const rig: BoneLayer = {
      ...createBoneLayer("Rig", [art]),
      id: "rig",
      bones: [createBone({ length: 50 }, "a"), createBone({ x: 50, length: 50 }, "b")],
      pointBindings: { r0: "a", r3: "a", r1: "b", r2: "b" },
      pointWeights: { r0: { a: 1 } },
    };
    return { ...createDocument(), layers: [rig] } as KareDocument;
  }

  it("yeni noktalar bağı en yakın eski noktadan alır, gidenlerin bağı silinir", () => {
    const doc = rigged();
    // Ortadan bir delik açılır: kenar noktaları yeniden üretilir.
    const erased = eraseRegion(doc, "art", square(40, -10, 20), PRECISION).apply(doc);
    const rig = findLayer(erased, "rig") as BoneLayer;
    const art = findLayer(erased, "art") as VectorLayer;
    const points = art.shapes.flatMap((s) => s.contours.flatMap((c) => c.points));
    expect(points.length).toBeGreaterThan(4);
    for (const p of points) {
      expect(rig.pointBindings?.[p.id]).toBe(p.x < 50 ? "a" : "b");
    }
    // Eski kimliklerden bugün olmayanların bağı kalmaz.
    const ids = new Set(points.map((p) => p.id));
    for (const id of Object.keys(rig.pointBindings ?? {})) expect(ids.has(id)).toBe(true);
    // Ağırlık da en yakın noktadan gelir (yalnızca r0'ın vardı: sol üst köşe).
    const corner = points.find((p) => p.x === 0 && p.y === 0);
    expect(corner && rig.pointWeights?.[corner.id]).toEqual({ a: 1 });
  });

  it("bağsız çizimde kemik katmanı değişmez", () => {
    const doc = rigged();
    const plain = {
      ...doc,
      layers: doc.layers.map((l) =>
        l.type === "bone" ? { ...l, pointBindings: {}, pointWeights: {} } : l,
      ),
    } as KareDocument;
    const erased = eraseRegion(plain, "art", square(40, -10, 20), PRECISION).apply(plain);
    expect((findLayer(erased, "rig") as BoneLayer).pointBindings).toEqual({});
  });
});

describe("ayrılan parçalar bağımsız şekiller", () => {
  const donut = (id: string) => ({
    ...rect(0, 0, 100, 100, "#ff0000", id),
    contours: [
      ...rect(0, 0, 100, 100, "#ff0000", id).contours,
      ...rect(30, 30, 40, 40, "#ff0000", `${id}h`).contours,
    ],
    style: { ...rect(0, 0, 1, 1).style, fillRule: "evenodd" as const },
  });

  it("silginin ayırmadığı delik ve birleşik parçalar bir arada kalır", () => {
    const { doc, layerId } = docWithShapes(donut("d"));
    const nick = eraseRegion(doc, layerId, square(-5, -5, 10), PRECISION).apply(doc);
    expect(shapesIn(nick)).toHaveLength(1);
    expect(shapesIn(nick)[0]?.contours).toHaveLength(2);

    const pair = {
      ...rect(0, 0, 10, 10),
      contours: [...rect(0, 0, 10, 10).contours, ...rect(50, 0, 10, 10, "#ff0000", "q").contours],
    };
    const two = docWithShapes(pair);
    const cut = eraseRegion(two.doc, two.layerId, square(8, 8, 5), PRECISION).apply(two.doc);
    expect(shapesIn(cut)).toHaveLength(1);
    expect(shapesIn(cut)[0]?.contours).toHaveLength(2);
  });

  it("en büyük parça eski kimliği, yeniler stil animasyonunun kopyasını alır", () => {
    const { doc, layerId } = docWithShapes(rect(0, 0, 100, 20));
    const fill = {
      keys: [{ frame: 5, value: "#00ff00", interpolation: "linear" }],
    };
    const keyed = { ...doc, animation: { ...doc.animation, shapes: { r: { fill } } } };
    const command = eraseRegion(
      keyed,
      layerId,
      [
        [
          { x: 20, y: -5 },
          { x: 30, y: -5 },
          { x: 30, y: 25 },
          { x: 20, y: 25 },
        ],
      ],
      PRECISION,
    );
    const next = command.apply(keyed);
    const [big, small] = shapesIn(next);
    expect(big?.id).toBe("r");
    expect(big?.contours.map(bounds)[0]?.maxX).toBeCloseTo(100, 6);
    expect(next.animation.shapes?.[small?.id ?? ""]).toEqual({ fill });
    expect(command.revert(next)).toEqual(keyed);
  });

  it("Separate: ada ve ayrı parçalar ayrılır, delik ve üst üste binenler kalır", () => {
    const base = donut("d");
    const shape = {
      ...base,
      contours: [
        ...base.contours,
        ...rect(45, 45, 10, 10, "#ff0000", "island").contours,
        ...rect(200, 0, 20, 20, "#ff0000", "far").contours,
        ...rect(210, 10, 20, 20, "#ff0000", "over").contours,
      ],
    };
    const { doc, layerId } = docWithShapes(shape);
    const next = separateShapes(doc, layerId, new Set([shape.id])).apply(doc);
    expect(shapesIn(next).map((s) => s.contours.length)).toEqual([2, 1, 2]);
    // Noktalar aynen kalır (anahtarları ve kemik bağları da).
    expect(shapesIn(next).flatMap((s) => s.contours)).toEqual(shape.contours);
  });
});
