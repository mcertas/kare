import {
  actionView,
  addPaletteSet,
  addSwatch,
  addAction,
  addAudioTrack,
  addBrush,
  commitActionView,
  createAction,
  addBone,
  addDrawingAtFrame,
  addLayer,
  addScene,
  addMarker,
  addShape,
  addTexture,
  bindLayer,
  createAudioTrack,
  createBone,
  createBoneLayer,
  createParticleLayer,
  createDocument,
  createTextLayer,
  createNoteLayer,
  setCameraValues,
  setPerspective,
  defaultPerspective,
  createDocumentBrush,
  createDocumentTexture,
  createGroupLayer,
  EMPTY_ANIMATION,
  createImageLayer,
  createRasterLayer,
  createMarker,
  createPoint,
  createShape,
  createSwitchLayer,
  createVectorLayer,
  createWarpLayer,
  createWarpMesh,
  setShapeStyle,
  setWarpPointPositions,
  flexiBindLayer,
  FORMAT_VERSION,
  setBoneConstraints,
  setBoneValues,
  setPointWeights,
  strokeBrush,
  setKeysParams,
  setLayerValues,
  setPointPositions,
  type KareDocument,
} from "@kare/core";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  bytesToBase64,
  migrate,
  openProject,
  readJson,
  readKare,
  serializeJson,
  writeKare,
} from "../src";

// 1×1 kırmızı PNG.
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";

/** Şekil, nokta animasyonu, katman animasyonu ve resim içeren doküman. */
function richDocument(): KareDocument {
  let doc = createDocument({ name: "Deneme", fps: 30 });
  const layerId = doc.layers[0]?.id ?? "";
  const shape = createShape([createPoint(0, 0, "p1"), createPoint(100, 0, "p2")], {
    fill: "#ff0000",
  });
  doc = addShape(doc, layerId, shape).apply(doc);
  doc = setPointPositions(doc, layerId, new Map([["p2", { x: 100, y: 50 }]]), 12).apply(doc);
  doc = setLayerValues(doc, layerId, { rotation: 90 }, 24, "Döndür", "ease").apply(doc);
  doc = addLayer(doc, createImageLayer("resim.png", PNG, 1, 1), null, 1).apply(doc);
  return doc;
}

describe("base64", () => {
  it("baytları kayıpsız gidip gelir", () => {
    for (const length of [0, 1, 2, 3, 4, 255]) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 37) % 256);
      expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
    }
  });
});

