import type { BrushSettings } from "@kare/core";
import { encodePng } from "../export/png";

// Dışarıdan okunan fırçaların ortak türleri ve PNG'ye çevirme (v2.26). ag-psd'ye bağlı değil:
// içe aktarma penceresi ve dokümana ekleme bunu kullanır, .abr okuyucu yalnızca gerekince yüklenir.

/** Uç görüntüsü: her piksel için boya miktarı (255 tam boya). */
export interface AlphaImage {
  readonly width: number;
  readonly height: number;
  readonly alpha: Uint8Array;
}

/** Fırçanın kullandığı desen (Photoshop pattern): RGBA pikseller. */
export interface AbrPattern {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8Array;
}

/** kare'ye çevrilmiş bir Photoshop fırçası. */
export interface ConvertedBrush {
  readonly name: string;
  readonly tip: AlphaImage;
  /** Ayarlar; doku ve ikili fırça kimlikleri içe aktarırken gerçek kimliklerle değişir. */
  readonly settings: BrushSettings;
  /** Dokunun deseni (`settings.grain.textureId` bu desenin kimliğidir). */
  readonly pattern?: AbrPattern;
  /** İkili fırçanın ikinci ucu (`settings.dual.brushId` yer tutucudur). */
  readonly dualTip?: AlphaImage;
  /** Atlanan ya da yaklaşık çevrilen özellikler (İngilizce, arayüzde çevrilir). */
  readonly notes: readonly string[];
}

/** Görüntüyü en uzun kenarı `max` olacak şekilde küçültür (kutu ortalaması). */
export function shrinkAlpha(image: AlphaImage, max: number): AlphaImage {
  const longest = Math.max(image.width, image.height);
  if (longest <= max) return image;
  const scale = max / longest;
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const alpha = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor(y / scale);
    const y1 = Math.min(image.height, Math.max(y0 + 1, Math.floor((y + 1) / scale)));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor(x / scale);
      const x1 = Math.min(image.width, Math.max(x0 + 1, Math.floor((x + 1) / scale)));
      let sum = 0;
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) sum += image.alpha[sy * image.width + sx] ?? 0;
      }
      alpha[y * width + x] = Math.round(sum / ((y1 - y0) * (x1 - x0)));
    }
  }
  return { width, height, alpha };
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Uç görüntüsü PNG data URL olarak: siyah, saydamlığı boya miktarı. */
export function alphaToPngUrl(image: AlphaImage): string {
  const rgba = new Uint8ClampedArray(image.width * image.height * 4);
  for (let i = 0; i < image.alpha.length; i++) rgba[i * 4 + 3] = image.alpha[i] ?? 0;
  return `data:image/png;base64,${base64(encodePng(rgba, image.width, image.height))}`;
}

/** Desen PNG data URL olarak (renkler korunur). */
export function patternToPngUrl(pattern: AbrPattern): string {
  const rgba = new Uint8ClampedArray(pattern.rgba);
  return `data:image/png;base64,${base64(encodePng(rgba, pattern.width, pattern.height))}`;
}
