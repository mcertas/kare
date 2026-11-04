import { describe, expect, it } from "vitest";
import {
  createDocument,
  createVectorLayer,
  evaluate,
  setLayerLook,
  setLayerValues,
  type KareDocument,
} from "../src";

function doc(): KareDocument {
  return { ...createDocument(), layers: [{ ...createVectorLayer("Ball"), id: "ball" }] };
}

const shadow = { x: 2, y: 3, blur: 4, color: "#112233", opacity: 0.5 };

describe("katman efektleri", () => {
  it("karışım modu ve efektler yazılır, sahneye taşınır ve geri alınır", () => {
    const base = doc();
    const command = setLayerLook(base, "ball", { blend: "multiply", effects: { shadow, blur: 2 } });
    const next = command.apply(base);
    const ball = evaluate(next, 0).layers[0];
    expect(ball?.blend).toBe("multiply");
    expect(ball?.effects).toEqual({ shadow, blur: 2 });
    expect(command.revert(next)).toEqual(base);
    expect(evaluate(base, 0).layers[0]).toMatchObject({ blend: "normal", effects: null });
  });

  it("normal karışım ve boş/kapatılmış efektler kayıttan çıkar", () => {
    const base = doc();
    const looked = setLayerLook(base, "ball", { blend: "screen", effects: { blur: 3 } }).apply(
      base,
    );
    const cleared = setLayerLook(looked, "ball", {
      blend: "normal",
      effects: { blur: undefined, shadow: undefined },
    }).apply(looked);
    expect(cleared.layers[0]).not.toHaveProperty("blend");
    expect(cleared.layers[0]).not.toHaveProperty("effects");
    const partial = setLayerLook(looked, "ball", {
      effects: { blur: 3, shadow: undefined },
    }).apply(looked);
    expect(partial.layers[0]?.effects).toEqual({ blur: 3 });
    expect(partial.layers[0]?.blend).toBe("screen");
    expect(() => setLayerLook(base, "missing", { blend: "add" })).toThrow();
  });

  it("hareket bulanıklığı önceki karelerin sahnelerini ekler (0. kareden öncesi yok)", () => {
    let d = doc();
    d = setLayerValues(d, "ball", { x: 0 }, 0, "Move", "linear").apply(d);
    d = setLayerValues(d, "ball", { x: 100 }, 10, "Move", "linear").apply(d);
    expect(evaluate(d, 5).trails).toBeUndefined();

    d = setLayerLook(d, "ball", { effects: { motionBlur: 3 } }).apply(d);
    const scene = evaluate(d, 5);
    expect(scene.trails?.map((t) => t.frame)).toEqual([4, 3, 2]);
    expect(scene.trails?.[0]?.layers[0]?.transform.x).toBeCloseTo(40);
    expect(scene.trails?.[0]?.trails).toBeUndefined();
    expect(evaluate(d, 1).trails?.map((t) => t.frame)).toEqual([0]);
    expect(evaluate(d, 0).trails).toBeUndefined();
  });
});
