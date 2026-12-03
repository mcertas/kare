import {
  createBone,
  createBoneLayer,
  createGroupLayer,
  createImageLayer,
  createSwitchLayer,
  IDENTITY_TRANSFORM,
  boneLocalMatrix,
  localValuesFor,
  type BlendMode,
  type Bone,
  type BoneLayer,
  type GroupLayer,
  type Id,
  type Layer,
} from "@kare/core";
import { IDENTITY, type Mat2D } from "@kare/geometry";
import { bytesToBase64 } from "@kare/io";
import { initializeCanvas, readPsd, type Layer as PsdLayer, type PixelData } from "ag-psd";
import { encodePng } from "../export/png";

// PSD içe aktarma (v1.12): Photoshop dosyasının katmanları resim katmanlarına, grupları grup
// katmanlarına çevrilir. Katmanın konumu, saydamlığı, görünürlüğü ve (destekleniyorsa) karışım
// modu korunur. Piksel verisi tuval kullanılmadan okunur (çarpılmış alfa bozulması olmasın).
//
// Katman adı etiketleri (v2.3): `[bone]`, `[origin]`, `[flex]`, `[switch]`, `[merge]`, `[mask]`,
// `[ignore]`. Etiketler adlardan silinir; `[bone]` varsa içe aktarılan her şey bir kemik
// katmanına konur, kemikler kurulum pozunda kurulur ve katmanlar onlara bağlanır.

/** Bilinen etiketler. */
export const PSD_TAGS = ["bone", "origin", "flex", "switch", "merge", "mask", "ignore"] as const;
export type PsdTag = (typeof PSD_TAGS)[number];

/** Okunmuş PSD: piksel verisiyle katman ağacı (alttaki ilk). Seçeneklere göre yeniden kurulur. */
export interface PsdFile {
  readonly width: number;
  readonly height: number;
  readonly nodes: readonly PsdNode[];
}

interface PsdNode {
  /** Etiketleri silinmiş ad. */
  readonly name: string;
  readonly tags: ReadonlySet<PsdTag>;
  /** Tanınmayan etiketler (uyarı için). */
  readonly unknownTags: readonly string[];
  readonly hidden: boolean;
  readonly opacity: number;
  /** Kare'de karşılığı olan karışım; yoksa `null` (normal olur). */
  readonly blend: BlendMode | null;
  readonly children: readonly PsdNode[] | null;
  readonly image: PsdImage | null;
  /** İçe aktarılamayanlar için uyarılar (stil, maske…). */
  readonly notes: readonly string[];
}

interface PsdImage {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray;
}

export interface PsdImportOptions {
  /** Gizli katman ve grupları atla. */
  readonly skipHidden?: boolean;
}

/** İçe aktarmada kurulacaklar; pencere içe aktarmadan önce gösterir. */
export interface PsdSummary {
  readonly images: number;
  readonly bones: number;
  readonly flexible: number;
  readonly switches: number;
  readonly masks: number;
  readonly merged: number;
  readonly ignored: number;
  readonly hidden: number;
}

export interface PsdImport {
  /** Dosya adıyla grup ya da (kemik etiketi varsa) kemik katmanı; içinde katmanlar. */
  readonly layer: GroupLayer | BoneLayer;
  readonly width: number;
  readonly height: number;
  readonly warnings: readonly string[];
  readonly summary: PsdSummary;
}

export type PsdImportResult =
  | { readonly ok: true; readonly result: PsdImport }
  | { readonly ok: false; readonly error: string };

let ready = false;

/** ag-psd'ye tuvalsiz piksel dizisi oluşturmayı öğretir (tarayıcıda ve testte aynı). */
function prepare() {
  if (ready) return;
  ready = true;
  initializeCanvas(
    (width, height) => {
      if (typeof document === "undefined") throw new Error("No canvas here");
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas;
    },
    (width, height) =>
      ({ width, height, data: new Uint8ClampedArray(width * height * 4) }) as unknown as ImageData,
  );
}

const BLEND_MODES: Partial<Record<string, BlendMode>> = {
  normal: "normal",
  "pass through": "normal",
  multiply: "multiply",
  screen: "screen",
  overlay: "overlay",
  darken: "darken",
  lighten: "lighten",
  "linear dodge": "add",
};

/** 8 bit dışı (16/32 bit) piksel verisini 8 bit RGBA'ya çevirir. */
function toRgba8(pixels: PixelData): Uint8ClampedArray {
  const { data } = pixels;
  if (data instanceof Uint8ClampedArray) return data;
  if (data instanceof Uint8Array)
    return new Uint8ClampedArray(data.buffer, data.byteOffset, data.length);
  const out = new Uint8ClampedArray(data.length);
  const scale = data instanceof Uint16Array ? 1 / 257 : 255;
  for (let i = 0; i < data.length; i++) out[i] = (data[i] ?? 0) * scale;
  return out;
}

