import { describe, expect, it } from "vitest";
import { edgeIndicator } from "../src";

describe("perspektif kılavuzunun kenar okları (v2.26)", () => {
  it("ekrandaki nokta için ok yok", () => {
    expect(edgeIndicator({ x: 50, y: 60 }, 800, 600)).toBeNull();
  });

  it("yandaki nokta ufkun hizasında, kenardan 14 px içeride; ok noktaya bakar", () => {
    const left = edgeIndicator({ x: -300, y: 240 }, 800, 600);
    expect(left?.at).toEqual({ x: 14, y: 240 });
    expect(Math.abs(left?.angle ?? 0)).toBeCloseTo(Math.PI);
    const right = edgeIndicator({ x: 1400, y: 240 }, 800, 600);
    expect(right?.at).toEqual({ x: 786, y: 240 });
    expect(right?.angle).toBeCloseTo(0);
  });

  it("köşe yönündeki nokta köşeye sıkışır", () => {
    expect(edgeIndicator({ x: 2000, y: 2000 }, 800, 600)?.at).toEqual({ x: 786, y: 586 });
  });
});
