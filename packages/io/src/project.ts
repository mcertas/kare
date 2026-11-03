import { isContainer, type KareDocument, type Layer } from "@kare/core";
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { parseDataUrl, toDataUrl } from "./base64";
import { migrate, type RawDocument } from "./migrate";
import { validateDocument } from "./schema";

export type OpenResult = { ok: true; doc: KareDocument } | { ok: false; error: string };

const PROJECT_ENTRY = "project.json";
const ASSET_DIR = "assets/";

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};
const MIME_BY_EXTENSION = Object.fromEntries(Object.entries(EXTENSIONS).map(([m, e]) => [e, m]));

/** Resim katmanlarının `src` alanını dönüştürür (iç içe gruplar ve kemik katmanları dahil). */
function mapImageSources(
  layers: readonly Layer[],
  edit: (layer: Layer & { type: "image" }) => string,
): Layer[] {
  return layers.map((layer) => {
    if (isContainer(layer)) return { ...layer, children: mapImageSources(layer.children, edit) };
    if (layer.type === "image") return { ...layer, src: edit(layer) };
    return layer;
  });
}

/** Düz JSON proje dosyası (resimler data URL olarak içinde). */
export function serializeJson(doc: KareDocument): string {
  return JSON.stringify(doc, null, 2);
}

/**
 * `.kare` paketi: `project.json` ve resimler `assets/` klasöründe ayrı dosyalar olarak bir
 * zip arşivinde. Resimler zaten sıkıştırılmış olduğu için yeniden sıkıştırılmaz.
 */
export function writeKare(doc: KareDocument): Uint8Array {
  const files: Zippable = {};
  const layers = mapImageSources(doc.layers, (layer) => {
    const parsed = parseDataUrl(layer.src);
    if (!parsed) return layer.src;
    const path = `${ASSET_DIR}${layer.id}.${EXTENSIONS[parsed.mime] ?? "bin"}`;
    files[path] = [parsed.bytes, { level: 0 }];
    return path;
  });
  files[PROJECT_ENTRY] = [strToU8(serializeJson({ ...doc, layers })), { level: 6 }];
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
    const layers = doc["layers"];
    if (Array.isArray(layers)) {
      // Doğrulamadan önce; yapısı bozuksa doğrulama zaten hata verecek.
      const resolved = mapImageSources(layers as Layer[], (layer) => {
        if (typeof layer.src !== "string" || !layer.src.startsWith(ASSET_DIR)) return layer.src;
        const url = resolveAsset(layer.src);
        if (url === null) missing.push(layer.src);
        return url ?? layer.src;
      });
      if (missing.length > 0)
        return { ok: false, error: `Missing files in package: ${missing.join(", ")}` };
      doc = { ...doc, layers: resolved };
    }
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

export function readKare(bytes: Uint8Array): OpenResult {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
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
export function openProject(bytes: Uint8Array): OpenResult {
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  return isZip ? readKare(bytes) : readJson(strFromU8(bytes));
}