/** Addaki `[etiket]`leri ayırır: etiketsiz ad, bilinen ve bilinmeyen etiketler. */
export function parseTags(raw: string): {
  name: string;
  tags: Set<PsdTag>;
  unknown: string[];
} {
  const tags = new Set<PsdTag>();
  const unknown: string[] = [];
  const name = raw
    .replace(/\[([^\]]*)\]/g, (_, inner: string) => {
      const tag = inner.trim().toLowerCase();
      if ((PSD_TAGS as readonly string[]).includes(tag)) tags.add(tag as PsdTag);
      else unknown.push(inner.trim());
      return " ";
    })
    .replace(/\s+/g, " ")
    .trim();
  return { name, tags, unknown };
}

function readNodes(layers: readonly PsdLayer[]): PsdNode[] {
  return layers.map((psd) => {
    const parsed = parseTags(psd.name ?? "");
    const notes: string[] = [];
    if (psd.clipping) notes.push("Clipping masks were ignored.");
    if (psd.mask && !psd.children) notes.push("Layer masks were ignored.");
    if (psd.effects) notes.push("Layer styles (shadows, strokes…) were ignored.");
    if (psd.text) notes.push("Text layers came in as pictures.");
    const blend = BLEND_MODES[psd.blendMode ?? "normal"] ?? null;
    if (!blend) notes.push("Some blend modes kare doesn't have were set to Normal.");
    const pixels = psd.imageData;
    const image =
      !psd.children && pixels && pixels.width > 0 && pixels.height > 0
        ? {
            left: psd.left ?? 0,
            top: psd.top ?? 0,
            width: pixels.width,
            height: pixels.height,
            rgba: toRgba8(pixels),
          }
        : null;
    return {
      name: parsed.name || "Layer",
      tags: parsed.tags,
      unknownTags: parsed.unknown,
      hidden: psd.hidden === true,
      opacity: Math.min(1, Math.max(0, psd.opacity ?? 1)),
      blend,
      children: psd.children ? readNodes(psd.children) : null,
      image,
      notes,
    };
  });
}

/**
 * PSD tuvalinin en çok piksel sayısı (v2.23.1): 10 000 × 10 000. Daha büyüğünün katman resimleri
 * belleğe sığmayıp sekmeyi çökertebilir.
 */
export const PSD_MAX_PIXELS = 100_000_000;

/**
 * Başlıktaki tuval boyutu (PSD: 14. bayttan yükseklik, 18. bayttan genişlik, büyük sonlu); PSD
 * değilse `null`.
 */
export function psdCanvasSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 26 || String.fromCharCode(...bytes.subarray(0, 4)) !== "8BPS") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { height: view.getUint32(14), width: view.getUint32(18) };
}