describe("JSON proje", () => {
  it("kaydet → aç birebir aynı dokümanı verir", () => {
    const doc = richDocument();
    const result = readJson(serializeJson(doc));
    expect(result).toEqual({ ok: true, doc });
  });

  it("canlandırılmış çizim sırası (v2.12) gidip gelir; bozuk değer reddedilir", () => {
    const a = { ...createVectorLayer("A"), id: "a" };
    const b = { ...createVectorLayer("B"), id: "b" };
    const group = { ...createGroupLayer("G", [a, b]), id: "g", animatedOrder: true };
    const base = createDocument();
    const doc: KareDocument = {
      ...base,
      layers: [group],
      animation: {
        ...base.animation,
        layerOrder: { g: { keys: [{ frame: 4, value: "b a", interpolation: "linear" }] } },
      },
    };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const broken = JSON.parse(serializeJson(doc)) as { animation: { layerOrder: unknown } };
    broken.animation.layerOrder = {
      g: { keys: [{ frame: 4, value: 7, interpolation: "linear" }] },
    };
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });

  it("parçacık katmanı (format 10) gidip gelir; bilinmeyen biçim reddedilir", () => {
    const base = createDocument();
    const layer = { ...createParticleLayer("Rain", "rain", base.meta), id: "rain" };
    const doc: KareDocument = { ...base, layers: [layer] };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const broken = JSON.parse(serializeJson(doc)) as {
      layers: { particles: { shape: string } }[];
    };
    const first = broken.layers[0];
    if (first) first.particles.shape = "star";
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });

  it("renk efektleri (v2.23) gidip gelir; aralık dışı değer reddedilir", () => {
    const a = {
      ...createVectorLayer("A"),
      id: "a",
      effects: {
        hue: 30,
        saturation: 0.5,
        brightness: 1.2,
        tint: { color: "#ff0000", amount: 0.4 },
        glow: { color: "#ffe066", blur: 12, opacity: 0.8 },
      },
    };
    const base = createDocument();
    const doc: KareDocument = {
      ...base,
      layers: [a],
      animation: {
        ...base.animation,
        layers: { a: { tint: { keys: [{ frame: 3, value: 1, interpolation: "linear" }] } } },
      },
    };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const broken = JSON.parse(serializeJson(doc)) as { layers: { effects: { tint: unknown } }[] };
    const first = broken.layers[0];
    if (first) first.effects.tint = { color: "#ff0000", amount: 2 };
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });

  it("fırça dokusu ve ikili fırça (v2.26) gidip gelir; eski dosya dokusuz açılır; bozuk değer reddedilir", () => {
    const base = createDocument();
    const layerId = base.layers[0]?.id ?? "";
    const pencil = strokeBrush("builtin:pencil");
    if (!pencil) throw new Error("pencil yok");
    const shape = createShape([createPoint(0, 0, "g1"), createPoint(50, 0, "g2")], {
      stroke: "#000000",
      brush: {
        ...pencil,
        settings: {
          ...pencil.settings,
          grain: {
            textureId: "builtin:canvas",
            mode: "stamp",
            scale: 2,
            depth: 0.5,
            invert: true,
            brightness: -0.2,
            contrast: 1.5,
          },
          dual: {
            brushId: "builtin:chalk",
            mode: "subtract",
            size: 0.5,
            spacing: 40,
            scatter: 0.2,
            angleJitter: 90,
            sizeJitter: 0.1,
          },
          wet: { mix: 0.4, dilution: 0.2, charge: 12 },
        },
      },
    });
    const doc = addShape(base, layerId, shape).apply(base);
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const broken = serializeJson(doc).replace('"depth": 0.5', '"depth": 3');
    expect(broken).not.toBe(serializeJson(doc));
    expect(readJson(broken).ok).toBe(false);
  });

  it("renk paleti ve şekil bağlantıları (v2.26) gidip gelir; bozuk renk reddedilir", () => {
    const base = createDocument();
    const layerId = base.layers[0]?.id ?? "";
    const shape = createShape([createPoint(0, 0, "c1"), createPoint(50, 0, "c2")], {
      stroke: "#112233",
      strokeSwatch: "sw-ink",
    });
    let doc = addShape(base, layerId, shape).apply(base);
    doc = addSwatch(doc, "Ink", "#112233", "sw-ink").apply(doc);
    doc = addPaletteSet(doc, "Night", "pal-night").apply(doc);
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const broken = serializeJson(doc).replace('"sw-ink": "#112233"', '"sw-ink": "blue"');
    expect(broken).not.toBe(serializeJson(doc));
    expect(readJson(broken).ok).toBe(false);
  });

  it("görünürlük anahtarları (v2.23) gidip gelir; bilinmeyen değer reddedilir", () => {
    const a = { ...createVectorLayer("A"), id: "a" };
    const base = createDocument();
    const doc: KareDocument = {
      ...base,
      layers: [a],
      animation: {
        ...base.animation,
        visibility: {
          a: {
            keys: [
              { frame: 0, value: "visible", interpolation: "step" },
              { frame: 8, value: "hidden", interpolation: "step" },
            ],
          },
        },
      },
    };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const broken = JSON.parse(serializeJson(doc)) as { animation: { visibility: unknown } };
    broken.animation.visibility = {
      a: { keys: [{ frame: 0, value: "maybe", interpolation: "step" }] },
    };
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });

  it("kostümler (v2.12) gidip gelir; bozuk seçim reddedilir", () => {
    const blue = { ...createVectorLayer("Blue"), id: "blue" };
    const shirt = { ...createSwitchLayer("Shirt", [blue]), id: "shirt" };
    const hero = {
      ...createBoneLayer("Hero", [shirt]),
      id: "hero",
      skins: [{ id: "s1", name: "Casual", choices: { shirt: "blue" } }],
      activeSkin: "s1",
    };
    const doc: KareDocument = { ...createDocument(), layers: [hero] };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const broken = JSON.parse(serializeJson(doc)) as {
      layers: { skins: { choices: Record<string, unknown> }[] }[];
    };
    const first = broken.layers[0]?.skins[0];
    if (first) first.choices = { shirt: 3 };
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });

  it("IK bükülme/esneme, dönüşüm ve yol kısıtı (v2.15) gidip gelir; bozuk oran reddedilir", () => {
    const hand = createBone({ length: 50 }, "hand");
    const sword = {
      ...createBone({ x: 100, length: 80 }, "sword"),
      constraints: {
        transform: {
          boneId: "hand",
          rotate: 1,
          translate: 0.5,
          scale: 0,
          offsetAngle: 10,
          offsetX: 100,
          offsetY: 0,
          offsetScale: 1,
        },
      },
    };
    const foot = {
      ...createBone({ parentId: "hand", x: 50, length: 40 }, "foot"),
      constraints: {
        target: {
          boneId: "sword",
          chain: 2,
          bend: "counterclockwise" as const,
          stretch: true,
          squash: true,
        },
        path: { layerId: "track", shapeId: "line", chain: 2, position: 0.25, rotate: 1 },
      },
    };
    const rig = { ...createBoneLayer("Rig"), bones: [hand, sword, foot] };
    const base = createDocument();
    const doc: KareDocument = {
      ...base,
      layers: [rig],
      animation: {
        ...base.animation,
        bones: { foot: { path: { keys: [{ frame: 3, value: 0.5, interpolation: "linear" }] } } },
      },
    };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const broken = JSON.parse(serializeJson(doc)) as {
      layers: { bones: { constraints?: { transform?: { rotate: number } } }[] }[];
    };
    const t = broken.layers[0]?.bones[1]?.constraints?.transform;
    if (t) t.rotate = 2;
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });

  it("bilinmeyen alanları korur (ileri uyumluluk)", () => {
    const doc = { ...richDocument(), gelecekAlan: { a: 1 } };
    const result = readJson(JSON.stringify(doc));
    expect(result.ok && (result.doc as unknown as Record<string, unknown>)["gelecekAlan"]).toEqual({
      a: 1,
    });
  });
});

describe(".kare paketi", () => {
  it("kaydet → aç birebir aynı dokümanı verir; resim ayrı dosyadır", () => {
    const doc = richDocument();
    const bytes = writeKare(doc);
    const entries = unzipSync(bytes);
    expect(Object.keys(entries).sort()).toEqual([
      `assets/${doc.layers[1]?.id}.png`,
      "project.json",
    ]);
    expect(strFromU8(entries["project.json"] ?? new Uint8Array())).not.toContain("base64");
    expect(readKare(bytes)).toEqual({ ok: true, doc });
  });

  it("openProject içeriğe göre biçimi tanır", () => {
    const doc = richDocument();
    expect(openProject(writeKare(doc))).toEqual({ ok: true, doc });
    expect(openProject(strToU8(serializeJson(doc)))).toEqual({ ok: true, doc });
  });

  it("eksik resim dosyasını bildirir", () => {
    const doc = richDocument();
    const entries = unzipSync(writeKare(doc));
    const project = entries["project.json"];
    if (!project) throw new Error();
    const result = readKare(zipSync({ "project.json": project }));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(/Missing files/);
  });
});

