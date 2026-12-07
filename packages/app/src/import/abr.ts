import {
  DEFAULT_BRUSH_SETTINGS,
  seededRandom,
  type BrushDual,
  type BrushGrain,
  type BrushSettings,
} from "@kare/core";
import { readAbr, type Abr, type BrushShape, type Brush as PsBrush } from "ag-psd";
import type { AbrPattern, AlphaImage, ConvertedBrush } from "./brushTips";

export type { AbrPattern, AlphaImage, ConvertedBrush } from "./brushTips";

// Photoshop fırçalarını içe aktarma (.abr, v2.26). ag-psd dosyayı okur; burada her fırça
// kare'nin fırçasına çevrilir: uç görüntüsü (açı, yuvarlaklık ve çevirme görüntüye işlenir),
// aralık, titremeler, saçılma, doku (grain), ikili fırça ve karıştırıcı fırçada ıslak boya.
// kare'de karşılığı olmayan ayarlar `notes` olarak söylenir. Tuval gerekmez (Node'da test edilir).

/** Uç görüntüsünün en uzun kenarı (içe aktarılan fırçalarla aynı sınır). */
export const MAX_TIP_SIZE = 256;
/** Bir .abr dosyasından en çok bu kadar fırça okunur. */
export const MAX_ABR_BRUSHES = 500;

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

/** Çift doğrusal örnekleme; görüntünün dışı boş. */
function sampleAt(image: AlphaImage, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const at = (px: number, py: number) =>
    px < 0 || py < 0 || px >= image.width || py >= image.height
      ? 0
      : (image.alpha[py * image.width + px] ?? 0);
  const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
  const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
  return top + (bottom - top) * fy;
}

/**
 * Photoshop ucunun açısı (derece, saat yönünün tersine), yuvarlaklığı (0–1, dikey basıklık) ve
 * çevirmesi görüntüye işlenir; kare'nin fırçasında bunların ayrı ayarı yok.
 */
export function transformAlpha(
  image: AlphaImage,
  angle: number,
  roundness: number,
  flipX: boolean,
  flipY: boolean,
): AlphaImage {
  const round = Math.min(1, Math.max(0.01, roundness));
  if (angle % 360 === 0 && round === 1 && !flipX && !flipY) return image;
  const rad = (-angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // Önce basıklık (y), sonra döndürme; çıktı dönmüş kutuyu kapsar (kayan nokta payıyla).
  const hw = image.width / 2;
  const hh = (image.height * round) / 2;
  const width = Math.max(1, Math.ceil(Math.abs(hw * cos) + Math.abs(hh * sin) - 1e-6) * 2);
  const height = Math.max(1, Math.ceil(Math.abs(hw * sin) + Math.abs(hh * cos) - 1e-6) * 2);
  const alpha = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Çıktı pikselinden kaynağa: ters döndürme, ters basıklık, çevirme.
      const dx = x + 0.5 - width / 2;
      const dy = y + 0.5 - height / 2;
      let sx = dx * cos + dy * sin;
      let sy = (-dx * sin + dy * cos) / round;
      if (flipX) sx = -sx;
      if (flipY) sy = -sy;
      alpha[y * width + x] = Math.round(
        sampleAt(image, sx + image.width / 2 - 0.5, sy + image.height / 2 - 0.5),
      );
    }
  }
  return { width, height, alpha };
}

/** Hesaplanmış yuvarlak uç: sertlik içteki tam boyalı kısmın oranı, dışı yumuşak düşer. */
export function roundTip(diameter: number, hardness: number): AlphaImage {
  const size = Math.max(8, Math.min(MAX_TIP_SIZE, Math.round(diameter)));
  const r = size / 2;
  const hard = Math.min(1, Math.max(0, hardness));
  const alpha = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      let v: number;
      if (d >= 1) v = 0;
      else if (d <= hard) v = 1;
      else {
        const t = (d - hard) / (1 - hard);
        v = 1 - t * t * (3 - 2 * t);
      }
      alpha[y * size + x] = Math.round(v * 255);
    }
  }
  return { width: size, height: size, alpha };
}

