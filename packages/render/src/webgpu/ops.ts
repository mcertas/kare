// WebGPU çizicisinin çizim işlemleri ve ortak sabitleri: çizim listesini kuran frame.ts ile onu
// kodlayan renderer.ts arasındaki ortak dil.

import { type BlendMode, type ResolvedLayer } from "@kare/core";

// WebGPU çizicisi (v2.8, ADR 0051). Sahne her karede bir çizim listesine çevrilir. Dolgular
// "önce şablon, sonra kaplama" ile (sarım kuralı birebir), kenarlar 4× çoklu örnekleme (MSAA) ile
// yumuşatılır. Fırça damgaları örnekli (instanced) dörtgenler, bükülen resimler dokulu
// üçgenlerdir. Efekti, karışım modu ya da yarı saydamlığı olan kaplar, maskeler ve yamalar
// (2. bölüm) Canvas2D'deki gibi önce ayrı bir görüntüye çizilir, sonra bulanıklık, gölge,
// maske ve karışım moduyla birleştirilir. Metin ve notlar Canvas2D ile küçük bir görüntüye
// basılıp doku olarak çizilir. Editör yardımcıları üstteki Canvas2D tuvalindedir (hybrid.ts).

export const PARTICLE_KIND: Record<"dot" | "square" | "streak", number> = {
  dot: 0,
  square: 1,
  streak: 2,
};

/** Bulanıklığın bir yöndeki en çok örnek sayısı (büyük yarıçapta örnekler seyrekleşir). */
export const MAX_BLUR_TAPS = 48;

/** Karışım modlarının birleştirme gölgelendiricisindeki numaraları (0: sabit src-over). */
export const BLEND: Record<BlendMode, number> = {
  normal: 0,
  multiply: 1,
  screen: 2,
  overlay: 3,
  darken: 4,
  lighten: 5,
  add: 6,
};

export type Op =
  | {
      kind: "fill";
      pipeline: "nonzero" | "evenodd" | "union";
      first: number;
      count: number;
      cover: number;
      texture: GPUBindGroup | null;
    }
  | { kind: "paint"; cover: number; texture: GPUBindGroup | null }
  | { kind: "image"; first: number; count: number; texture: GPUBindGroup }
  | { kind: "stamps"; first: number; count: number; texture: GPUBindGroup }
  /** Parçacıklar (v2.24): örnekli dörtgenler. */
  | { kind: "particles"; first: number; count: number }
  /** Boş bir ara görüntü açar; sonraki çizimler ona gider. */
  | { kind: "push" }
  /** Ara görüntüyü kapatır; birleştirilmeyi bekler. */
  | { kind: "pop" }
  /** Kapatılan görüntüyü (ve maskesini) efektlerle üstteki görüntüye koyar. */
  | {
      kind: "composite";
      slot: number;
      mode: number;
      masked: boolean;
      blur: readonly [number, number] | null;
      shadow: { readonly blur: readonly [number, number] | null } | null;
      /** Renk efektleri geçişinin kaydı (v2.24); yoksa `null`. */
      color?: number | null;
      /** Işımanın bulanıklığı (v2.24); ışıma yoksa `null`. */
      glow?: { readonly blur: readonly [number, number] | null } | null;
    };

export const isContainer = (layer: ResolvedLayer) =>
  layer.kind === "group" ||
  layer.kind === "bone" ||
  layer.kind === "switch" ||
  layer.kind === "warp";
