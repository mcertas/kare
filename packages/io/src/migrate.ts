import { DEFAULT_STRENGTH_RATIO, FORMAT_VERSION } from "@kare/core";

/** Ham (doğrulanmamış) doküman nesnesi. */
export type RawDocument = Record<string, unknown>;

/** Bir sürümden bir sonrakine geçiş; saf olmalı ve girdiyi değiştirmemeli. */
export type Migration = (doc: RawDocument) => RawDocument;

/**
 * `MIGRATIONS[n]`, formatVersion `n` olan dokümanı `n + 1`'e çevirir. Her format değişikliği
 * buraya bir fonksiyon, `docs/file-format.md`'ye bir girdi ve bir test ekler.
 */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  // 1 → 2 (v0.8): kemik katmanı ve `animation.bones` kemik kanalları eklendi.
  1: (doc) => {
    const animation = doc["animation"];
    if (typeof animation !== "object" || animation === null || Array.isArray(animation)) return doc;
    return { ...doc, animation: { bones: {}, ...animation } };
  },
  // 2 → 3 (v0.9): switch katmanı, `animation.switches` kanalları, ses izleri ve işaretçiler.
  2: (doc) => {
    const animation = doc["animation"];
    if (typeof animation !== "object" || animation === null || Array.isArray(animation)) return doc;
    return { audio: [], markers: [], ...doc, animation: { switches: {}, ...animation } };
  },
  // 3 → 4 (v0.10): anahtarlara isteğe bağlı geçiş ayarları (`params`) eklendi; mevcut
  // anahtarlar olduğu gibi geçerli.
  3: (doc) => doc,
  // 4 → 5 (v0.11): kemiklere esnek bağlamanın etki alanı (`strength`, boyun yarısı) eklendi;
  // kemik katmanlarına isteğe bağlı `flexiBindings` ve `pointWeights`.
  4: (doc) => {
    const layers = doc["layers"];
    return Array.isArray(layers) ? { ...doc, layers: layers.map(addBoneStrength) } : doc;
  },
  // 5 → 6 (v0.12): aksiyonlar (`actions`) eklendi; eski dosyalarda boş.
  5: (doc) => ({ actions: [], ...doc }),
  // 6 → 7 (v0.13): şekil stiline isteğe bağlı fırça (`style.brush`) ve dokümana içe aktarılmış
  // fırçalar (`brushes`) eklendi; mevcut çizgiler düz çizgi olarak kalır.
  6: (doc) => ({ brushes: [], ...doc }),
  // 7 → 8 (v0.14): warp katmanı (`type: "warp"`, ızgarasıyla) eklendi; eski dosyalarda yok.
  7: (doc) => doc,
  // 8 → 9 (v2.0): raster katmanı (`type: "raster"`, bitmap çizimleriyle) eklendi; eski dosyalarda
  // yok. Format 9, kare 1.x'in okuyamayacağı ilk değişikliktir (ADR 0018, ADR 0043).
  8: (doc) => doc,
  // 9 → 10 (v2.24): parçacık katmanı (`type: "particles"`) eklendi; eski dosyalarda yok. Format
  // 10'u kare 2.23 ve öncesi açamaz (ADR 0066).
  9: (doc) => doc,
};

function isRecord(value: unknown): value is RawDocument {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Katman ağacındaki kemiklere `strength` ekler (varsa dokunmaz). */
function addBoneStrength(layer: unknown): unknown {
  if (!isRecord(layer)) return layer;
  const children = layer["children"];
  const bones = layer["bones"];
  return {
    ...layer,
    ...(Array.isArray(children) ? { children: children.map(addBoneStrength) } : {}),
    ...(Array.isArray(bones)
      ? {
          bones: bones.map((bone: unknown) => {
            if (!isRecord(bone) || "strength" in bone) return bone;
            const length = typeof bone["length"] === "number" ? bone["length"] : 100;
            return { ...bone, strength: length * DEFAULT_STRENGTH_RATIO };
          }),
        }
      : {}),
  };
}

export type MigrationResult = { ok: true; doc: RawDocument } | { ok: false; error: string };

export function migrate(
  raw: unknown,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  target: number = FORMAT_VERSION,
): MigrationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "The file is not a kare project." };
  }
  let doc = raw as RawDocument;
  const version = doc["formatVersion"];
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: "The file is not a kare project (missing formatVersion)." };
  }
  if (version > target) {
    return {
      ok: false,
      error: `This file was saved with a newer version of kare (format ${version}; this version can open up to format ${target}).`,
    };
  }
  for (let v = version; v < target; v++) {
    const step = migrations[v];
    if (!step) return { ok: false, error: `No migration found from format ${v} to ${v + 1}.` };
    doc = { ...step(doc), formatVersion: v + 1 };
  }
  return { ok: true, doc };
}
