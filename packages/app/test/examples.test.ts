import { evaluate, findLayer, setBoneValues, type ResolvedVectorLayer } from "@kare/core";
import { serializeJson, readJson } from "@kare/io";
import { describe, expect, it } from "vitest";
import { headTurnExample } from "../src/examples/headTurn";

function noseX(doc: ReturnType<typeof headTurnExample>, frame: number): number {
  const face = evaluate(doc, frame).layers.find(
    (l): l is ResolvedVectorLayer => l.kind === "vector",
  );
  const nose = face?.shapes[5]?.contours[0]?.points[1];
  if (!nose) throw new Error("burun yok");
  return nose.x;
}

describe("Head Turn örneği", () => {
  it("geçerli bir doküman; kaydedilip aynen açılır", () => {
    const doc = headTurnExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
  });

  it("kadran sağa çevrilince yüz sağa, sola çevrilince sola döner", () => {
    const doc = headTurnExample();
    const controls = doc.layers.find((l) => l.type === "bone");
    const dial = controls?.type === "bone" ? controls.bones[0] : undefined;
    if (!controls || !dial || !findLayer(doc, controls.id)) throw new Error("kadran yok");
    const turned = (angle: number) =>
      setBoneValues(doc, controls.id, dial.id, { angle }, 200, "Dial", "linear").apply({
        ...doc,
        meta: { ...doc.meta, duration: 300 },
      });
    const center = noseX(doc, 0);
    expect(noseX(turned(45), 200)).toBeGreaterThan(center + 50);
    expect(noseX(turned(-45), 200)).toBeLessThan(center - 50);
    // Ana animasyonda 36. karede sağa dönük.
    expect(noseX(doc, 36)).toBeGreaterThan(center + 50);
  });
});
