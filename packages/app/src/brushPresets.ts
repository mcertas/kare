// Fırça hazır ayarları (v2.26): yerleşik uçlarla kurulmuş, doku / ikili fırça / ıslak boya
// birleşimleri. Kullanıcı her şeyi baştan ayarlamasın; seçilen hazır ayar yalnızca başlangıçtır,
// sonra Fırçalar panelinde değiştirilebilir.

import {
  DEFAULT_BRUSH_SETTINGS,
  DEFAULT_DUAL,
  DEFAULT_GRAIN,
  getBrush,
  type BrushSettings,
  type StrokeBrush,
} from "@kare/core";
import { msg } from "./i18n";

export interface BrushPreset {
  readonly id: string;
  /** Arayüzde gösterilen ad (çevrilir). */
  readonly name: string;
  /** Kısa açıklama (çevrilir). */
  readonly description: string;
  /** Yerleşik uç. */
  readonly brushId: string;
  readonly settings: BrushSettings;
}

const base = (brushId: string): BrushSettings =>
  getBrush(brushId)?.defaults ?? DEFAULT_BRUSH_SETTINGS;

export const BRUSH_PRESETS: readonly BrushPreset[] = [
  {
    id: "pencil-on-paper",
    name: msg("Pencil on paper"),
    description: msg("A pencil line that catches the paper grain."),
    brushId: "builtin:pencil",
    settings: {
      ...base("builtin:pencil"),
      grain: { ...DEFAULT_GRAIN, textureId: "builtin:paper", depth: 0.75 },
    },
  },
  {
    id: "charcoal",
    name: msg("Charcoal"),
    description: msg("Rough, broken edges on a coarse grain."),
    brushId: "builtin:chalk",
    settings: {
      ...base("builtin:chalk"),
      taperStart: 0.1,
      taperEnd: 0.2,
      grain: { ...DEFAULT_GRAIN, textureId: "builtin:rough", depth: 0.7, scale: 1.5 },
    },
  },
  {
    id: "dry-brush",
    name: msg("Dry brush"),
    description: msg("A brush running out of paint: a second tip breaks the stroke into streaks."),
    brushId: "builtin:soft-round",
    settings: {
      ...base("builtin:soft-round"),
      spacing: 6,
      dual: { ...DEFAULT_DUAL, mode: "subtract", size: 0.5, scatter: 0.5 },
      grain: { ...DEFAULT_GRAIN, textureId: "builtin:canvas", depth: 0.4 },
    },
  },
  {
    id: "watercolor",
    name: msg("Watercolor"),
    description: msg(
      "Watery paint that blends with the colors under it and fades along the stroke (raster Paint Brush).",
    ),
    brushId: "builtin:soft-round",
    settings: {
      ...base("builtin:soft-round"),
      spacing: 6,
      opacityJitter: 0.15,
      wet: { mix: 0.35, dilution: 0.5, charge: 40 },
      grain: { ...DEFAULT_GRAIN, textureId: "builtin:paper", depth: 0.35 },
    },
  },
  {
    id: "oil-paint",
    name: msg("Oil paint"),
    description: msg("Thick paint that pushes the colors under it around (raster Paint Brush)."),
    brushId: "builtin:soft-round",
    settings: {
      ...base("builtin:soft-round"),
      spacing: 5,
      wet: { mix: 0.6, dilution: 0, charge: 25 },
      grain: { ...DEFAULT_GRAIN, textureId: "builtin:canvas", depth: 0.3 },
    },
  },
];

/** Hazır ayarın şekil fırçası (uç ve ayarlar). */
export function presetBrush(preset: BrushPreset): StrokeBrush {
  return { id: preset.brushId, settings: preset.settings };
}