describe("bozuk dosyalar çökmeden anlaşılır hata verir", () => {
  const cases: [string, Uint8Array][] = [
    ["boş", new Uint8Array()],
    ["düz metin", strToU8("merhaba")],
    ["JSON dizi", strToU8("[1,2,3]")],
    ["formatVersion yok", strToU8(JSON.stringify({ layers: [] }))],
    ["bozuk zip", Uint8Array.from([0x50, 0x4b, 1, 2, 3])],
    ["project.json'suz zip", zipSync({ "baska.txt": strToU8("x") })],
  ];
  for (const [name, bytes] of cases) {
    it(name, () => {
      const result = openProject(bytes);
      expect(result.ok).toBe(false);
      expect(!result.ok && result.error.length).toBeGreaterThan(5);
    });
  }

  it("alan türü yanlışsa yolunu söyler", () => {
    const doc = JSON.parse(serializeJson(richDocument())) as { layers: { opacity: unknown }[] };
    const first = doc.layers[0];
    if (first) first.opacity = "yarım";
    const result = readJson(JSON.stringify(doc));
    expect(!result.ok && result.error).toMatch(/layers\[0\]\.opacity/);
  });

  it("sırasız anahtarları reddeder", () => {
    const doc = richDocument();
    const layerId = doc.layers[0]?.id ?? "";
    const broken = {
      ...doc,
      animation: {
        ...doc.animation,
        layers: {
          [layerId]: {
            x: {
              keys: [
                { frame: 10, value: 1, interpolation: "linear" },
                { frame: 5, value: 2, interpolation: "linear" },
              ],
            },
          },
        },
      },
    };
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });

  it("tekrar eden kimlikleri reddeder", () => {
    const doc = richDocument();
    const twin = { ...doc, layers: [...doc.layers, doc.layers[0]] };
    const result = readJson(JSON.stringify(twin));
    expect(!result.ok && result.error).toMatch(/same ID/);
  });
});

describe("migrate", () => {
  it("daha yeni format sürümünü reddeder", () => {
    const result = migrate({ formatVersion: 99 });
    expect(!result.ok && result.error).toMatch(/newer version/);
  });

  it("geçişleri sırayla uygular", () => {
    const migrations = {
      1: (d: Record<string, unknown>) => ({ ...d, adim1: true }),
      2: (d: Record<string, unknown>) => ({ ...d, adim2: d["adim1"] }),
    };
    expect(migrate({ formatVersion: 1 }, migrations, 3)).toEqual({
      ok: true,
      doc: { formatVersion: 3, adim1: true, adim2: true },
    });
  });

  it("eksik geçişi bildirir", () => {
    expect(migrate({ formatVersion: 1 }, {}, 2).ok).toBe(false);
  });
});

