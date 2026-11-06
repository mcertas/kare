import {
  createGroupLayer,
  createImageLayer,
  IDENTITY_TRANSFORM,
  type BlendMode,
  type GroupLayer,
  type Layer,
} from "@kare/core";
import { bytesToBase64 } from "@kare/io";
import { initializeCanvas, readPsd, type Layer as PsdLayer, type PixelData } from "ag-psd";
import { encodePng } from "../export/png";

// PSD içe aktarma (v1.12): Photoshop dosyasının katmanları resim katmanlarına, grupları grup
// katmanlarına çevrilir. Katmanın konumu, saydamlığı, görünürlüğü ve (destekleniyorsa) karışım
// modu korunur. Piksel verisi tuval kullanılmadan okunur (çarpılmış alfa bozulması olmasın).

export interface PsdImport {
  /** Dosya adıyla grup; içinde PSD'deki sırayla katmanlar (alttaki ilk). */
  readonly layer: GroupLayer;
  readonly width: number;
  readonly height: number;
  readonly warnings: readonly string[];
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

function convert(layers: readonly PsdLayer[], warnings: Set<string>): Layer[] {
  const out: Layer[] = [];
  for (const psd of layers) {
    const name = psd.name?.trim() || "Layer";
    const common = {
      visible: psd.hidden !== true,
      opacity: Math.min(1, Math.max(0, psd.opacity ?? 1)),
    };
    const blend = BLEND_MODES[psd.blendMode ?? "normal"];
    if (!blend) warnings.add("Some blend modes kare doesn't have were set to Normal.");
    if (psd.clipping) warnings.add("Clipping masks were ignored.");
    if (psd.mask && !psd.children) warnings.add("Layer masks were ignored.");
    if (psd.effects) warnings.add("Layer styles (shadows, strokes…) were ignored.");
    if (psd.children) {
      const children = convert(psd.children, warnings);
      out.push({
        ...createGroupLayer(name, children),
        ...common,
        ...(blend && blend !== "normal" ? { blend } : {}),
      });
      continue;
    }
    const pixels = psd.imageData;
    if (!pixels || pixels.width === 0 || pixels.height === 0) {
      warnings.add("Adjustment, fill and empty layers were skipped.");
      continue;
    }
    if (psd.text) warnings.add("Text layers came in as pictures.");
    const png = encodePng(toRgba8(pixels), pixels.width, pixels.height);
    const image = createImageLayer(
      name,
      `data:image/png;base64,${bytesToBase64(png)}`,
      pixels.width,
      pixels.height,
    );
    out.push({
      ...image,
      ...common,
      ...(blend && blend !== "normal" ? { blend } : {}),
      transform: {
        ...IDENTITY_TRANSFORM,
        x: psd.left ?? 0,
        y: psd.top ?? 0,
        pivotX: pixels.width / 2,
        pivotY: pixels.height / 2,
      },
    });
  }
  return out;
}

/** PSD baytlarını kare katmanlarına çevirir; `name` grup katmanının adıdır. */
export function importPsd(bytes: ArrayBuffer | Uint8Array, name: string): PsdImportResult {
  prepare();
  let psd;
  try {
    psd = readPsd(bytes, { useImageData: true, skipCompositeImageData: true, skipThumbnail: true });
  } catch (error) {
    return { ok: false, error: `Not a readable PSD file: ${(error as Error).message}` };
  }
  const warnings = new Set<string>();
  const layers = convert(psd.children ?? [], warnings);
  if (layers.length === 0) {
    return {
      ok: false,
      error: "The PSD has no picture layers (a flat image? Use More layer types ▸ Image…).",
    };
  }
  return {
    ok: true,
    result: {
      layer: createGroupLayer(name, layers),
      width: psd.width,
      height: psd.height,
      warnings: [...warnings],
    },
  };
}
