// Eski sürümlerin örnek dosyalarını üretir (test/fixtures/). Her yayın etiketinin kendi
// koduyla çalışır: `make-fixtures.mjs` etiketi geçici bir worktree'ye açar, bu dosyayı oraya
// `packages/io/test/zz-fixture.test.mjs` olarak kopyalar ve Vitest ile çalıştırır. Eski
// sürümlerin API'leri farklı olduğundan özellikler var olup olmadıklarına bakılarak eklenir.
import * as core from "@kare/core";
import * as io from "@kare/io";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "vitest";

// 2×2 PNG (kırmızı, yeşil, mavi, beyaz) ve 8 örneklik sessiz WAV.
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGP4z8DAAMIM/////w8AH+4F+7C4l8kAAAAASUVORK5CYII=";
const WAV =
  "data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==";

const has = (name) => typeof core[name] === "function";
const smooth = (x, y) => ({ ...core.createPoint(x, y), mode: "auto" });

it("örnek dosya", () => {
  const out = process.env.KARE_FIXTURE_OUT;
  if (!out) throw new Error("KARE_FIXTURE_OUT yok");
  const version = process.env.KARE_FIXTURE_TAG ?? "unknown";
  let doc = core.createDocument({ name: `Sample ${version}`, duration: 48 });
  const run = (command) => {
    doc = command.apply(doc);
  };
  const add = (layer, parentId = null) => {
    const parent = parentId === null ? null : core.findLayer(doc, parentId);
    const index = parent ? parent.children.length : doc.layers.length;
    run(core.addLayer(doc, layer, parentId, index));
    return layer.id;
  };

  // v0.6: şekiller, eğri, katman ve nokta anahtarları, grup ve resim.
  const drawing = doc.layers[0].id;
  const square = core.createShape(
    [
      core.createPoint(100, 100),
      core.createPoint(300, 100),
      core.createPoint(300, 300),
      core.createPoint(100, 300),
    ],
    { fill: "#ffc83d", stroke: "#16171b", strokeWidth: 4 },
    true,
  );
  run(core.addShape(doc, drawing, square));
  const wave = core.createShape([smooth(400, 200), smooth(500, 120), smooth(600, 220)], {
    fill: null,
    stroke: "#3d74ff",
    strokeWidth: 6,
  });
  run(core.addShape(doc, drawing, wave));
  run(core.setLayerValues(doc, drawing, { x: 200, rotation: 15 }, 24, "Move", "ease"));
  const corner = square.contours[0].points[0].id;
  run(core.setPointPositions(doc, drawing, new Map([[corner, { x: 80, y: 60 }]]), 12, "linear"));
  const group = add(core.createGroupLayer("Group"));
  add(core.createImageLayer("Picture", PNG, 2, 2), group);

  // v0.8: kemik katmanı, kemikler, katı bağlama, kemik anahtarı.
  let rig = null;
  let arm = null;
  if (has("createBoneLayer")) {
    rig = add(core.createBoneLayer("Skeleton"));
    const upper = core.createBone({ name: "Upper", x: 800, y: 400, length: 120 });
    const lower = core.createBone({ name: "Lower", parentId: upper.id, x: 120, length: 100 });
    run(core.addBone(doc, rig, upper));
    run(core.addBone(doc, rig, lower));
    arm = lower.id;
    const limb = add(core.createVectorLayer("Arm"), rig);
    run(
      core.addShape(
        doc,
        limb,
        core.createShape([core.createPoint(800, 390), core.createPoint(1040, 410)], {
          fill: null,
          stroke: "#e53935",
          strokeWidth: 12,
        }),
      ),
    );
    run(core.bindLayer(doc, limb, upper.id));
    run(core.setBoneValues(doc, rig, upper.id, { angle: 30 }, 24, "Bend", "ease"));
    // v0.11: esnek bağlama ve kısıt.
    if (has("flexiBindLayer")) {
      const body = add(core.createVectorLayer("Body"), rig);
      run(
        core.addShape(
          doc,
          body,
          core.createShape([smooth(780, 380), smooth(900, 360), smooth(1000, 420)], {
            fill: null,
            stroke: "#7cb342",
            strokeWidth: 8,
          }),
        ),
      );
      run(core.flexiBindLayer(doc, body, null));
      run(core.setBoneConstraints(doc, rig, lower.id, { minAngle: -90, maxAngle: 90 }));
    }
  }

  // v0.9: switch katmanı, kare kare çizimler, ses ve işaretçi.
  if (has("createSwitchLayer")) {
    const mouth = add(core.createSwitchLayer("Mouth"));
    for (const [frame, height] of [
      [0, 10],
      [12, 40],
    ]) {
      const { command, layerId } = core.addDrawingAtFrame(doc, mouth, frame);
      run(command);
      run(
        core.addShape(
          doc,
          layerId,
          core.createShape(
            [
              core.createPoint(1200, 600),
              core.createPoint(1300, 600),
              core.createPoint(1300, 600 + height),
              core.createPoint(1200, 600 + height),
            ],
            { fill: "#8e24aa" },
            true,
          ),
        ),
      );
    }
    run(core.addAudioTrack(doc, core.createAudioTrack("Beep", WAV, { startFrame: 6 })));
    run(core.addMarker(doc, core.createMarker(6, "A", "first beat")));
  }

  // v0.10: anahtar geçiş ayarları (Bézier kolları).
  if (has("setKeysParams")) {
    const ref = { channel: { kind: "layer", layerId: drawing, property: "x" }, frame: 0 };
    run(core.setKeysInterpolation(doc, [ref], "bezier"));
    run(core.setKeysParams(doc, [ref], [0.2, 0, 0.8, 1]));
  }

  // v0.12: kadranla sürülen aksiyon.
  if (has("addAction") && rig && arm) {
    const dial = core.createBone({ name: "Dial", x: 100, y: 900, length: 80 });
    run(core.addBone(doc, rig, dial));
    const action = core.createAction("Raise", { boneId: dial.id, from: 0, to: 90 }, 10);
    run(core.addAction(doc, action));
    let view = core.actionView(doc, action.id);
    view = core.setBoneValues(view, rig, arm, { angle: 60 }, 10, "Raise", "linear").apply(view);
    run(core.commitActionView(doc, action.id, view, "Raise"));
  }

  // v0.13: yerleşik ve içe aktarılmış fırçalar.
  if (has("addBrush")) {
    const stamp = core.createDocumentBrush("Stamp", PNG, 2, 2);
    run(core.addBrush(doc, stamp));
    const strokes = add(core.createVectorLayer("Brushed"));
    for (const [y, brush] of [
      [700, core.strokeBrush("builtin:chalk")],
      [760, { id: stamp.id, settings: stamp.defaults }],
    ]) {
      run(
        core.addShape(
          doc,
          strokes,
          core.createShape([smooth(100, y), smooth(300, y - 40), smooth(500, y)], {
            fill: null,
            stroke: "#16171b",
            strokeWidth: 10,
            brush,
          }),
        ),
      );
    }
  }

  // v0.14: warp katmanı ve ızgara anahtarı.
  if (has("wrapInWarpLayer")) {
    const { command, layerId } = core.wrapInWarpLayer(doc, drawing, "Warp");
    run(command);
    const warp = core.findLayer(doc, layerId);
    const middle = warp.mesh.points[12];
    run(
      core.setWarpPointPositions(
        doc,
        layerId,
        new Map([[middle.id, { x: middle.x + 30, y: middle.y }]]),
        24,
      ),
    );
  }

  // v2.0 (format 9): raster katman (iki çizim), bağlı sembol ve iki örneği, ikinci sahne.
  if (has("createRasterLayer")) {
    const paint = add(core.createRasterLayer("Paint", doc.meta));
    const first = core.findLayer(doc, paint).current;
    run(core.paintRaster(doc, paint, first, PNG));
    const { command } = core.addRasterDrawing(doc, paint, 24, { copyCurrent: true });
    run(command);
  }
  if (has("convertToSymbol")) {
    const part = add(core.createVectorLayer("Wheel"));
    run(
      core.addShape(
        doc,
        part,
        core.createShape(
          [smooth(1500, 200), smooth(1600, 300), smooth(1500, 400), smooth(1400, 300)],
          { fill: "#00897b", stroke: null },
          true,
        ),
      ),
    );
    run(core.setLayerValues(doc, part, { rotation: 360 }, 24, "Spin", "linear"));
    const { command, symbolId } = core.convertToSymbol(doc, part);
    run(command);
    run(core.insertSymbolInstance(doc, symbolId, null, doc.layers.length).command);
  }
  // v2.24 (format 10): parçacık katmanı, canlandırılmış sıklık, şekil yayıcı; renk efekti anahtarı.
  if (has("createParticleLayer")) {
    const rain = add(core.createParticleLayer("Rain", "rain", doc.meta));
    run(core.setLayerValues(doc, rain, { rate: 0 }, 24, "Particle settings", "linear"));
    if (has("createShapeEmitterLayer")) {
      const source = core.findLayer(doc, drawing);
      const sparkles = core.createShapeEmitterLayer("Sparkles", source, source.shapes, doc.meta);
      if (sparkles) add(sparkles);
    }
    run(core.setLayerValues(doc, drawing, { hue: 90 }, 24, "Layer effects", "linear"));
  }
  if (has("addScene")) {
    const firstScene = core.activeSceneId(doc);
    run(core.addScene(doc, "Second").command);
    const layer = doc.layers[0].id;
    run(
      core.addShape(
        doc,
        layer,
        core.createShape(
          [core.createPoint(200, 200), core.createPoint(400, 200), core.createPoint(300, 400)],
          { fill: "#fb8c00" },
          true,
        ),
      ),
    );
    // İlk sahne etkin kalır (testler onun özelliklerine bakar).
    run(core.switchScene(doc, core.sceneList(doc)[0]?.id ?? firstScene));
  }

  mkdirSync(out, { recursive: true });
  const name = `format${core.FORMAT_VERSION}-${version}`;
  writeFileSync(join(out, `${name}.kare`), io.writeKare(doc));
  writeFileSync(join(out, `${name}.json`), io.serializeJson(doc));
});
