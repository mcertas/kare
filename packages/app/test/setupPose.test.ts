import {
  addAction,
  addLayer,
  createAction,
  createBoneLayer,
  createDocument,
  createVectorLayer,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { actionBanner, setupPoseBanner } from "../src/setupPose";

describe("setupPoseBanner", () => {
  const plain = createDocument();
  const rig = createBoneLayer("İskelet");
  const drawing = createVectorLayer("Çizim");
  let doc = addLayer(plain, rig, null, 1).apply(plain);
  doc = addLayer(doc, drawing, rig.id, 0).apply(doc);

  it("0. karede kemik katmanında ve altındaki katmanda gösterilir", () => {
    expect(setupPoseBanner(doc, rig.id, 0)).toMatch(/Setup pose/);
    expect(setupPoseBanner(doc, drawing.id, 0)).toMatch(/Setup pose/);
  });

  it("başka karede veya iskelet dışındaki katmanda gösterilmez", () => {
    expect(setupPoseBanner(doc, rig.id, 1)).toBeNull();
    expect(setupPoseBanner(doc, plain.layers[0]?.id ?? null, 0)).toBeNull();
    expect(setupPoseBanner(doc, null, 0)).toBeNull();
  });
});

describe("actionBanner", () => {
  it("düzenlenen aksiyonu adıyla, 0. karede kilitli olduğunu söyler", () => {
    const action = createAction("Göz kırp");
    const doc = addAction(createDocument(), action).apply(createDocument());
    expect(actionBanner(doc, action.id, 0)).toMatch(/Göz kırp.*rest pose/);
    expect(actionBanner(doc, action.id, 3)).toMatch(/Changes go into the action/);
    expect(actionBanner(doc, "yok", 3)).toBeNull();
  });
});
