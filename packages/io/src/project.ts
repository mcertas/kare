import { isContainer, type KareDocument, type Layer } from "@kare/core";
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { parseDataUrl, toDataUrl } from "./base64";
import { migrate, type RawDocument } from "./migrate";
import { validateDocument } from "./schema";

export type OpenResult = { ok: true; doc: KareDocument } | { ok: false; error: string };

const PROJECT_ENTRY = "project.json";

/**
 * Açılan dosyaların sınırları (v2.23.1): aşırı büyük ya da zip bombası bir dosya sekmeyi
 * çökertmeden reddedilsin. Ölçülen en büyük gerçek iş (240 çizimlik kare kare) JSON olarak
 * 78 MB, .kare olarak 7,8 MB idi; sınırlar bunun çok üstünde.
 */
export const FILE_LIMITS = {
  /** Açılacak dosyanın (paket ya da JSON) en büyük boyutu. */
  fileBytes: 512 * 1024 * 1024,
  /** Paketin içindeki dosyaların açılmış toplam boyutu. */
  unpackedBytes: 1024 * 1024 * 1024,
  /** Paketteki en çok dosya sayısı. */
  entries: 20_000,
};

export type FileLimits = Readonly<Record<keyof typeof FILE_LIMITS, number>>;

const megabytes = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;

/** Dosya boyutu sınırı aşılıyorsa hata iletisi; yoksa `null`. */
export function fileTooLarge(size: number, limits: FileLimits = FILE_LIMITS): string | null {
  return size > limits.fileBytes
    ? `The file is too large to open (${megabytes(size)}; the limit is ${megabytes(limits.fileBytes)}).`
    : null;
}
const ASSET_DIR = "assets/";

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/webm": "weba",
  "audio/flac": "flac",
};
// Aynı uzantılı birden çok tür varsa (wav) ilki kullanılır.
const MIME_BY_EXTENSION: Record<string, string> = {};
for (const [mime, extension] of Object.entries(EXTENSIONS)) MIME_BY_EXTENSION[extension] ??= mime;

/**
 * Resim katmanlarının ve raster çizimlerinin `src` alanını dönüştürür (iç içe kaplar dahil).
 * `key` pakette tekil dosya adıdır; raster çizim kimlikleri yalnızca katman içinde tekil olduğu
 * için katman kimliğiyle birleştirilir. Boş çizime (`""`) dokunulmaz.
 */
function mapImageSources(
  layers: readonly Layer[],
  edit: (key: string, src: string) => string,
): Layer[] {
  return layers.map((layer) => {
    if (isContainer(layer)) return { ...layer, children: mapImageSources(layer.children, edit) };
    if (layer.type === "image") return { ...layer, src: edit(layer.id, layer.src) };
    if (layer.type === "raster") {
      return {
        ...layer,
        drawings: layer.drawings.map((d) =>
          d.src === "" ? d : { ...d, src: edit(`${layer.id}-${d.id}`, d.src) },
        ),
      };
    }
    return layer;
  });
}

/** Düz JSON proje dosyası (resimler data URL olarak içinde). */
export function serializeJson(doc: KareDocument): string {
  return JSON.stringify(doc, null, 2);
}

/**
 * `.kare` paketi: `project.json` ve resimler, sesler ile fırçalar `assets/` klasöründe ayrı dosyalar
 * olarak bir zip arşivinde. Bunlar zaten sıkıştırılmış olduğu için yeniden sıkıştırılmaz.
 */
export function writeKare(doc: KareDocument): Uint8Array {
  const files: Zippable = {};
  /** Data URL'yi pakette `assets/<kimlik>.<uzantı>` dosyasına çevirir. */
  const toAsset = (id: string, src: string) => {
    const parsed = parseDataUrl(src);
    if (!parsed) return src;
    const path = `${ASSET_DIR}${id}.${EXTENSIONS[parsed.mime] ?? "bin"}`;
    files[path] = [parsed.bytes, { level: 0 }];
    return path;
  };
  const layers = mapImageSources(doc.layers, toAsset);
  const symbols = doc.symbols?.map((s) => ({ ...s, layers: mapImageSources(s.layers, toAsset) }));
  // Diğer sahnelerin resimleri ve sesleri (format 9).
  const scenes = doc.scenes?.map((s) =>
    s.content
      ? {
          ...s,
          content: {
            ...s.content,
            layers: mapImageSources(s.content.layers, toAsset),
            audio: s.content.audio.map((t) => ({ ...t, src: toAsset(t.id, t.src) })),
          },
        }
      : s,
  );
  const audio = doc.audio.map((track) => ({ ...track, src: toAsset(track.id, track.src) }));
  const brushes = doc.brushes.map((brush) => ({ ...brush, src: toAsset(brush.id, brush.src) }));
  const textures = doc.textures?.map((t) => ({ ...t, src: toAsset(t.id, t.src) }));
  const packed = {
    ...doc,
    layers,
    audio,
    brushes,
    ...(textures ? { textures } : {}),
    ...(symbols ? { symbols } : {}),
    ...(scenes ? { scenes } : {}),
  };
  files[PROJECT_ENTRY] = [strToU8(serializeJson(packed)), { level: 6 }];
  return zipSync(files);
}