/** Kıllı fırça (Photoshop'un bristle ucu) yaklaşığı: elips içinde kıl izleri. */
function bristleTip(size: number, density: number, seed: number): AlphaImage {
  const s = Math.max(16, Math.min(MAX_TIP_SIZE, Math.round(size)));
  const alpha = new Uint8Array(s * s);
  const random = seededRandom(seed);
  const count = Math.round(20 + 60 * Math.min(1, Math.max(0, density)));
  for (let i = 0; i < count; i++) {
    const a = random() * 2 * Math.PI;
    const r = Math.sqrt(random()) * 0.45 * s;
    const cx = s / 2 + Math.cos(a) * r;
    const cy = s / 2 + Math.sin(a) * r;
    const rr = s * (0.03 + random() * 0.04);
    const v = 150 + random() * 105;
    for (let y = Math.max(0, Math.floor(cy - rr)); y < Math.min(s, Math.ceil(cy + rr)); y++) {
      for (let x = Math.max(0, Math.floor(cx - rr)); x < Math.min(s, Math.ceil(cx + rr)); x++) {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= rr) {
          alpha[y * s + x] = Math.max(alpha[y * s + x] ?? 0, Math.round(v));
        }
      }
    }
  }
  return { width: s, height: s, alpha };
}

/** Düz kenarlı uçlar (aşınan kare ve üçgen uç yaklaşığı). */
function polygonTip(size: number, corners: number): AlphaImage {
  const s = Math.max(8, Math.min(MAX_TIP_SIZE, Math.round(size)));
  const alpha = new Uint8Array(s * s);
  const r = s * 0.48;
  const points = Array.from({ length: corners }, (_, i) => {
    const a = -Math.PI / 2 + (i / corners) * 2 * Math.PI + (corners === 4 ? Math.PI / 4 : 0);
    return { x: s / 2 + Math.cos(a) * r, y: s / 2 + Math.sin(a) * r };
  });
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      // Dışbükey çokgende her kenarın aynı tarafında mı?
      let inside = true;
      for (let i = 0; i < corners && inside; i++) {
        const a = points[i] ?? { x: 0, y: 0 };
        const b = points[(i + 1) % corners] ?? a;
        inside = (b.x - a.x) * (y + 0.5 - a.y) - (b.y - a.y) * (x + 0.5 - a.x) >= 0;
      }
      if (inside) alpha[y * s + x] = 255;
    }
  }
  return { width: s, height: s, alpha };
}

/** Ucun görüntüsü; örnek (sampled) bulunamazsa `null`. */
function tipImage(shape: BrushShape, abr: Abr, notes: string[], seed: number): AlphaImage | null {
  let image: AlphaImage | null;
  switch (shape.type) {
    case "sampled": {
      const sample = abr.samples.find((s) => s.id === shape.sampledData);
      image = sample
        ? { width: sample.bounds.w, height: sample.bounds.h, alpha: sample.alpha }
        : null;
      break;
    }
    case "computed":
      image = roundTip(shape.size, shape.hardness);
      break;
    case "dynamic":
      notes.push("Bristle tip approximated");
      image = bristleTip(shape.size, shape.density, seed);
      break;
    case "tips":
      notes.push("Erodible or airbrush tip approximated");
      image =
        shape.tipsType === "erodible square"
          ? polygonTip(shape.size, 4)
          : shape.tipsType === "erodible triangle"
            ? polygonTip(shape.size, 3)
            : roundTip(shape.size, shape.tipsHardness);
      break;
  }
  if (!image) return null;
  const angle = "angle" in shape ? shape.angle : 0;
  const roundness = "roundness" in shape ? shape.roundness : 1;
  return shrinkAlpha(
    transformAlpha(image, angle, roundness, shape.flipX, shape.flipY),
    MAX_TIP_SIZE,
  );
}

/** Photoshop aralığı (çapın oranı) kare'nin yüzdesine; kapalıysa Photoshop'un %25'i. */
const spacingOf = (shape: BrushShape) =>
  shape.spacingOn ? Math.min(1000, Math.max(1, Math.round(shape.spacing * 100))) : 25;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Photoshop ucunun çapı (piksel). */
const sizeOf = (shape: BrushShape) => Math.max(1, shape.size);

/** Doku: Photoshop'ta desenin koyu yerleri boyayı alır; kare'de açık yerler (ters çevrilir). */
function grainOf(texture: NonNullable<PsBrush["texture"]>, notes: string[]): BrushGrain {
  if (texture.brightness !== 0 || texture.contrast !== 0)
    notes.push("Texture brightness and contrast");
  if (texture.depthDynamics.control !== "off" || texture.depthDynamics.jitter > 0) {
    notes.push("Texture depth dynamics");
  }
  return {
    textureId: texture.id,
    mode: "paper",
    scale: Math.min(10, Math.max(0.05, texture.scale)),
    depth: clamp01(texture.depth),
    invert: !texture.invert,
  };
}

