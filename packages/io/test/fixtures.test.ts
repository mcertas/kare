import { evaluate, flattenLayers, FORMAT_VERSION, type KareDocument } from "@kare/core";
import { describe, expect, it } from "vitest";
import { strToU8 } from "fflate";
import { openProject, readKare, serializeJson, writeKare } from "../src";
import { fixtureNames, readFixture } from "./fixtures";

// Kabul ölçütü (v1.0): v0.6'dan beri her yayının kaydettiği dosya açılır. Örnek dosyalar her
// formatı ilk yazan yayının kendi koduyla üretildi (fixtures/make-fixtures.mjs).

/**
 * Örnek dosyası olan en yeni format. Yeni bir format, onu ilk yazan yayının etiketi atılmadan
 * örneklenemez; geliştirme sırasında bu bir eksik kalır, yayımda make-fixtures.mjs ile örnek
 * eklenir ve bu sayı artar.
 */
const NEWEST_FIXTURE_FORMAT = 10;

/** Dosya adındaki format sürümü: `format5-v0.11.0.kare` → 5. */
const formatOf = (name: string) => Number(/^format(\d+)-/.exec(name)?.[1]);

function open(name: string): KareDocument {
  const result = openProject(readFixture(name));
  if (!result.ok) throw new Error(`${name}: ${result.error}`);
  return result.doc;
}

const names = fixtureNames().filter((n) => n.endsWith(".kare") || n.endsWith(".json"));

describe("eski sürümlerin dosyaları", () => {
  it("her format sürümü için .kare ve .json örneği var", () => {
    expect(FORMAT_VERSION - NEWEST_FIXTURE_FORMAT).toBeLessThanOrEqual(1);
    for (let v = 1; v <= NEWEST_FIXTURE_FORMAT; v++) {
      expect(names.filter((n) => formatOf(n) === v)).toHaveLength(2);
    }
  });

  for (const name of names) {
    describe(name, () => {
      it("açılır, güncel formata geçer ve her karede çizilir", () => {
        const doc = open(name);
        expect(doc.formatVersion).toBe(FORMAT_VERSION);
        for (let frame = 0; frame < doc.meta.duration; frame += 3) {
          const scene = evaluate(doc, frame);
          expect(scene.layers.length).toBeGreaterThan(0);
        }
      });

      it("güncel sürümle kaydedilip aynen açılır", () => {
        const doc = open(name);
        expect(readKare(writeKare(doc))).toEqual({ ok: true, doc });
        expect(openProject(strToU8(serializeJson(doc)))).toEqual({
          ok: true,
          doc,
        });
      });

      it("o sürümün özellikleri korunur", () => {
        const doc = open(name);
        const format = formatOf(name);
        const layers = flattenLayers(doc.layers).map((l) => l.layer);
        const types = new Set(layers.map((l) => l.type));
        expect(types).toContain("vector");
        expect(types).toContain("image");
        expect(Object.keys(doc.animation.points).length).toBeGreaterThan(0);
        if (format >= 2) expect(types).toContain("bone");
        if (format >= 3) {
          expect(types).toContain("switch");
          expect(doc.audio).toHaveLength(1);
          expect(doc.markers).toHaveLength(1);
        }
        const keys = Object.values(doc.animation.layers).flatMap((c) => c.x?.keys ?? []);
        if (format >= 4) expect(keys.some((k) => k.params)).toBe(true);
        const rig = layers.find((l) => l.type === "bone");
        if (format >= 5) expect(rig?.type === "bone" && rig.flexiBindings).toBeTruthy();
        if (format >= 6) expect(doc.actions).toHaveLength(1);
        if (format >= 7) expect(doc.brushes).toHaveLength(1);
        if (format >= 8) expect(types).toContain("warp");
        if (format >= 9) {
          expect(types).toContain("raster");
          expect(types).toContain("symbol");
          expect(doc.symbols).toHaveLength(1);
          expect(doc.scenes?.map((s) => s.name)).toEqual(["Scene 1", "Second"]);
          const raster = layers.find((l) => l.type === "raster");
          expect(raster?.type === "raster" && raster.drawings[0]?.src).toMatch(/^data:image\/png/);
        }
        if (format >= 10) {
          // Parçacıklar (v2.24): yağmur (sıklığı canlandırılmış) ve şekil yayıcı; renk efekti.
          const particles = layers.filter((l) => l.type === "particles");
          expect(particles.map((l) => l.name)).toEqual(["Rain", "Sparkles"]);
          const rain = particles[0];
          expect(rain && doc.animation.layers[rain.id]?.rate?.keys).toHaveLength(2);
          const sparkles = particles[1];
          expect(sparkles?.type === "particles" && sparkles.particles.emitterShape?.mode).toBe(
            "area",
          );
          const channels = Object.values(doc.animation.layers);
          expect(channels.some((c) => c.hue !== undefined)).toBe(true);
        }
        // Gömülü resim, ses ve fırça görüntüleri data URL olarak açılır.
        const image = layers.find((l) => l.type === "image");
        expect(image?.type === "image" && image.src).toMatch(/^data:image\/png;base64,/);
        for (const item of [...doc.audio, ...doc.brushes]) expect(item.src).toMatch(/^data:/);
      });
    });
  }
});