/** Ham nesneyi (JSON'dan, tarayıcı kaydından) geçirir ve doğrular. */
export function parseDocument(
  raw: unknown,
  resolveAsset?: (path: string) => string | null,
): OpenResult {
  const migrated = migrate(raw);
  if (!migrated.ok) return migrated;
  let doc: RawDocument = migrated.doc;

  if (resolveAsset) {
    const missing: string[] = [];
    /** Paketteki dosya yolunu data URL'ye çevirir; yoksa eksik listesine ekler. */
    const fromAsset = (src: unknown) => {
      if (typeof src !== "string" || !src.startsWith(ASSET_DIR)) return src;
      const url = resolveAsset(src);
      if (url === null) missing.push(src);
      return url ?? src;
    };
    // Doğrulamadan önce; yapısı bozuksa doğrulama zaten hata verecek.
    const layers = doc["layers"];
    if (Array.isArray(layers)) {
      doc = {
        ...doc,
        layers: mapImageSources(layers as Layer[], (_key, src) => fromAsset(src) as string),
      };
    }
    // Sembollerin katmanları (format 9).
    const symbols = doc["symbols"];
    if (Array.isArray(symbols)) {
      doc = {
        ...doc,
        symbols: symbols.map((s: unknown) =>
          typeof s === "object" && s !== null && "layers" in s && Array.isArray(s.layers)
            ? {
                ...s,
                layers: mapImageSources(
                  s.layers as Layer[],
                  (_key, src) => fromAsset(src) as string,
                ),
              }
            : s,
        ),
      };
    }
    // Diğer sahnelerin katmanları ve sesleri (format 9).
    const scenes = doc["scenes"];
    if (Array.isArray(scenes)) {
      doc = {
        ...doc,
        scenes: scenes.map((scene: unknown) => {
          if (typeof scene !== "object" || scene === null || !("content" in scene)) return scene;
          const content = scene.content;
          if (typeof content !== "object" || content === null) return scene;
          const layers = "layers" in content ? content.layers : undefined;
          const audio = "audio" in content ? content.audio : undefined;
          return {
            ...scene,
            content: {
              ...content,
              ...(Array.isArray(layers)
                ? {
                    layers: mapImageSources(
                      layers as Layer[],
                      (_key, src) => fromAsset(src) as string,
                    ),
                  }
                : {}),
              ...(Array.isArray(audio)
                ? {
                    audio: audio.map((t: unknown) =>
                      typeof t === "object" && t !== null && "src" in t
                        ? { ...t, src: fromAsset(t.src) }
                        : t,
                    ),
                  }
                : {}),
            },
          };
        }),
      };
    }
    // Ses izleri ve fırçalar: `src` alanı olan nesneler.
    for (const key of ["audio", "brushes", "textures"] as const) {
      const items = doc[key];
      if (!Array.isArray(items)) continue;
      doc = {
        ...doc,
        [key]: items.map((item: unknown) =>
          typeof item === "object" && item !== null && "src" in item
            ? { ...item, src: fromAsset(item.src) }
            : item,
        ),
      };
    }
    if (missing.length > 0)
      return { ok: false, error: `Missing files in package: ${missing.join(", ")}` };
  }

  const valid = validateDocument(doc);
  return valid.ok
    ? valid
    : { ok: false, error: `The file is corrupt or incomplete:\n${valid.error}` };
}

export function readJson(text: string): OpenResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "Couldn't read the file: not valid JSON." };
  }
  return parseDocument(raw);
}

/** Paketin sınırları aştığını bildirmek için (açma sırasında fırlatılır). */
class TooLarge extends Error {}

export function readKare(bytes: Uint8Array, limits: FileLimits = FILE_LIMITS): OpenResult {
  const large = fileTooLarge(bytes.length, limits);
  if (large) return { ok: false, error: large };
  let entries: Record<string, Uint8Array>;
  try {
    // Dosyalar açılmadan önce bildirilen boyutları toplanır: zip bombası belleği doldurmasın.
    let total = 0;
    let count = 0;
    entries = unzipSync(bytes, {
      filter(file) {
        count++;
        total += file.originalSize;
        if (count > limits.entries || total > limits.unpackedBytes) {
          throw new TooLarge();
        }
        return true;
      },
    });
  } catch (error) {
    if (error instanceof TooLarge) {
      return {
        ok: false,
        error: `The package is too large to open (more than ${megabytes(limits.unpackedBytes)} or ${limits.entries} files unpacked).`,
      };
    }
    return { ok: false, error: "Couldn't read the file: the package (zip) is corrupt." };
  }
  const project = entries[PROJECT_ENTRY];
  if (!project) return { ok: false, error: `${PROJECT_ENTRY} is missing from the package.` };
  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(project));
  } catch {
    return { ok: false, error: `${PROJECT_ENTRY} in the package is not valid JSON.` };
  }
  return parseDocument(raw, (path) => {
    const data = entries[path];
    const extension = path.split(".").pop() ?? "";
    return data
      ? toDataUrl(MIME_BY_EXTENSION[extension] ?? "application/octet-stream", data)
      : null;
  });
}

/** İçeriğe bakarak `.kare` (zip) ya da `.json` olarak açar; dosya adı uzantısına güvenmez. */
export function openProject(bytes: Uint8Array, limits: FileLimits = FILE_LIMITS): OpenResult {
  const large = fileTooLarge(bytes.length, limits);
  if (large) return { ok: false, error: large };
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  return isZip ? readKare(bytes, limits) : readJson(strFromU8(bytes));
}
