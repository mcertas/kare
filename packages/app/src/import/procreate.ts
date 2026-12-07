import { DEFAULT_BRUSH_SETTINGS, type BrushSettings } from "@kare/core";
import { unzipSync } from "fflate";
import { parseBplist, unarchiveRoot, type PlistValue } from "./bplist";
import { shrinkAlpha, type AbrPattern, type AlphaImage, type ConvertedBrush } from "./brushTips";

// Procreate fırçalarını içe aktarma (.brush, .brushset; v2.26). İkisi de zip: her fırçanın
// klasöründe ayarlar (`Brush.archive`, NSKeyedArchiver ikili plist), uç (`Shape.png`) ve varsa
// doku (`Grain.png`). .brushset'te sıra ve set adı `brushset.plist`'te. Procreate'te uç ve
// dokunun beyaz yerleri boyadır; kare'de uç saydamlık maskesine çevrilir, doku ters çevrilir.

/** PNG'yi RGBA piksele çevirir (tarayıcıda tuvalle; testte sahte). */
export type PngDecoder = (bytes: Uint8Array) => Promise<{
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array | Uint8ClampedArray;
}>;

/** Zip içinde okunacak en çok dosya ve bir dosyanın açılmış en büyük boyu. */
const MAX_ENTRIES = 5000;
const MAX_ENTRY_SIZE = 64 * 1024 * 1024;
/** Bir dosyadan en çok bu kadar fırça. */
export const MAX_PROCREATE_BRUSHES = 500;
/** Uç görüntüsünün en uzun kenarı. */
const MAX_TIP = 256;
/** Doku deseninin en uzun kenarı (dolgu dokularıyla aynı sınır). */
const MAX_PATTERN = 1024;

/** Procreate jitter değerinin kare saçılmasına oranı (yaklaşık). */
export const PLOT_JITTER_SCALE = 0.1;

const num = (fields: Record<string, PlistValue>, key: string, fallback: number) => {
  const v = fields[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
};
const bool = (fields: Record<string, PlistValue>, key: string) => fields[key] === true;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Procreate ayarları kare'nin fırça ayarlarına; karşılığı olmayanlar `notes`'a. */
export function procreateSettings(
  fields: Record<string, PlistValue>,
  notes: string[],
): BrushSettings {
  const settings: { -readonly [K in keyof BrushSettings]: BrushSettings[K] } = {
    ...DEFAULT_BRUSH_SETTINGS,
    // Aralık çapın oranı (1 = %100).
    spacing: clamp(Math.round(num(fields, "plotSpacing", 0.1) * 100), 1, 1000),
    // Procreate'in "Jitter"ı damgaları çizgiden kaydırır: kare'de saçılma. Değer (yeni
    // sürümlerde 0–2 civarı) Procreate'te çapın küçük bir kısmı kadar kaydırır; kare'nin
    // saçılması çapın katı olduğu için onda biri alınır (gerçek setlerle karşılaştırılarak).
    scatter: clamp(num(fields, "plotJitter", 0) * PLOT_JITTER_SCALE, 0, 5),
    // Şekil saçılması (shape scatter) rastgele döndürme: 1 = tam tur, kare'de ±180°.
    angleJitter: clamp(num(fields, "shapeScatter", 0) * 180, 0, 180),
    sizeJitter: clamp(num(fields, "dynamicsJitterSize", 0), 0, 1),
    opacityJitter: clamp(num(fields, "dynamicsJitterOpacity", 0), 0, 1),
    // Döndürme ±%100'e yakınsa uç çizgiyi izler (-1 ters yönde; kare'de yön aynı sayılır).
    align: Math.abs(num(fields, "shapeRotation", 0)) >= 0.5,
    taperStart: clamp(num(fields, "taperStartLength", 0), 0, 0.5),
    taperEnd: clamp(num(fields, "taperEndLength", 0), 0, 0.5),
  };
  if (bool(fields, "shapeRandomise")) notes.push("Randomized start angle");
  if (num(fields, "dynamicsSpeedSize", 0) !== 0 || num(fields, "dynamicsSpeedOpacity", 0) !== 0) {
    notes.push("Speed dynamics");
  }
  if (bool(fields, "dynamicsGlaze")) notes.push("Glazed rendering");
  // Islak karışım (Procreate'in "wet mix"i): karışım, sulandırma, boya yükü.
  const mix = num(fields, "dynamicsMix", 0);
  if (mix > 0) {
    const load = num(fields, "dynamicsLoad", 1);
    settings.wet = {
      mix: clamp(mix, 0, 1),
      dilution: clamp(num(fields, "dynamicsWetness", num(fields, "dynamicsDilution", 0)), 0, 1),
      // Yük tam ya da tanımsızsa boya tükenmez; azsa kabaca o kadar fırça genişliği gider.
      charge: load <= 0 || load >= 0.99 ? 0 : Math.round(load * 50),
    };
  }
  return settings;
}

/** Uç: Procreate'te beyaz boyadır (ters çevrilmişse siyah); opak olmayan yerler boş. */
export function shapeToAlpha(
  image: { readonly width: number; readonly height: number; readonly rgba: ArrayLike<number> },
  inverted: boolean,
): AlphaImage {
  const alpha = new Uint8Array(image.width * image.height);
  for (let i = 0; i < alpha.length; i++) {
    const r = image.rgba[i * 4] ?? 0;
    const g = image.rgba[i * 4 + 1] ?? 0;
    const b = image.rgba[i * 4 + 2] ?? 0;
    const a = (image.rgba[i * 4 + 3] ?? 0) / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    alpha[i] = Math.round((inverted ? 255 - lum : lum) * a);
  }
  return shrinkAlpha({ width: image.width, height: image.height, alpha }, MAX_TIP);
}

/** Büyük deseni (her yöne) en çok `max` olacak şekilde seyreltir; desen döşendiği için yeter. */
function shrinkPattern(image: { width: number; height: number; rgba: Uint8Array }, max: number) {
  const longest = Math.max(image.width, image.height);
  if (longest <= max) return image;
  const step = Math.ceil(longest / max);
  const width = Math.floor(image.width / step);
  const height = Math.floor(image.height / step);
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * step * image.width + x * step) * 4;
      rgba.set(image.rgba.subarray(from, from + 4), (y * width + x) * 4);
    }
  }
  return { width, height, rgba };
}