/** PSD baytlarını okur; katmanlar sonra `buildPsdImport` ile kare katmanlarına çevrilir. */
export function readPsdFile(
  bytes: ArrayBuffer | Uint8Array,
): { ok: true; file: PsdFile } | { ok: false; error: string } {
  // Çok büyük tuval okunmadan reddedilir.
  const size = psdCanvasSize(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  if (size && size.width * size.height > PSD_MAX_PIXELS) {
    return {
      ok: false,
      error: `The PSD canvas is too large (${size.width} × ${size.height} pixels; the limit is 100 million pixels).`,
    };
  }
  prepare();
  try {
    const psd = readPsd(bytes, {
      useImageData: true,
      skipCompositeImageData: true,
      skipThumbnail: true,
    });
    return {
      ok: true,
      file: { width: psd.width, height: psd.height, nodes: readNodes(psd.children ?? []) },
    };
  } catch (error) {
    return { ok: false, error: `Not a readable PSD file: ${(error as Error).message}` };
  }
}

// ---------------------------------------------------------------------------------------------
// Kurma

interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

interface Build {
  readonly skipHidden: boolean;
  readonly warnings: Set<string>;
  readonly bones: Bone[];
  /** Kemiklerin katman (PSD tuvali) koordinatındaki dinlenme matrisleri. */
  readonly boneMatrices: Map<Id, Mat2D>;
  readonly layerBindings: Record<Id, Id>;
  readonly flexiBindings: Record<Id, null>;
  summary: {
    images: number;
    flexible: number;
    switches: number;
    masks: number;
    merged: number;
    ignored: number;
    hidden: number;
  };
}

/** Atlanacak düğüm mü (`[ignore]`, `[origin]` işaret katmanı ya da istenirse gizli)? */
function skipped(node: PsdNode, build: Build): boolean {
  if (node.tags.has("ignore")) {
    build.summary.ignored += 1;
    return true;
  }
  if (node.tags.has("origin")) return true;
  if (build.skipHidden && node.hidden) {
    build.summary.hidden += 1;
    return true;
  }
  return false;
}

/**
 * Düğümün (atlanmayan) piksellerinin sınırı; boşsa `null`. `own`: kendi `[bone]`u olan alt
 * grupları saymaz (kemik yalnızca kendi çizimine göre kurulur: üst kol, ön kol olmadan).
 */
function bounds(node: PsdNode, build: Build, own = false): Rect | null {
  if (node.image) {
    const { left, top, width, height } = node.image;
    return { left, top, right: left + width, bottom: top + height };
  }
  let out: Rect | null = null;
  for (const child of node.children ?? []) {
    if (child.tags.has("ignore") || child.tags.has("origin")) continue;
    if (build.skipHidden && child.hidden) continue;
    if (own && child.tags.has("bone")) continue;
    const r = bounds(child, build);
    if (!r) continue;
    out = out
      ? {
          left: Math.min(out.left, r.left),
          top: Math.min(out.top, r.top),
          right: Math.max(out.right, r.right),
          bottom: Math.max(out.bottom, r.bottom),
        }
      : r;
  }
  return out;
}

/** Grubun doğrudan `[origin]` alt katmanının ortası (eklem noktası). */
function originOf(node: PsdNode): { x: number; y: number } | null {
  for (const child of node.children ?? []) {
    if (child.tags.has("origin") && child.image) {
      const { left, top, width, height } = child.image;
      return { x: left + width / 2, y: top + height / 2 };
    }
  }
  return null;
}

/**
 * Düğüm için kemik: `[origin]` varsa oradan çizimin ortasına doğru, boyu ortaya uzaklığın iki
 * katı (omuzdan dirseğe); yoksa çizimin ortasından uzun kenar boyunca, uzun kenarın yarısı.
 */
function addBone(node: PsdNode, rect: Rect, parent: Id | null, build: Build): Id {
  const center = { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 };
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  const origin = originOf(node);
  let start = center;
  let angle = width >= height ? 0 : 90;
  let length = Math.max(width, height) / 2;
  if (origin) {
    const dx = center.x - origin.x;
    const dy = center.y - origin.y;
    const distance = Math.hypot(dx, dy);
    start = origin;
    if (distance > 1) {
      angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      length = distance * 2;
    }
  }
  length = Math.max(1, Math.round(length));
  const world = boneLocalMatrix({ x: start.x, y: start.y, angle, length, scale: 1 });
  const parentMatrix = parent === null ? IDENTITY : (build.boneMatrices.get(parent) ?? IDENTITY);
  const local = localValuesFor(world, parentMatrix);
  const bone = createBone({ name: node.name, parentId: parent, length, ...local, scale: 1 });
  build.bones.push(bone);
  build.boneMatrices.set(bone.id, world);
  return bone.id;
}

/** Görünen alt katmanları (alttan üste, saydamlıklarıyla) tek bir resimde birleştirir. */
function mergeImages(node: PsdNode, build: Build): PsdImage | null {
  const rect = bounds(node, build);
  if (!rect) return null;
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  const out = new Uint8ClampedArray(width * height * 4);
  const draw = (n: PsdNode, opacity: number) => {
    if (n.tags.has("ignore") || n.tags.has("origin") || n.hidden) return;
    const alpha = opacity * n.opacity;
    for (const child of n.children ?? []) draw(child, alpha);
    const image = n.image;
    if (!image) return;
    if (n.blend && n.blend !== "normal") {
      build.warnings.add("Blend modes inside [merge] groups were merged as Normal.");
    }
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const s = (y * image.width + x) * 4;
        const a = ((image.rgba[s + 3] ?? 0) / 255) * alpha;
        if (a <= 0) continue;
        const d = ((image.top - rect.top + y) * width + (image.left - rect.left + x)) * 4;
        const da = (out[d + 3] ?? 0) / 255;
        const oa = a + da * (1 - a);
        for (let c = 0; c < 3; c++) {
          const sc = image.rgba[s + c] ?? 0;
          const dc = out[d + c] ?? 0;
          out[d + c] = (sc * a + dc * da * (1 - a)) / oa;
        }
        out[d + 3] = oa * 255;
      }
    }
  };
  for (const child of node.children ?? []) draw(child, 1);
  return { left: rect.left, top: rect.top, width, height, rgba: out };
}

interface Context {
  /** En yakın üst `[bone]` kemiği. */
  readonly bone: Id | null;
  /** Bir üst grupta `[flex]` var. */
  readonly flex: boolean;
}

