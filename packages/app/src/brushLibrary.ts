import {
  addBrush,
  addTexture,
  createDocumentBrush,
  createDocumentTexture,
  createId,
  type BrushSettings,
  type DocumentStore,
  type StrokeBrush,
} from "@kare/core";

// Fırça kütüphanesi (v2.26): kare ile gelen telifsiz fırçalar (public/brush-library). Bir fırça
// seçilince uç resmi ve varsa doku resmi projeye eklenir (diğer yüklenen fırçalar gibi projenin
// içinde saklanır, başka bilgisayarda da açılır). Kaynaklar ve lisanslar LICENSES.md'de.

/** Kütüphanedeki bir fırça (library.json). */
export interface LibraryBrush {
  readonly id: string;
  readonly name: string;
  /** Kaynak set (lisans bilgisi için). */
  readonly source: string;
  /** Uç resmi (kütüphane klasöründe). */
  readonly tip: string;
  readonly width: number;
  readonly height: number;
  readonly settings: BrushSettings;
  /** Doku resmi; ayarlardaki doku kimliği eklenen dokuyla değişir. */
  readonly grain?: {
    readonly file: string;
    readonly width: number;
    readonly height: number;
    readonly name: string;
  };
}

/** Kütüphane klasörünün adresi (uygulamayla gelir; masaüstünde internetsiz çalışır). */
export const LIBRARY_URL = `${import.meta.env.BASE_URL}brush-library/`;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** library.json'u doğrular; bozuk girdiler atlanır. Saf; test edilir. */
export function parseLibrary(data: unknown): LibraryBrush[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((item): LibraryBrush[] => {
    if (!isRecord(item)) return [];
    const { id, name, source, tip, width, height, settings, grain } = item;
    if (
      typeof id !== "string" ||
      typeof name !== "string" ||
      typeof source !== "string" ||
      typeof tip !== "string" ||
      typeof width !== "number" ||
      typeof height !== "number" ||
      !isRecord(settings) ||
      typeof settings["spacing"] !== "number"
    ) {
      return [];
    }
    const validGrain =
      isRecord(grain) &&
      typeof grain["file"] === "string" &&
      typeof grain["width"] === "number" &&
      typeof grain["height"] === "number" &&
      typeof grain["name"] === "string";
    return [
      {
        id,
        name,
        source,
        tip,
        width,
        height,
        settings: settings as unknown as BrushSettings,
        ...(validGrain
          ? {
              grain: {
                file: grain["file"] as string,
                width: grain["width"] as number,
                height: grain["height"] as number,
                name: grain["name"] as string,
              },
            }
          : {}),
      },
    ];
  });
}

let cached: Promise<LibraryBrush[]> | null = null;

/** Kütüphanenin fırçaları (bir kez okunur). */
export function loadLibrary(): Promise<LibraryBrush[]> {
  cached ??= fetch(`${LIBRARY_URL}library.json`)
    .then((r) => (r.ok ? r.json() : []))
    .then((data: unknown) => parseLibrary(data))
    .catch(() => {
      cached = null;
      return [];
    });
  return cached;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the brush"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

async function fileUrl(file: string): Promise<string> {
  const response = await fetch(`${LIBRARY_URL}${file}`);
  if (!response.ok) throw new Error(`Couldn't load ${file}`);
  return blobToDataUrl(await response.blob());
}

/**
 * Kütüphanedeki fırçayı projeye ekler (tek geri alma adımı) ve fırçayı döndürür. Aynı fırça
 * projede zaten varsa (aynı ad ve resim) yeniden eklenmez, o seçilir.
 */
export async function addLibraryBrush(
  store: DocumentStore,
  entry: LibraryBrush,
  load: (file: string) => Promise<string> = fileUrl,
): Promise<StrokeBrush> {
  const tip = await load(entry.tip);
  const doc = store.getState().doc;
  const existing = doc.brushes.find((b) => b.name === entry.name && b.src === tip);
  if (existing) return { id: existing.id, settings: existing.defaults };
  const transaction = createId("tx");
  let settings = entry.settings;
  if (entry.grain && settings.grain) {
    const src = await load(entry.grain.file);
    const known = (store.getState().doc.textures ?? []).find((t) => t.src === src);
    let textureId = known?.id;
    if (!textureId) {
      const texture = createDocumentTexture(
        entry.grain.name,
        src,
        entry.grain.width,
        entry.grain.height,
      );
      store.execute(addTexture(store.getState().doc, texture), transaction);
      textureId = texture.id;
    }
    settings = { ...settings, grain: { ...settings.grain, textureId } };
  }
  const brush = {
    ...createDocumentBrush(entry.name, tip, entry.width, entry.height),
    defaults: settings,
  };
  store.execute(addBrush(store.getState().doc, brush), transaction);
  return { id: brush.id, settings };
}
