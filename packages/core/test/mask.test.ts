import { describe, expect, it } from "vitest";
import {
  createDocument,
  createGroupLayer,
  createVectorLayer,
  evaluate,
  setGroupMask,
  setPatchLayer,
  type KareDocument,
} from "../src";

function doc(): KareDocument {
  const mask = { ...createVectorLayer("Eye white"), id: "white" };
  const pupil = { ...createVectorLayer("Pupil"), id: "pupil" };
  const eye = { ...createGroupLayer("Eye", [mask, pupil]), id: "eye" };
  return { ...createDocument(), layers: [eye] };
}

describe("grup maskesi ve patch katmanı", () => {
  it("maske ayarı sahneye taşınır; kaldırılınca alan da kalkar; geri alınır", () => {
    const base = doc();
    const command = setGroupMask(base, "eye", { show: false });
    const masked = command.apply(base);
    const group = evaluate(masked, 0).layers.find((l) => l.id === "eye");
    expect(group?.kind === "group" && group.mask).toEqual({ show: false });
    const removed = setGroupMask(masked, "eye", null).apply(masked);
    expect(removed.layers[0]).not.toHaveProperty("mask");
    expect(command.revert(masked)).toEqual(base);
    expect(() => setGroupMask(base, "pupil", { show: true })).toThrow();
  });

  it("patch bayrağı vektör katmanına yazılır ve sahnede görünür", () => {
    const base = doc();
    const patched = setPatchLayer(base, "pupil", true).apply(base);
    const pupil = evaluate(patched, 0).layers.find((l) => l.id === "pupil");
    expect(pupil?.kind === "vector" && pupil.patch).toBe(true);
    const normal = setPatchLayer(patched, "pupil", false).apply(patched);
    const back = evaluate(normal, 0).layers.find((l) => l.id === "pupil");
    expect(back?.kind === "vector" && back.patch).toBe(false);
  });
});
