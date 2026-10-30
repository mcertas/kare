import { FORMAT_VERSION } from "@kare/core";

/** Ham (doğrulanmamış) doküman nesnesi. */
export type RawDocument = Record<string, unknown>;

/** Bir sürümden bir sonrakine geçiş; saf olmalı ve girdiyi değiştirmemeli. */
export type Migration = (doc: RawDocument) => RawDocument;

/**
 * `MIGRATIONS[n]`, formatVersion `n` olan dokümanı `n + 1`'e çevirir. Her format değişikliği
 * buraya bir fonksiyon, `docs/file-format.md`'ye bir girdi ve bir test ekler.
 * formatVersion 1 ilk sürüm olduğu için henüz geçiş yok.
 */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {};

export type MigrationResult = { ok: true; doc: RawDocument } | { ok: false; error: string };

export function migrate(
  raw: unknown,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  target: number = FORMAT_VERSION,
): MigrationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "Dosya bir kare projesi değil." };
  }
  let doc = raw as RawDocument;
  const version = doc["formatVersion"];
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: "Dosya bir kare projesi değil (formatVersion yok)." };
  }
  if (version > target) {
    return {
      ok: false,
      error: `Bu dosya kare'nin daha yeni bir sürümüyle kaydedilmiş (format ${version}, bu sürüm ${target}'e kadar açabiliyor).`,
    };
  }
  for (let v = version; v < target; v++) {
    const step = migrations[v];
    if (!step) return { ok: false, error: `Format ${v} → ${v + 1} geçişi bulunamadı.` };
    doc = { ...step(doc), formatVersion: v + 1 };
  }
  return { ok: true, doc };
}
