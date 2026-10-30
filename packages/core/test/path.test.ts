import { vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  createPoint,
  evaluate,
  resolveAutoHandles,
  withHandle,
  type Contour,
  type PathPoint,
} from "../src";
import { docWithShapes, shape } from "./fixtures";

const auto = (x: number, y: number, id: string): PathPoint => ({
  ...createPoint(x, y, id),
  mode: "auto",
});

describe("resolveAutoHandles", () => {
  it("ortadaki otomatik noktanın kolları komşulara paralel ve mesafenin 1/3'ü", () => {
    const contour: Contour = {
      id: "c",
      closed: false,
      points: [createPoint(0, 0, "a"), auto(30, 30, "b"), createPoint(60, 0, "c")],
    };
    const b = resolveAutoHandles(contour).points[1];
    expect(b?.handleOut.x).toBeCloseTo(Math.hypot(30, 30) / 3);
    expect(b?.handleOut.y).toBeCloseTo(0);
    expect(b?.handleIn.x).toBeCloseTo(-Math.hypot(30, 30) / 3);
  });

  it("açık konturun ucundaki otomatik noktanın dış kolu sıfırdır", () => {
    const contour: Contour = {
      id: "c",
      closed: false,
      points: [auto(0, 0, "a"), createPoint(90, 0, "b")],
    };
    const a = resolveAutoHandles(contour).points[0];
    expect(a?.handleIn).toEqual({ x: 0, y: 0 });
    expect(a?.handleOut.x).toBeCloseTo(30);
  });

  it("otomatik nokta yoksa aynı konturu döndürür", () => {
    const contour: Contour = { id: "c", closed: false, points: [createPoint(0, 0, "a")] };
    expect(resolveAutoHandles(contour)).toBe(contour);
  });

  it("evaluate otomatik kolları sahnede çözer, dokümana dokunmaz", () => {
    const s = shape("s", [
      [0, 0],
      [50, 50],
      [100, 0],
    ]);
    const contour = s.contours[0];
    if (!contour) throw new Error();
    const withAuto = {
      ...s,
      contours: [
        { ...contour, points: contour.points.map((p) => ({ ...p, mode: "auto" as const })) },
      ],
    };
    const { doc } = docWithShapes(withAuto);
    const resolved = evaluate(doc, 0).layers[0]?.shapes[0]?.contours[0]?.points[1];
    expect(resolved?.handleOut.x).toBeGreaterThan(0);
    expect(doc.layers[0]?.shapes[0]?.contours[0]?.points[1]?.handleOut).toEqual({ x: 0, y: 0 });
  });
});

describe("withHandle", () => {
  const base: PathPoint = {
    ...createPoint(0, 0, "p"),
    handleIn: vec2(-10, 0),
    handleOut: vec2(20, 0),
  };

  it("symmetric: diğer kol aynalanır", () => {
    const p = withHandle({ ...base, mode: "symmetric" }, "out", vec2(0, 30));
    expect(p.handleIn).toEqual({ x: -0, y: -30 });
  });

  it("smooth: diğer kol doğrultuyu izler, uzunluğunu korur", () => {
    const p = withHandle({ ...base, mode: "smooth" }, "out", vec2(0, 30));
    expect(p.handleIn.x).toBeCloseTo(0);
    expect(p.handleIn.y).toBeCloseTo(-10);
  });

  it("corner: diğer kol yerinde kalır", () => {
    const p = withHandle({ ...base, mode: "corner" }, "out", vec2(0, 30));
    expect(p.handleIn).toEqual(vec2(-10, 0));
  });

  it("auto nokta düzenlenince smooth olur; Alt (breakTangent) corner yapar", () => {
    expect(withHandle({ ...base, mode: "auto" }, "in", vec2(-5, 5)).mode).toBe("smooth");
    const broken = withHandle({ ...base, mode: "symmetric" }, "in", vec2(-5, 5), true);
    expect(broken.mode).toBe("corner");
    expect(broken.handleOut).toEqual(vec2(20, 0));
  });
});
