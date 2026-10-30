import { describe, expect, it } from "vitest";
import {
  IDENTITY,
  invert,
  multiply,
  rotation,
  scaling,
  transformPoint,
  translation,
  vec2,
  type Mat2D,
  type Vec2,
} from "../src";

function expectPointClose(actual: Vec2, expected: Vec2): void {
  expect(actual.x).toBeCloseTo(expected.x, 9);
  expect(actual.y).toBeCloseTo(expected.y, 9);
}

describe("mat2d", () => {
  it("birim matris noktayı değiştirmez", () => {
    expect(transformPoint(IDENTITY, vec2(3, -4))).toEqual(vec2(3, -4));
  });

  it("multiply önce sağdaki matrisi uygular", () => {
    // Önce 2 kat ölçekle, sonra (10, 0) taşı.
    const m = multiply(translation(10, 0), scaling(2));
    expect(transformPoint(m, vec2(1, 1))).toEqual(vec2(12, 2));
  });

  it("90 derece döndürme", () => {
    expectPointClose(transformPoint(rotation(Math.PI / 2), vec2(1, 0)), vec2(0, 1));
  });

  it("invert ters dönüşümü verir", () => {
    const m: Mat2D = multiply(translation(5, -3), multiply(rotation(0.7), scaling(2, 3)));
    const inv = invert(m);
    expect(inv).not.toBeNull();
    if (!inv) return;
    const p = vec2(7, 11);
    expectPointClose(transformPoint(inv, transformPoint(m, p)), p);
  });

  it("sıfır ölçekli matrisin tersi yoktur", () => {
    expect(invert(scaling(0))).toBeNull();
  });
});
