import type { OnionMode } from "@kare/core";

/** Onion skin ayarları (arayüz tercihi, dosyaya yazılmaz). */
export interface OnionSettings {
  readonly enabled: boolean;
  /** Önceki ve sonraki kaç kare ya da çizim (1–5). */
  readonly frames: number;
  /** Kareler mi çizimler mi sayılır (v2.22). */
  readonly mode: OnionMode;
  /** Yalnızca etkin katman mı, bütün katmanlar mı (v2.22). */
  readonly layers: "active" | "all";
  /** Yalnızca ana hatlar (v2.22). */
  readonly outline: boolean;
  /** Önceki ve sonraki karelerin rengi, `#rrggbb` (v2.22). */
  readonly beforeColor: string;
  readonly afterColor: string;
  /** En yakın komşunun saydamlığı, 0.05–1; uzaklaştıkça soluklaşır (v2.22). */
  readonly opacity: number;
}

export const ONION_FRAME_COUNTS = [1, 2, 3, 4, 5] as const;

/** Varsayılanlar: v2.21'e kadarki görünüm (yeşil önceki, gri sonraki, %40). */
export const DEFAULT_ONION: OnionSettings = {
  enabled: false,
  frames: 2,
  mode: "frames",
  layers: "active",
  outline: false,
  beforeColor: "#30a46c",
  afterColor: "#8b8f98",
  opacity: 0.4,
};

const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/**
 * Saklanmış ayarı doğrular; eksik ya da geçersiz alanlar varsayılanla doldurulur (eski
 * sürümlerin kaydında yalnızca `enabled` ve `frames` vardır).
 */
export function normalizeOnion(raw: unknown): OnionSettings {
  if (typeof raw !== "object" || raw === null) return DEFAULT_ONION;
  const r = raw as Record<string, unknown>;
  const frames = typeof r["frames"] === "number" ? Math.round(r["frames"]) : DEFAULT_ONION.frames;
  const opacity = typeof r["opacity"] === "number" ? r["opacity"] : DEFAULT_ONION.opacity;
  return {
    enabled: r["enabled"] === true,
    frames: Math.min(5, Math.max(1, frames)),
    mode: r["mode"] === "drawings" ? "drawings" : "frames",
    layers: r["layers"] === "all" ? "all" : "active",
    outline: r["outline"] === true,
    beforeColor: isHex(r["beforeColor"]) ? r["beforeColor"] : DEFAULT_ONION.beforeColor,
    afterColor: isHex(r["afterColor"]) ? r["afterColor"] : DEFAULT_ONION.afterColor,
    opacity: Math.min(1, Math.max(0.05, opacity)),
  };
}

/** Komşunun saydamlığı: en yakın `opacity`, uzaklaştıkça soluklaşır. */
export function ghostOpacity(settings: OnionSettings, offset: number): number {
  return settings.opacity * (1 - (Math.abs(offset) - 1) / (settings.frames + 1));
}