describe("format 2: kemikler", () => {
  it("v1 dosyası açılınca kemik kanalları eklenir", () => {
    const v1 = JSON.parse(serializeJson(createDocument())) as Record<string, unknown>;
    const animation = { layers: {}, points: {} };
    const result = readJson(JSON.stringify({ ...v1, formatVersion: 1, animation }));
    expect(result.ok && result.doc.formatVersion).toBe(FORMAT_VERSION);
    expect(result.ok && result.doc.animation.bones).toEqual({});
  });

  it("kemik katmanı, alt katmanları ve kemik kanalları kaydedilip aynen açılır", () => {
    let doc = createDocument();
    const layer = { ...createBoneLayer("İskelet"), id: "iskelet" };
    doc = addLayer(doc, layer, null, 1).apply(doc);
    doc = addBone(doc, "iskelet", createBone({ name: "Kol" }, "kol")).apply(doc);
    doc = addBone(doc, "iskelet", createBone({ parentId: "kol", x: 100 }, "el")).apply(doc);
    doc = addLayer(doc, createVectorLayer("Çizim"), "iskelet", 0).apply(doc);
    doc = setBoneValues(doc, "iskelet", "el", { angle: 45 }, 12).apply(doc);
    const drawing = doc.layers[1]?.type === "bone" ? doc.layers[1].children[0] : undefined;
    doc = bindLayer(doc, drawing?.id ?? "", "el").apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
  });

  it("var olmayan ebeveyn ve döngü reddedilir", () => {
    const withBones = (bones: unknown[]) => {
      const doc = createDocument();
      const layer = { ...createBoneLayer("İskelet"), bones };
      return readJson(serializeJson({ ...doc, layers: [layer] } as KareDocument));
    };
    const bad = withBones([createBone({ parentId: "yok" }, "a")]);
    expect(!bad.ok && bad.error).toMatch(/parent that doesn't exist/);
    const loop = withBones([
      createBone({ parentId: "b" }, "a"),
      createBone({ parentId: "a" }, "b"),
    ]);
    expect(!loop.ok && loop.error).toMatch(/its own ancestor/);
  });
});

describe("format 3: switch", () => {
  it("v2 dosyası açılınca switch kanalları eklenir", () => {
    const v2 = JSON.parse(serializeJson(createDocument())) as Record<string, unknown>;
    const animation = { layers: {}, points: {}, bones: {} };
    const result = readJson(JSON.stringify({ ...v2, formatVersion: 2, animation }));
    expect(result.ok && result.doc.animation.switches).toEqual({});
  });

  it("switch katmanı, kare kare çizimleri ve anahtarları kaydedilip aynen açılır", () => {
    let doc = createDocument();
    doc = addLayer(doc, { ...createSwitchLayer("Ağız"), id: "agiz" }, null, 1).apply(doc);
    doc = addDrawingAtFrame(doc, "agiz", 0).command.apply(doc);
    doc = addDrawingAtFrame(doc, "agiz", 6).command.apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
  });
});

describe("ses ve işaretçiler", () => {
  it("ses dosyası pakette ayrı dosya olarak saklanır ve aynen açılır", () => {
    let doc = createDocument();
    doc = addAudioTrack(doc, {
      ...createAudioTrack("ses.mp3", "data:audio/mpeg;base64,SUQz"),
      id: "aud1",
    }).apply(doc);
    doc = addMarker(doc, createMarker(12, "AI", "not")).apply(doc);
    const bytes = writeKare(doc);
    const files = unzipSync(bytes);
    expect(Object.keys(files)).toContain("assets/aud1.mp3");
    const project = JSON.parse(
      strFromU8(files["project.json"] ?? new Uint8Array()),
    ) as KareDocument;
    expect(project.audio[0]?.src).toBe("assets/aud1.mp3");
    expect(readKare(bytes)).toEqual({ ok: true, doc });
  });

  it("ses ve işaretçi alanı olmayan biçim 3 taslağı boş listelerle açılır", () => {
    const draft: Record<string, unknown> = { ...createDocument() };
    delete draft["audio"];
    delete draft["markers"];
    const result = readJson(JSON.stringify(draft));
    expect(result.ok && [result.doc.audio, result.doc.markers]).toEqual([[], []]);
  });
});

describe("format 5: esnek bağlama", () => {
  it("v4 dosyasındaki kemiklere boyun yarısı kadar etki alanı eklenir", () => {
    const doc = createDocument();
    const bone = { ...createBone({ length: 80 }, "kol"), strength: undefined };
    const layer = { ...createBoneLayer("İskelet"), bones: [bone] };
    const v4 = {
      ...JSON.parse(serializeJson({ ...doc, layers: [layer] } as unknown as KareDocument)),
    };
    const opened = readJson(JSON.stringify({ ...v4, formatVersion: 4 }));
    const rig = opened.ok ? opened.doc.layers[0] : undefined;
    expect(rig?.type === "bone" && rig.bones[0]?.strength).toBe(40);
  });

  it("esnek bağlama ve boyanmış ağırlıklar kaydedilip aynen açılır", () => {
    let doc = createDocument();
    doc = addLayer(doc, { ...createBoneLayer("İskelet"), id: "iskelet" }, null, 1).apply(doc);
    doc = addBone(doc, "iskelet", createBone({ strength: 30 }, "kol")).apply(doc);
    const drawing = { ...createVectorLayer("Çizim"), id: "cizim" };
    doc = addLayer(doc, drawing, "iskelet", 0).apply(doc);
    const shape = createShape([createPoint(0, 0, "p1"), createPoint(50, 0, "p2")]);
    doc = addShape(doc, "cizim", shape).apply(doc);
    doc = flexiBindLayer(doc, "cizim", null).apply(doc);
    doc = setPointWeights(doc, "cizim", new Map([["p1", { kol: 0.5 }]])).apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
  });
});

describe("format 7: içe aktarılmış fırçalar", () => {
  it("fırça görüntüsü pakette assets/ altında ayrı dosya; aynen açılır", () => {
    let doc = createDocument();
    const brush = createDocumentBrush("Yıldız", PNG, 1, 1);
    doc = addBrush(doc, brush).apply(doc);
    const packed = writeKare(doc);
    const files = unzipSync(packed);
    const project = JSON.parse(strFromU8(files["project.json"] ?? new Uint8Array())) as {
      brushes: { src: string }[];
    };
    expect(project.brushes[0]?.src).toBe(`assets/${brush.id}.png`);
    expect(files[`assets/${brush.id}.png`]).toBeDefined();
    expect(readKare(packed)).toEqual({ ok: true, doc });
  });

  it("v6 dosyası açılınca boş fırça listesi eklenir", () => {
    const { brushes: _unused, ...v6 } = JSON.parse(serializeJson(createDocument())) as Record<
      string,
      unknown
    >;
    void _unused;
    const opened = readJson(JSON.stringify({ ...v6, formatVersion: 6 }));
    expect(opened.ok && opened.doc.brushes).toEqual([]);
  });
});

describe("v1.4: maske ve patch", () => {
  it("maskeli grup ve patch katmanı kaydedilip aynen açılır", () => {
    const patch = { ...createVectorLayer("Patch"), patch: true };
    const group = {
      ...createGroupLayer("Arm", [createVectorLayer("Mask"), patch]),
      mask: { show: true },
    };
    const doc = { ...createDocument(), layers: [group] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    expect(
      readJson(JSON.stringify({ ...doc, layers: [{ ...group, mask: { show: "yes" } }] })).ok,
    ).toBe(false);
  });
});

describe("v1.5: katman zamanı, cycle ve noise", () => {
  it("katman zamanı ve yeni geçişler kaydedilip aynen açılır; geçersiz hız reddedilir", () => {
    const layer = { ...createVectorLayer("Walker"), timing: { offset: 12, speed: 0.5 } };
    const doc = {
      ...createDocument(),
      layers: [layer],
      animation: {
        ...createDocument().animation,
        layers: {
          [layer.id]: {
            x: {
              keys: [
                { frame: 0, value: 0, interpolation: "noise", params: [5, 3] },
                { frame: 24, value: 0, interpolation: "cycle", params: [24] },
              ],
            },
          },
        },
      },
    };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = (timing: object) =>
      readJson(JSON.stringify({ ...doc, layers: [{ ...layer, timing }] })).ok;
    expect(bad({ offset: 0, speed: 0 })).toBe(false);
    expect(bad({ offset: "late", speed: 1 })).toBe(false);
  });
});

describe("v1.7: kadranla switch, pin ve esneme", () => {
  it("yeni kemik ve switch alanları kaydedilip aynen açılır; geçersiz hacim reddedilir", () => {
    const pin = { ...createBone({ length: 0 }, "Brow"), pin: true };
    const arm = { ...createBone({}, "Arm"), squash: { volume: 0.5 } };
    const mouth = {
      ...createSwitchLayer("Mouth"),
      driver: { boneId: pin.id, from: 0, to: 90 },
    };
    const rig = { ...createBoneLayer("Face"), bones: [pin, arm], children: [mouth] };
    const doc = { ...createDocument(), layers: [rig] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = { ...rig, bones: [pin, { ...arm, squash: { volume: 2 } }] };
    expect(readJson(JSON.stringify({ ...doc, layers: [bad] })).ok).toBe(false);
  });
});

describe("v1.8: metin katmanı", () => {
  it("metin kaydedilip aynen açılır; geçersiz hizalama reddedilir", () => {
    const title = createTextLayer("Title", "Hello\nworld", { x: 10, y: 20 }, { bold: true });
    const doc = { ...createDocument(), layers: [title] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = { ...title, text: { ...title.text, align: "justify" } };
    expect(readJson(JSON.stringify({ ...doc, layers: [bad] })).ok).toBe(false);
  });
});

describe("v1.7: değişen ebeveyn, kemik setleri, gecikme", () => {
  it("yeni alanlar ve ebeveyn kanalı kaydedilip aynen açılır; geçersiz gecikme reddedilir", () => {
    const arm = { ...createBone({}, "Arm"), set: "Front" };
    const hair = { ...createBone({}, "Hair"), delay: { frames: 4, amount: 0.7 } };
    const rig = { ...createBoneLayer("Hero"), bones: [arm, hair], activeSet: "Front" };
    const base = createDocument();
    const doc = {
      ...base,
      layers: [rig],
      animation: {
        ...base.animation,
        switches: { [rig.id]: { keys: [{ frame: 0, value: "Front", interpolation: "step" }] } },
        boneParents: {
          [hair.id]: {
            keys: [
              { frame: 0, value: "", interpolation: "step" },
              { frame: 12, value: arm.id, interpolation: "step" },
            ],
          },
        },
      },
    };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = { ...rig, bones: [arm, { ...hair, delay: { frames: 2.5, amount: 0.5 } }] };
    expect(readJson(JSON.stringify({ ...doc, layers: [bad] })).ok).toBe(false);
  });
});

describe("v1.6: poz kütüphanesi", () => {
  it("kemik katmanındaki pozlar kaydedilip aynen açılır; eksik değer reddedilir", () => {
    const bone = createBone({}, "Arm");
    const pose = {
      id: "pose-1",
      name: "Wave",
      bones: { [bone.id]: { x: 0, y: 0, angle: 45, length: 100, scale: 1 } },
    };
    const rig = { ...createBoneLayer("Hero"), bones: [bone], poses: [pose] };
    const doc = { ...createDocument(), layers: [rig] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const broken = { ...pose, bones: { [bone.id]: { angle: 45 } } };
    expect(readJson(JSON.stringify({ ...doc, layers: [{ ...rig, poses: [broken] }] })).ok).toBe(
      false,
    );
  });
});

describe("v1.6: aksiyon klipleri", () => {
  it("klipler kaydedilip aynen açılır; geçersiz tekrar reddedilir", () => {
    const action = createAction("Wave", null, 12);
    const clip = { id: "clip-1", actionId: action.id, start: 24, repeat: 3, speed: 0.5 };
    const doc = { ...createDocument(), actions: [action], clips: [clip] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = (patch: object) =>
      readJson(JSON.stringify({ ...doc, clips: [{ ...clip, ...patch }] })).ok;
    expect(bad({ repeat: 0 })).toBe(false);
    expect(bad({ start: -1 })).toBe(false);
    expect(bad({ speed: 0 })).toBe(false);
  });
});

describe("v1.5: yol izleme ve çizgi açılması", () => {
  it("yol izleme ve açılma kaydedilip aynen açılır; geçersiz değer reddedilir", () => {
    const road = createShape([createPoint(0, 0), createPoint(100, 0)], {
      strokeStart: 0.1,
      strokeEnd: 0.6,
    });
    const path = { ...createVectorLayer("Road"), shapes: [road] };
    const car = {
      ...createVectorLayer("Car"),
      followPath: { layerId: path.id, shapeId: road.id, progress: 0.5, orient: true },
    };
    const doc = {
      ...createDocument(),
      layers: [path, car],
      animation: {
        ...createDocument().animation,
        layers: { [car.id]: { path: { keys: [{ frame: 0, value: 0, interpolation: "ease" }] } } },
        shapes: {
          [road.id]: { strokeEnd: { keys: [{ frame: 0, value: 0, interpolation: "linear" }] } },
        },
      },
    };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const withCar = (patch: object) =>
      readJson(JSON.stringify({ ...doc, layers: [path, { ...car, ...patch }] })).ok;
    expect(withCar({ followPath: { layerId: path.id, shapeId: road.id, orient: true } })).toBe(
      false,
    );
    const badRoad = { ...path, shapes: [{ ...road, style: { ...road.style, strokeEnd: 2 } }] };
    expect(readJson(JSON.stringify({ ...doc, layers: [badRoad, car] })).ok).toBe(false);
  });
});

describe("v1.4: karışım modu ve efektler", () => {
  it("karışım modu ve efektler kaydedilip aynen açılır; geçersiz değer reddedilir", () => {
    const layer = {
      ...createVectorLayer("Glow"),
      blend: "screen" as const,
      effects: {
        shadow: { x: 4, y: -2, blur: 6, color: "#102030", opacity: 0.5 },
        blur: 2,
        motionBlur: 4,
      },
    };
    const doc = { ...createDocument(), layers: [layer] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = (patch: object) =>
      readJson(JSON.stringify({ ...doc, layers: [{ ...layer, ...patch }] })).ok;
    expect(bad({ blend: "dodge" })).toBe(false);
    expect(bad({ effects: { motionBlur: 2.5 } })).toBe(false);
    expect(bad({ effects: { shadow: { ...layer.effects.shadow, color: "black" } } })).toBe(false);
  });
});

describe("v1.3: gradyan ve doku", () => {
  it("gradyanlı ve dokulu şekil kaydedilip aynen açılır; doku resmi assets/ altında", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    const texture = createDocumentTexture("Paper", PNG, 1, 1);
    doc = addTexture(doc, texture).apply(doc);
    const shape = createShape(
      [createPoint(0, 0), createPoint(50, 0), createPoint(50, 50)],
      {
        fill: "#ff0000",
        fillGradient: {
          type: "radial",
          from: { x: 25, y: 25 },
          to: { x: 50, y: 25 },
          stops: [
            { offset: 0, color: "#ff0000" },
            { offset: 1, color: "#0000ff" },
          ],
        },
        fillTexture: { textureId: texture.id, scale: 0.5, angle: 45, x: 12, y: -3 },
      },
      true,
    );
    doc = addShape(doc, layerId, shape).apply(doc);
    const packed = writeKare(doc);
    const files = unzipSync(packed);
    expect(Object.keys(files).some((name) => name.startsWith(`assets/${texture.id}`))).toBe(true);
    expect(readKare(packed)).toEqual({ ok: true, doc });
  });
});

describe("v1.3: stil kanalları ve titreme", () => {
  it("canlanan renkler ve titreme kaydedilip aynen açılır; geçersiz renk reddedilir", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    const shape = createShape([createPoint(0, 0), createPoint(50, 50)], {
      wobble: { amount: 2, every: 3 },
    });
    doc = addShape(doc, layerId, shape).apply(doc);
    doc = setShapeStyle(doc, layerId, new Set([shape.id]), { stroke: "#ff0000" }, 12).apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const broken = JSON.parse(serializeJson(doc)) as {
      animation: { shapes: Record<string, { stroke: { keys: { value: string }[] } }> };
    };
    const key = broken.animation.shapes[shape.id]?.stroke.keys[1];
    if (key) key.value = "red";
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });
});

describe("v1.1: değişken çizgi kalınlığı", () => {
  it("nokta kalınlığı kaydedilip aynen açılır; negatif kalınlık reddedilir", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    const shape = createShape([{ ...createPoint(0, 0), width: 2.5 }, createPoint(50, 50)]);
    doc = addShape(doc, layerId, shape).apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const broken = JSON.parse(serializeJson(doc)) as {
      layers: { shapes: { contours: { points: { width?: number }[] }[] }[] }[];
    };
    const point = broken.layers[0]?.shapes[0]?.contours[0]?.points[0];
    if (point) point.width = -1;
    expect(readJson(JSON.stringify(broken)).ok).toBe(false);
  });
});

describe("format 8: warp katmanı", () => {
  it("çizilen ağ (ADR 0089) kaydedilip aynen açılır; kopuk çizgi reddedilir", () => {
    const grid = createWarpMesh({ x: 0, y: 0, width: 200, height: 100 }, 1, 1);
    const point = (id: string, x: number) => ({ id, x, y: 5, restX: x, restY: 0 });
    const net = { points: [point("na", 0), point("nb", 50)], edges: [["na", "nb"] as const] };
    const open = (edges: readonly (readonly [string, string])[]) =>
      readJson(
        serializeJson({
          ...createDocument(),
          layers: [createWarpLayer("Warp", { ...grid, net: { ...net, edges } }, [])],
        }),
      );
    const result = open(net.edges);
    const layer = result.ok ? result.doc.layers[0] : undefined;
    expect(layer?.type === "warp" && layer.mesh.net).toEqual(net);
    expect(open([["na", "yok"]]).ok).toBe(false);
  });

  it("warp katmanı, ızgarası ve ızgara anahtarları kaydedilip aynen açılır; v7 dosyası açılır", () => {
    const base = createDocument();
    const warp = createWarpLayer(
      "Warp",
      createWarpMesh({ x: 0, y: 0, width: 200, height: 100 }, 2, 2),
      [...base.layers],
    );
    let doc: KareDocument = { ...base, layers: [warp] };
    const pointId = warp.mesh.points[4]?.id ?? "";
    doc = setWarpPointPositions(doc, warp.id, new Map([[pointId, { x: 120, y: 40 }]]), 10).apply(
      doc,
    );
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const v7 = { ...JSON.parse(serializeJson(createDocument())), formatVersion: 7 };
    const opened = readJson(JSON.stringify(v7));
    expect(opened.ok && opened.doc.formatVersion).toBe(FORMAT_VERSION);
  });

  it("nokta sayısı ızgaraya uymayan warp katmanı reddedilir", () => {
    const warp = createWarpLayer(
      "Warp",
      createWarpMesh({ x: 0, y: 0, width: 10, height: 10 }, 2, 2),
    );
    const broken = {
      ...createDocument(),
      layers: [{ ...warp, mesh: { ...warp.mesh, points: warp.mesh.points.slice(1) } }],
    };
    const result = readJson(JSON.stringify(broken));
    expect(!result.ok && result.error).toMatch(/Warp mesh must have/);
  });
});

describe("format 7: fırçalar", () => {
  it("fırçalı şekil kaydedilip aynen açılır; v6 dosyası açılır", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    const brush = strokeBrush("builtin:chalk");
    const shape = createShape([createPoint(0, 0), createPoint(50, 50)], { brush });
    doc = addShape(doc, layerId, shape).apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const v6 = { ...JSON.parse(serializeJson(createDocument())), formatVersion: 6 };
    const opened = readJson(JSON.stringify(v6));
    expect(opened.ok && opened.doc.formatVersion).toBe(FORMAT_VERSION);
  });
});

describe("format 6: aksiyonlar", () => {
  it("v5 dosyası açılınca boş aksiyon listesi eklenir", () => {
    const { actions: _unused, ...v5 } = JSON.parse(serializeJson(createDocument())) as Record<
      string,
      unknown
    >;
    void _unused;
    const opened = readJson(JSON.stringify({ ...v5, formatVersion: 5 }));
    expect(opened.ok && opened.doc.actions).toEqual([]);
  });

  it("aksiyon, kanalları ve sürücüsü kaydedilip aynen açılır", () => {
    let doc = createDocument();
    doc = addLayer(doc, { ...createBoneLayer("İskelet"), id: "iskelet" }, null, 1).apply(doc);
    doc = addBone(doc, "iskelet", createBone({}, "kadran")).apply(doc);
    doc = addBone(doc, "iskelet", createBone({ y: 50 }, "kol")).apply(doc);
    doc = addAction(doc, createAction("Kaldır", { boneId: "kadran", from: 0, to: 90 }, 12)).apply(
      doc,
    );
    const id = doc.actions[0]?.id ?? "";
    let view = actionView(doc, id);
    view = setBoneValues(view, "iskelet", "kol", { angle: 45 }, 12).apply(view);
    doc = commitActionView(doc, id, view, "Lift").apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
  });
});

describe("format 5: kemik kısıtları", () => {
  it("açı sınırı, takip ve IK hedefi kaydedilip aynen açılır", () => {
    let doc = createDocument();
    doc = addLayer(doc, { ...createBoneLayer("İskelet"), id: "iskelet" }, null, 1).apply(doc);
    doc = addBone(doc, "iskelet", createBone({}, "ust")).apply(doc);
    doc = addBone(doc, "iskelet", createBone({ parentId: "ust", x: 100 }, "alt")).apply(doc);
    doc = addBone(doc, "iskelet", createBone({ x: 150, y: 50 }, "hedef")).apply(doc);
    doc = setBoneConstraints(doc, "iskelet", "alt", {
      minAngle: -90,
      maxAngle: 0,
      follow: { boneId: "ust", ratio: 0.5 },
      target: { boneId: "hedef", chain: 2 },
    }).apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
  });
});

describe("format 4: geçiş ayarları", () => {
  it("anahtar ayarları kaydedilip aynen açılır; v3 dosyası açılır", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    doc = setLayerValues(doc, layerId, { x: 50 }, 10, "Move", "bezier").apply(doc);
    doc = setKeysParams(
      doc,
      [{ channel: { kind: "layer", layerId, property: "x" }, frame: 0 }],
      [0.1, 0.9, 0.2, 1.3],
    ).apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const v3 = { ...JSON.parse(serializeJson(doc)), formatVersion: 3 };
    const opened = readJson(JSON.stringify(v3));
    expect(opened.ok && opened.doc.formatVersion).toBe(FORMAT_VERSION);
  });
});

describe("v1.9: katman düzenleri", () => {
  it("düzenler kaydedilip aynen açılır; adsız düzen reddedilir", () => {
    const base = createDocument();
    const layerId = base.layers[0]?.id ?? "";
    const comp = { id: "comp-1", name: "Background", layers: [layerId] };
    const doc = { ...base, comps: [comp] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const bad = readJson(JSON.stringify({ ...doc, comps: [{ ...comp, name: 3 }] }));
    expect(bad.ok).toBe(false);
  });
});

describe("v1.9: not katmanı", () => {
  it("not kaydedilip aynen açılır; geçersiz genişlik reddedilir", () => {
    const layer = createNoteLayer("Note 1", "Fix the arm\nat frame 40", { x: 10, y: 20 });
    const doc = { ...createDocument(), layers: [layer] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = { ...layer, note: { ...layer.note, width: 0 } };
    expect(readJson(JSON.stringify({ ...doc, layers: [bad] })).ok).toBe(false);
  });
});

describe("v1.10: kamera", () => {
  it("kamera ve kanalları kaydedilip aynen açılır; sıfır yakınlık reddedilir", () => {
    let doc = createDocument();
    doc = setCameraValues(doc, { x: 40, rotation: 5 }, 0).apply(doc);
    doc = setCameraValues(doc, { zoom: 2 }, 24, "Zoom camera", "linear").apply(doc);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const bad = { ...doc, camera: { ...doc.camera, zoom: 0 } };
    expect(readJson(JSON.stringify(bad)).ok).toBe(false);
  });
});

describe("v1.10: derinlik", () => {
  it("parallax kaydedilip aynen açılır; aralık dışı reddedilir", () => {
    const base = createDocument();
    const layer = { ...createVectorLayer("Back"), parallax: 0.4 };
    const doc = { ...base, layers: [layer] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = { ...doc, layers: [{ ...layer, parallax: 50 }] };
    expect(readJson(JSON.stringify(bad)).ok).toBe(false);
  });
});

describe("v1.14: taslak katmanı", () => {
  it("guide kaydedilip aynen açılır; boolean değilse reddedilir", () => {
    const base = createDocument();
    const layer = { ...createVectorLayer("Sketch"), guide: true };
    const doc = { ...base, layers: [layer] };
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    const bad = { ...doc, layers: [{ ...layer, guide: "yes" }] };
    expect(readJson(JSON.stringify(bad)).ok).toBe(false);
  });
});

describe("v2.0: raster katmanı (format 9)", () => {
  const rasterDoc = () => {
    const base = createDocument({ width: 64, height: 32 });
    const layer = createRasterLayer("Paint", base.meta);
    const empty = { id: "drw_empty", src: "" };
    const painted = { ...layer, drawings: [{ id: "drw_a", src: PNG }, empty], current: "drw_a" };
    return { ...base, layers: [painted] };
  };

  it("çizimler pakette ayrı PNG dosyası olur, boş çizim dosyasız; aynen açılır", () => {
    const doc = rasterDoc();
    const bytes = writeKare(doc);
    const entries = Object.keys(unzipSync(bytes)).filter((p) => p.startsWith("assets/"));
    expect(entries).toEqual([`assets/${doc.layers[0]?.id}-drw_a.png`]);
    expect(readKare(bytes)).toEqual({ ok: true, doc });
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
  });

  it("boyutu bozuk raster katmanı reddedilir", () => {
    const doc = rasterDoc();
    const bad = { ...doc, layers: [{ ...doc.layers[0], width: 0 }] };
    expect(readJson(JSON.stringify(bad)).ok).toBe(false);
  });

  it("format 8 dosyası 9'a (ve oradan güncel sürüme) geçer", () => {
    const result = migrate({ formatVersion: 8, layers: [] }, undefined, 9);
    expect(result).toEqual({ ok: true, doc: { formatVersion: 9, layers: [] } });
  });

  it("format 9 dosyası 10'a geçer (v2.24, parçacıklar); değişen bir şey yok", () => {
    const result = migrate({ formatVersion: 9, layers: [] });
    expect(result).toEqual({ ok: true, doc: { formatVersion: 10, layers: [] } });
  });
});

describe("v2.0: bağlı semboller", () => {
  const symbolDoc = () => {
    const base = createDocument({ width: 64, height: 32 });
    const art = { ...createRasterLayer("Paint", base.meta), id: "art" };
    const painted = { ...art, drawings: [{ id: "drw_a", src: PNG }], current: "drw_a" };
    const def = {
      id: "sym_a",
      name: "Wheel",
      layers: [painted],
      animation: EMPTY_ANIMATION,
      duration: 12,
    };
    const instance = {
      ...createVectorLayer("Wheel"),
      type: "symbol" as const,
      symbolId: "sym_a",
      shapes: undefined,
    };
    const { shapes: _s, ...layer } = instance;
    void _s;
    return { ...base, layers: [layer], symbols: [def] } as KareDocument;
  };

  it("semboller ve içlerindeki resimler kaydedilip aynen açılır", () => {
    const doc = symbolDoc();
    const bytes = writeKare(doc);
    const entries = Object.keys(unzipSync(bytes)).filter((p) => p.startsWith("assets/"));
    expect(entries).toEqual(["assets/art-drw_a.png"]);
    expect(readKare(bytes)).toEqual({ ok: true, doc });
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
  });

  it("sembolün içindeki kimlik dokümandakiyle çakışırsa reddedilir", () => {
    const doc = symbolDoc();
    const clash = { ...doc, layers: [{ ...doc.layers[0], id: "art" }] };
    const result = readJson(JSON.stringify(clash));
    expect(result.ok).toBe(false);
  });
});

describe("v2.0: birden çok sahne", () => {
  const twoScenes = () => {
    const base = createDocument({ width: 64, height: 32 });
    const art = { ...createRasterLayer("Paint", base.meta), id: "art" };
    const painted = { ...art, drawings: [{ id: "drw_a", src: PNG }], current: "drw_a" };
    const withArt = { ...base, layers: [painted] };
    return addScene(withArt, "Outro").command.apply(withArt);
  };

  it("etkin olmayan sahnenin resimleri pakete girer; sahneler aynen açılır", () => {
    const doc = twoScenes();
    expect(doc.scenes?.map((s) => s.name)).toEqual(["Scene 1", "Outro"]);
    const bytes = writeKare(doc);
    const entries = Object.keys(unzipSync(bytes)).filter((p) => p.startsWith("assets/"));
    expect(entries).toEqual(["assets/art-drw_a.png"]);
    expect(readKare(bytes)).toEqual({ ok: true, doc });
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
  });

  it("etkin sahne tam olarak bir tane olmalı", () => {
    const doc = twoScenes();
    const bad = { ...doc, scenes: doc.scenes?.map((s) => ({ id: s.id, name: s.name })) };
    expect(readJson(JSON.stringify(bad)).ok).toBe(false);
  });
});

describe("v2.26: perspektif kılavuzu", () => {
  it("kılavuz sahneleriyle kaydedilip aynen açılır; geçersiz tür reddedilir", () => {
    let doc = createDocument();
    doc = setPerspective(doc, defaultPerspective(2, doc.meta)).apply(doc);
    doc = addScene(doc).command.apply(doc);
    doc = setPerspective(doc, defaultPerspective(3, doc.meta)).apply(doc);
    expect(doc.scenes?.[0]?.content?.perspective?.kind).toBe(2);
    expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const bad = { ...doc, perspective: { ...doc.perspective, kind: 4 } };
    expect(readJson(JSON.stringify(bad)).ok).toBe(false);
  });
});
