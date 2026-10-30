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

export interface PathPoint {
  readonly id: Id;
  readonly x: number;
  readonly y: number;
}

/** Noktaları sırayla düz çizgilerle bağlanan yol. Bezier kolları v0.3'te eklenecek. */
export interface Shape {
  readonly id: Id;
  readonly points: readonly PathPoint[];
  /** Kapalıysa son nokta ilk noktaya bağlanır. */
  readonly closed: boolean;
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
