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
