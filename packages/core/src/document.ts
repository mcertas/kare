import { ZERO, type FillRule, type Vec2 } from "@kare/geometry";
import { createId, type Id } from "./ids";

/** Dosya formatı sürümü. Uygulama sürümünden bağımsızdır; her artış bir migrasyon gerektirir. */
export const FORMAT_VERSION = 1;

export interface DocumentMeta {
  readonly name: string;
  readonly fps: number;
  readonly width: number;
  readonly height: number;
  /** Kare cinsinden süre. */
  readonly duration: number;
}

export interface LayerBase {
  readonly id: Id;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
}

/**
 * Noktanın kollarının birbirine bağlılığı.
 * - `corner`: kollar bağımsız; ikisi de sıfırsa keskin köşe.
 * - `smooth`: kollar aynı doğrultuda, uzunlukları bağımsız.
 * - `symmetric`: kollar birbirinin aynası.
 * - `auto`: kollar komşu noktalardan otomatik hesaplanır; kayıtlı kollar yok sayılır.
 */
export type PointMode = "corner" | "smooth" | "symmetric" | "auto";

export interface PathPoint {
  readonly id: Id;
  readonly x: number;
  readonly y: number;
  readonly mode: PointMode;
  /** Önceki noktaya doğru giden kol; noktaya göre bağıl. Sıfır vektör = kol yok. */
  readonly handleIn: Vec2;
  /** Sonraki noktaya doğru giden kol; noktaya göre bağıl. */
  readonly handleOut: Vec2;
}

/** Noktaları sırayla kübik bezier parçalarıyla bağlanan yol. */
export interface Contour {
  readonly id: Id;
  readonly points: readonly PathPoint[];
  /** Kapalıysa son nokta ilk noktaya bağlanır. */
  readonly closed: boolean;
}

/** Renkler `#rrggbb` biçiminde; `null` = dolgu/çizgi yok. */
export interface ShapeStyle {
  readonly fill: string | null;
  readonly stroke: string | null;
  /** Dünya birimi cinsinden. */
  readonly strokeWidth: number;
  /** Birden çok kontur varken iç konturların delik olup olmayacağı. */
  readonly fillRule: FillRule;
}

/**
 * Tek stil ile çizilen bir veya daha çok kontur. Konturlar birlikte doldurulur; böylece
 * dış konturun içindeki kontur bir delik olur. Yalnızca kapalı konturlar doldurulur.
 */
export interface Shape {
  readonly id: Id;
  readonly contours: readonly Contour[];
  readonly style: ShapeStyle;
}

export interface VectorLayer extends LayerBase {
  readonly type: "vector";
  /** Dizideki sıra çizim sırasıdır: sonraki şekil üstte görünür. */
  readonly shapes: readonly Shape[];
}

export type Layer = VectorLayer;

/** Doküman düz veridir: JSON'a çevrilebilir, değiştirilmez (immutable) ve sınıf içermez. */
export interface KareDocument {
  readonly formatVersion: typeof FORMAT_VERSION;
  readonly id: Id;
  readonly meta: DocumentMeta;
  readonly layers: readonly Layer[];
}

export const DEFAULT_META: DocumentMeta = {
  name: "Adsız",
  fps: 24,
  width: 1920,
  height: 1080,
  duration: 240,
};

export const DEFAULT_STYLE: ShapeStyle = {
  fill: null,
  stroke: "#16171b",
  strokeWidth: 4,
  fillRule: "evenodd",
};

export const ZERO_HANDLES = { handleIn: ZERO, handleOut: ZERO } as const;

/** Kolsuz (keskin köşe) nokta. */
export function createPoint(x: number, y: number, id: Id = createId("pt")): PathPoint {
  return { id, x, y, mode: "corner", ...ZERO_HANDLES };
}

export function createShape(
  points: readonly PathPoint[],
  style: Partial<ShapeStyle> = {},
  closed = false,
): Shape {
  return {
    id: createId("shp"),
    contours: [{ id: createId("ctr"), points, closed }],
    style: { ...DEFAULT_STYLE, ...style },
  };
}

export function createVectorLayer(name: string): VectorLayer {
  return { id: createId("lyr"), type: "vector", name, visible: true, locked: false, shapes: [] };
}

/** Yeni doküman, üzerine hemen çizilebilsin diye bir boş vektör katmanıyla başlar. */
export function createDocument(meta: Partial<DocumentMeta> = {}): KareDocument {
  return {
    formatVersion: FORMAT_VERSION,
    id: createId("doc"),
    meta: { ...DEFAULT_META, ...meta },
    layers: [createVectorLayer("Katman 1")],
  };
}

export function findLayer(doc: KareDocument, layerId: Id): Layer | undefined {
  return doc.layers.find((layer) => layer.id === layerId);
}