/** Zip'i açar; aşırı büyük ya da çok dosyalı arşivi reddeder. */
function unzip(bytes: Uint8Array): Record<string, Uint8Array> {
  let entries = 0;
  return unzipSync(bytes, {
    filter: (file) => {
      entries++;
      if (entries > MAX_ENTRIES || file.originalSize > MAX_ENTRY_SIZE) {
        throw new Error("The brush file is too large");
      }
      // Yalnızca fırça klasörünün kendi dosyaları ve birleşik fırçanın ikinci parçası (`Sub01/`);
      // `Reset/` (fabrika kopyası) açılmaz.
      return (
        /^([^/]+\/)?(Sub01\/)?(Brush\.archive|Shape\.png|Grain\.png)$/.test(file.name) ||
        file.name === "brushset.plist"
      );
    },
  });
}

/**
 * `brushset.plist`'teki fırça klasörlerinin adları (`brushes` dizisi): XML ya da ikili plist.
 * Okunamazsa `null`.
 */
export function brushsetOrder(bytes: Uint8Array): string[] | null {
  if (new TextDecoder().decode(bytes.subarray(0, 8)) === "bplist00") {
    const plist = parseBplist(bytes);
    const brushes =
      typeof plist === "object" &&
      plist !== null &&
      !Array.isArray(plist) &&
      !(plist instanceof Uint8Array)
        ? (plist as Record<string, PlistValue>)["brushes"]
        : undefined;
    return Array.isArray(brushes)
      ? brushes.filter((b): b is string => typeof b === "string")
      : null;
  }
  // XML plist: <key>brushes</key> ardından gelen <array> içindeki <string>'ler.
  const xml = new TextDecoder().decode(bytes);
  const array = /<key>\s*brushes\s*<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(xml)?.[1];
  if (array === undefined) return null;
  return [...array.matchAll(/<string>([^<]*)<\/string>/g)].map((m) => (m[1] ?? "").trim());
}

/** .brushset'teki fırça klasörlerinin sırası (`brushset.plist`); yoksa yol sırası. */
function folderOrder(files: Record<string, Uint8Array>, folders: string[]): string[] {
  const list = files["brushset.plist"];
  if (list) {
    try {
      const brushes = brushsetOrder(list);
      if (brushes) {
        const named = brushes.map((b) => `${b}/`).filter((b) => folders.includes(b));
        if (named.length > 0) return [...named, ...folders.filter((f) => !named.includes(f))];
      }
    } catch {
      // Sıra okunamazsa yol sırası kullanılır.
    }
  }
  return [...folders].sort();
}

