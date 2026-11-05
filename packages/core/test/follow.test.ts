import { IDENTITY, transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  evaluate,
  evaluateLayerProperties,
  pathPose,
  setFollowPath,
  setLayerValues,
  setShapeStyle,
  trimContour,
  type KareDocument,
} from "../src";

const line = () => {
  const shape = createShape([createPoint(0, 0), createPoint(100, 0), createPoint(100, 100)]);
  return { shape, contour: shape.contours[0] as NonNullable<(typeof shape.contours)[0]> };
};

describe("pathPose", () => {
  it("uzunluğa göre ilerler; açık yol uçlara sabitlenir, kapalı yol sarar", () => {
    const { contour } = line();
    expect(pathPose(contour, IDENTITY, 0)?.point).toEqual({ x: 0, y: 0 });
    const half = pathPose(contour, IDENTITY, 0.5);
    expect(half?.point.x).toBeCloseTo(100);
    expect(half?.point.y).toBeCloseTo(0);
    const late = pathPose(contour, IDENTITY, 0.75);
    expect(late?.point.y).toBeCloseTo(50);
    expect(late?.angle).toBeCloseTo(Math.PI / 2);
    expect(pathPose(contour, IDENTITY, 2)?.point.y).toBeCloseTo(100);
    const closed = { ...contour, closed: true };
    // Kapalı: 0→100→(100,100)→0; uzunluk 100 + 100 + 141.4.
    expect(pathPose(closed, IDENTITY, 1.25)?.point.x).toBeCloseTo(
      pathPose(closed, IDENTITY, 0.25)?.point.x ?? NaN,
    );
  });
});

describe("trimContour", () => {
  it("uzunluğun bir parçasını açık kontur olarak verir", () => {
    const { contour } = line();
    expect(trimContour(contour, 0, 1)).toBe(contour);
    expect(trimContour(contour, 0.6, 0.4)).toBeNull();
    const first = trimContour(contour, 0, 0.25);
    expect(first?.points.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
      [0, 0],
      [50, 0],
    ]);
    const middle = trimContour(contour, 0.25, 0.75);
    expect(middle?.points.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([
      [50, 0],
      [100, 0],
      [100, 50],
    ]);
    expect(middle?.closed).toBe(false);
    expect(new Set(middle?.points.map((p) => p.id)).size).toBe(3);
  });
});

