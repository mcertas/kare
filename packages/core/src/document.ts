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

export interface VectorLayer extends LayerBase {
  readonly type: "vector";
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

export function createDocument(meta: Partial<DocumentMeta> = {}): KareDocument {
  return {
    formatVersion: FORMAT_VERSION,
    id: createId("doc"),
    meta: { ...DEFAULT_META, ...meta },
    layers: [],
  };
}