/** İkili fırça; ikinci ucun görüntüsü yoksa `null`. */
function dualOf(
  brush: PsBrush,
  abr: Abr,
  notes: string[],
  seed: number,
): { dual: BrushDual; tip: AlphaImage } | null {
  const dual = brush.dualBrush;
  if (!dual) return null;
  const tip = tipImage(dual.shape, abr, notes, seed + 1);
  if (!tip) {
    notes.push("Dual brush tip is missing");
    return null;
  }
  if (dual.count > 1) notes.push("Dual brush count");
  // Kare'de iki birleştirme var: oyma Photoshop'un çıkarma kiplerine, gerisi kesişime denk.
  const subtract = dual.blendMode === "subtract" || dual.blendMode === "difference";
  return {
    dual: {
      brushId: "",
      mode: subtract ? "subtract" : "intersect",
      size: Math.min(5, Math.max(0.05, sizeOf(dual.shape) / sizeOf(brush.shape))),
      spacing: spacingOf(dual.shape),
      scatter: dual.useScatter ? Math.min(5, Math.max(0, dual.scatterDynamics.jitter)) : 0,
      angleJitter: 0,
      sizeJitter: 0,
    },
    tip,
  };
}

/** Bir Photoshop fırçası kare'ye; uç görüntüsü bulunamazsa `null`. */
export function convertBrush(brush: PsBrush, abr: Abr, index: number): ConvertedBrush | null {
  const notes: string[] = [];
  const tip = tipImage(brush.shape, abr, notes, 1000 + index);
  if (!tip) return null;
  const dynamics = brush.shapeDynamics;
  const settings: { -readonly [K in keyof BrushSettings]: BrushSettings[K] } = {
    ...DEFAULT_BRUSH_SETTINGS,
    spacing: spacingOf(brush.shape),
  };
  if (dynamics) {
    settings.sizeJitter = clamp01(dynamics.sizeDynamics.jitter);
    // Photoshop'ta açı titremesi %100 = tam tur; kare'de ±180°.
    settings.angleJitter = Math.min(180, Math.max(0, dynamics.angleDynamics.jitter * 180));
    if (dynamics.angleDynamics.control === "direction") settings.align = true;
    if (dynamics.roundnessDynamics.jitter > 0) notes.push("Roundness jitter");
  }
  if (brush.scatter) {
    settings.scatter = Math.min(5, Math.max(0, brush.scatter.scatterDynamics.jitter));
    if (brush.scatter.count > 1) notes.push("Scatter count");
  }
  if (brush.transfer) settings.opacityJitter = clamp01(brush.transfer.opacityDynamics.jitter);
  if (brush.colorDynamics) notes.push("Color dynamics");
  if (brush.wetEdges) notes.push("Wet edges");
  if (brush.noise) notes.push("Noise");

  let pattern: AbrPattern | undefined;
  if (brush.texture) {
    const found = abr.patterns.find((p) => p.id === brush.texture?.id);
    if (found) {
      settings.grain = grainOf(brush.texture, notes);
      pattern = {
        id: found.id,
        name: found.name.replace(/^\$\$\$\/.*=/, ""),
        width: found.bounds.w,
        height: found.bounds.h,
        rgba: found.data,
      };
    } else {
      notes.push("Texture pattern is missing");
    }
  }
  const dual = dualOf(brush, abr, notes, 1000 + index);
  if (dual) settings.dual = dual.dual;

  // Karıştırıcı fırça: ıslak boya (yalnızca raster Paint Brush).
  const tool = brush.toolOptions;
  if (tool?.type === "mixer brush") {
    settings.wet = {
      mix: clamp01((tool.mix ?? 50) / 100),
      dilution: clamp01(((tool.wetness ?? 0) / 100) * 0.5),
      charge: 0,
    };
  } else if (tool?.type === "smudge brush") {
    notes.push("Smudge brush (use the Smudge tool)");
  }
  return {
    name: brush.name.trim() || "Brush",
    tip,
    settings,
    ...(pattern ? { pattern } : {}),
    ...(dual ? { dualTip: dual.tip } : {}),
    notes,
  };
}

/** .abr dosyasının fırçaları; dosya okunamazsa hata fırlatır. */
export function readAbrBrushes(bytes: Uint8Array): ConvertedBrush[] {
  const abr = readAbr(bytes, { totalMemoryLimit: 512 * 1024 * 1024 });
  return abr.brushes
    .slice(0, MAX_ABR_BRUSHES)
    .flatMap((brush, i) => convertBrush(brush, abr, i) ?? []);
}