function buildNodes(nodes: readonly PsdNode[], context: Context, build: Build): Layer[] {
  const out: Layer[] = [];
  for (const node of nodes) {
    if (skipped(node, build)) continue;
    for (const note of node.notes) build.warnings.add(note);
    for (const tag of node.unknownTags) build.warnings.add(`Unknown tag [${tag}] was ignored.`);
    const layer = buildNode(node, context, build);
    if (layer) out.push(layer);
  }
  return out;
}

function buildNode(node: PsdNode, context: Context, build: Build): Layer | null {
  const merge = node.children !== null && node.tags.has("merge");
  const image = merge ? mergeImages(node, build) : node.image;
  if (merge && image) build.summary.merged += 1;
  const rect = bounds(node, build, true) ?? bounds(node, build);
  const bone =
    node.tags.has("bone") && rect ? addBone(node, rect, context.bone, build) : context.bone;
  const flex = context.flex || node.tags.has("flex");
  const common = {
    visible: !node.hidden,
    opacity: node.opacity,
    ...(node.blend && node.blend !== "normal" ? { blend: node.blend } : {}),
  };

  if (node.children && !merge) {
    const children = buildNodes(node.children, { bone, flex }, build);
    if (node.tags.has("switch")) {
      build.summary.switches += 1;
      return { ...createSwitchLayer(node.name, children), ...common };
    }
    const group = { ...createGroupLayer(node.name, children), ...common };
    if (node.tags.has("mask")) {
      build.summary.masks += 1;
      return { ...group, mask: { show: true } };
    }
    return group;
  }

  if (!image) {
    if (!merge) build.warnings.add("Adjustment, fill and empty layers were skipped.");
    return null;
  }
  build.summary.images += 1;
  const png = encodePng(image.rgba, image.width, image.height);
  const layer = {
    ...createImageLayer(
      node.name,
      `data:image/png;base64,${bytesToBase64(png)}`,
      image.width,
      image.height,
    ),
    ...common,
    transform: {
      ...IDENTITY_TRANSFORM,
      x: image.left,
      y: image.top,
      pivotX: image.width / 2,
      pivotY: image.height / 2,
    },
  };
  if (flex && bone === null) build.warnings.add("[flex] needs a [bone] above it; it was ignored.");
  if (bone !== null) {
    if (flex) {
      build.flexiBindings[layer.id] = null;
      build.summary.flexible += 1;
    } else {
      build.layerBindings[layer.id] = bone;
    }
  }
  return layer;
}

/** Okunmuş PSD'den kare katmanları; `name` kök katmanın adıdır. */
export function buildPsdImport(
  file: PsdFile,
  name: string,
  options: PsdImportOptions = {},
): PsdImportResult {
  const build: Build = {
    skipHidden: options.skipHidden === true,
    warnings: new Set(),
    bones: [],
    boneMatrices: new Map(),
    layerBindings: {},
    flexiBindings: {},
    summary: { images: 0, flexible: 0, switches: 0, masks: 0, merged: 0, ignored: 0, hidden: 0 },
  };
  const layers = buildNodes(file.nodes, { bone: null, flex: false }, build);
  if (layers.length === 0) {
    return {
      ok: false,
      error: "The PSD has no picture layers (a flat image? Use More layer types ▸ Image…).",
    };
  }
  const layer: GroupLayer | BoneLayer =
    build.bones.length > 0
      ? {
          ...createBoneLayer(name, layers),
          bones: build.bones,
          ...(Object.keys(build.layerBindings).length > 0
            ? { layerBindings: build.layerBindings }
            : {}),
          ...(Object.keys(build.flexiBindings).length > 0
            ? { flexiBindings: build.flexiBindings }
            : {}),
        }
      : createGroupLayer(name, layers);
  return {
    ok: true,
    result: {
      layer,
      width: file.width,
      height: file.height,
      warnings: [...build.warnings],
      summary: { ...build.summary, bones: build.bones.length },
    },
  };
}

function hasTag(node: PsdNode, tag: PsdTag): boolean {
  return node.tags.has(tag) || (node.children ?? []).some((c) => hasTag(c, tag));
}

/** PSD baytlarını kare katmanlarına çevirir; `name` kök katmanın adıdır. */
export function importPsd(
  bytes: ArrayBuffer | Uint8Array,
  name: string,
  options: PsdImportOptions = {},
): PsdImportResult {
  const read = readPsdFile(bytes);
  return read.ok ? buildPsdImport(read.file, name, options) : read;
}

/** Etiketli bir PSD mi (içe aktarma penceresi etiket özetini gösterir)? */
export function psdHasTags(file: PsdFile): boolean {
  return file.nodes.some((n) => PSD_TAGS.some((tag) => hasTag(n, tag)));
}