describe("yol izleme ve çizgi açılması", () => {
  function doc(): KareDocument {
    const { shape } = line();
    const path = { ...createVectorLayer("Path"), id: "path", shapes: [{ ...shape, id: "road" }] };
    const car = {
      ...createVectorLayer("Car"),
      id: "car",
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 10, pivotY: 10 },
    };
    return { ...createDocument(), layers: [path, car] };
  }
  const car = (d: KareDocument, frame: number) =>
    evaluate(d, frame).layers.find((l) => l.id === "car");

  it("pivot yolda ilerler; ilerleme canlandırılır; orient yönü ekler; kapatma geri alınır", () => {
    const base = doc();
    let d = setFollowPath(base, "car", {
      layerId: "path",
      shapeId: "road",
      progress: 0,
      orient: true,
    }).apply(base);
    d = setLayerValues(d, "car", { path: 0 }, 0, "Move", "linear").apply(d);
    d = setLayerValues(d, "car", { path: 1 }, 20, "Move", "linear").apply(d);
    // Pivot (10,10) yol noktasına gelir; katmanın kendi dönüşümü (panelde görünen) değişmez.
    const pivot = (frame: number) => {
      const m = car(d, frame)?.matrix ?? IDENTITY;
      return transformPoint(m, { x: 10, y: 10 });
    };
    expect(pivot(0).x).toBeCloseTo(0);
    expect(pivot(0).y).toBeCloseTo(0);
    expect(pivot(15).x).toBeCloseTo(100);
    expect(pivot(15).y).toBeCloseTo(50);
    expect(car(d, 15)?.transform.x).toBe(0);
    // Orient: 90° döner (x ekseni aşağı bakar).
    const [a, b] = car(d, 15)?.matrix ?? IDENTITY;
    expect(Math.atan2(b, a)).toBeCloseTo(Math.PI / 2);

    const off = setFollowPath(d, "car", null);
    const stopped = off.apply(d);
    expect(stopped.layers[1]).not.toHaveProperty("followPath");
    expect(stopped.animation.layers.car?.path).toBeUndefined();
    expect(off.revert(stopped)).toEqual(d);
    expect(() =>
      setFollowPath(base, "car", { layerId: "car", shapeId: "road", progress: 0, orient: false }),
    ).toThrow();
  });

  it("çizgi açılması çizgi konturlarını kırpar, dolgu tam kalır; canlandırılır", () => {
    let d = doc();
    d = setShapeStyle(d, "path", new Set(["road"]), { strokeEnd: 0 }, 0, "linear").apply(d);
    d = setShapeStyle(d, "path", new Set(["road"]), { strokeEnd: 1 }, 10, "linear").apply(d);
    const shapeAt = (frame: number) => {
      const layer = evaluate(d, frame).layers.find((l) => l.id === "path");
      return layer?.kind === "vector" ? layer.shapes[0] : undefined;
    };
    expect(shapeAt(0)?.strokeContours).toEqual([]);
    expect(shapeAt(5)?.style.strokeEnd).toBeCloseTo(0.5);
    expect(shapeAt(5)?.strokeContours?.[0]?.points.at(-1)).toMatchObject({ x: 100, y: 0 });
    expect(shapeAt(5)?.contours[0]?.points).toHaveLength(3);
    expect(shapeAt(10)?.strokeContours).toBeUndefined();
  });
});

describe("yol izleme düzeltmeleri (1.7.1)", () => {
  /** Kare sayfanın sol altında, pivot sayfanın ortasında (yeni katmanlardaki gibi). */
  function doc(): KareDocument {
    const { shape } = line();
    const path = { ...createVectorLayer("Path"), id: "path", shapes: [{ ...shape, id: "road" }] };
    const square = createShape(
      [createPoint(100, 800), createPoint(200, 800), createPoint(200, 900), createPoint(100, 900)],
      {},
      true,
    );
    const box = {
      ...createVectorLayer("Box"),
      id: "box",
      transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 960, pivotY: 540 },
      shapes: [square],
    };
    let d: KareDocument = { ...createDocument(), layers: [path, box] };
    d = setFollowPath(d, "box", {
      layerId: "path",
      shapeId: "road",
      progress: 0,
      orient: false,
    }).apply(d);
    return d;
  }
  const center = (d: KareDocument, frame: number) => {
    const m = evaluate(d, frame).layers.find((l) => l.id === "box")?.matrix ?? IDENTITY;
    const p = transformPoint(m, { x: 150, y: 850 });
    return { x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 };
  };

  it("çizimin ortası yola oturur (pivot nerede olursa olsun)", () => {
    const d = doc();
    expect(center(d, 0)).toEqual({ x: 0, y: 0 });
    const half = setLayerValues(d, "box", { path: 0.5 }, 0, "Progress", "linear").apply(d);
    expect(center(half, 0)).toEqual({ x: 100, y: 0 });
  });

  it("0. karede yazılan ilerleme kayıtlı değere gider ve geri okunur", () => {
    const d = setLayerValues(doc(), "box", { path: 0.25 }, 0, "Progress", "linear").apply(doc());
    const box = d.layers.find((l) => l.id === "box");
    expect(box?.followPath?.progress).toBe(0.25);
    expect(box?.transform).not.toHaveProperty("path");
    if (!box) throw new Error();
    expect(evaluateLayerProperties(d.animation, box, 0).path).toBe(0.25);
  });
});