/** Bir fırça klasörü (`folder` "" ya da "UUID/" ya da "UUID/Sub01/"); okunamazsa `null`. */
async function convertFolder(
  files: Record<string, Uint8Array>,
  folder: string,
  decode: PngDecoder,
  fallbackName: string,
): Promise<ConvertedBrush | null> {
  const archive = files[`${folder}Brush.archive`];
  if (!archive) return null;
  const fields = unarchiveRoot(parseBplist(archive));
  if (!fields) return null;
  const notes: string[] = [];
  let settings = procreateSettings(fields, notes);
  const raw = typeof fields["name"] === "string" ? fields["name"].trim() : "";
  // Birleşik fırçanın parçalarının adı "[2]-Ad" biçiminde olabilir.
  const name = raw.replace(/^\[\d+\]-/, "") || fallbackName;

  // Uç: dosyada yoksa Procreate'in kendi şekillerinden biridir; yuvarlak uçla yaklaşılır.
  const shapeBytes = files[`${folder}Shape.png`];
  let tip: AlphaImage;
  if (shapeBytes) {
    tip = shapeToAlpha(await decode(shapeBytes), bool(fields, "shapeInverted"));
  } else {
    notes.push("Built-in Procreate shape (approximated)");
    tip = softDot();
  }

  // Doku: dosyada varsa desen olur; Procreate'in kendi dokusuysa söylenir.
  let pattern: AbrPattern | undefined;
  const grainBytes = files[`${folder}Grain.png`];
  const bundledGrain = fields["bundledGrainPath"];
  if (grainBytes) {
    const decoded = await decode(grainBytes);
    const small = shrinkPattern(
      { width: decoded.width, height: decoded.height, rgba: new Uint8Array(decoded.rgba) },
      MAX_PATTERN,
    );
    pattern = { id: `${folder}Grain.png`, name: `${name} grain`, ...small };
    // Procreate'te parlak doku daha çok boya bırakır; kare'de açıklık boyayı alır: işaret ters.
    const brightness = clamp(-num(fields, "textureBrightness", 0), -1, 1);
    const contrast = clamp(num(fields, "textureContrast", 0), -1, 3);
    settings = {
      ...settings,
      grain: {
        textureId: pattern.id,
        mode: num(fields, "textureMovement", 0) >= 0.5 ? "stamp" : "paper",
        scale: clamp(num(fields, "textureScale", 1), 0.05, 10),
        // Yeni sürümler `grainDepth`, eskiler `textureDepth` yazar.
        depth: clamp(num(fields, "grainDepth", num(fields, "textureDepth", 1)), 0, 1),
        // Procreate'te dokunun koyu yerleri boyayı alır: kare'nin dokusu ters çevrilir.
        invert: !bool(fields, "textureInverted"),
        ...(brightness !== 0 ? { brightness } : {}),
        ...(contrast !== 0 ? { contrast } : {}),
      },
    };
  } else if (typeof bundledGrain === "string" && !/blank/i.test(bundledGrain)) {
    notes.push("Built-in Procreate grain");
  }
  return { name, tip, settings, ...(pattern ? { pattern } : {}), notes };
}

/**
 * .brush ya da .brushset dosyasının fırçaları; dosya okunamazsa hata fırlatır. Birleşik fırçanın
 * (Procreate 5) iki parçası iki ayrı fırça olur: kare'de bir çizgiyi bir fırça boyar.
 */
export async function readProcreateBrushes(
  bytes: Uint8Array,
  decode: PngDecoder,
): Promise<ConvertedBrush[]> {
  const files = unzip(bytes);
  const folders = Object.keys(files)
    .filter((name) => /^([^/]+\/)?Brush\.archive$/.test(name))
    .map((name) => name.slice(0, -"Brush.archive".length));
  if (folders.length === 0) throw new Error("Not a Procreate brush");
  const out: ConvertedBrush[] = [];
  for (const folder of folderOrder(files, folders).slice(0, MAX_PROCREATE_BRUSHES)) {
    const main = await convertFolder(files, folder, decode, "Brush");
    if (!main) continue;
    const second = files[`${folder}Sub01/Brush.archive`]
      ? await convertFolder(files, `${folder}Sub01/`, decode, `${main.name} 2`)
      : null;
    if (second) {
      out.push({
        ...main,
        notes: [...main.notes, "Combined brush (second part added separately)"],
      });
      out.push({ ...second, name: `${main.name} · ${second.name}` });
    } else {
      out.push(main);
    }
  }
  return out;
}

/** Yuvarlak, yumuşak kenarlı uç (Procreate'in kendi şekilleri için yer tutucu). */
function softDot(): AlphaImage {
  const size = 64;
  const alpha = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      alpha[y * size + x] = d >= 1 ? 0 : Math.round(255 * (1 - d * d));
    }
  }
  return { width: size, height: size, alpha };
}
