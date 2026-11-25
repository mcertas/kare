import { gameClips, gameEvents, type KareDocument } from "@kare/core";

// Sprite sheet (v2.14): kareler tek bir PNG'de ızgara hâlinde, yanında oyun motorlarının
// okuduğu JSON. JSON, Aseprite'ın "array" biçimini izler (Phaser, Godot, Unity ve Defold
// içe aktarıcıları bunu tanır): `frames` dizisi ve `meta.frameTags`. kare'ye özgü klip ayarları
// (döngü, sonraki klip) ve olaylar `meta.kare` altında; tanımayan okuyucular yok sayar.

/** Sayfanın kenar uzunluğu sınırı: çoğu ekran kartı ve motor 8192'yi kabul eder. */
export const MAX_SHEET_SIZE = 8192;
/** Kareler arası boşluk (filtrelemede komşu kare sızmasın). */
export const SHEET_PADDING = 2;

export interface SheetLayout {
  readonly columns: number;
  readonly rows: number;
  readonly width: number;
  readonly height: number;
  /** Her karenin sayfadaki sol üst köşesi. */
  readonly cells: readonly { readonly x: number; readonly y: number }[];
}

/**
 * Kareleri olabildiğince kare bir sayfaya dizer. Sığmazsa `null` (çağıran küçültmeyi ya da
 * kare aralığını önerir).
 */
export function sheetLayout(
  count: number,
  frameWidth: number,
  frameHeight: number,
  padding = SHEET_PADDING,
  maxSize = MAX_SHEET_SIZE,
): SheetLayout | null {
  if (count <= 0) return null;
  const cellW = frameWidth + padding;
  const cellH = frameHeight + padding;
  let best: SheetLayout | null = null;
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const width = columns * cellW - padding;
    const height = rows * cellH - padding;
    if (width > maxSize) break;
    if (height > maxSize) continue;
    const score = Math.max(width, height);
    if (!best || score < Math.max(best.width, best.height)) {
      best = { columns, rows, width, height, cells: [] };
    }
  }
  if (!best) return null;
  const { columns } = best;
  const cells = Array.from({ length: count }, (_, i) => ({
    x: (i % columns) * cellW,
    y: Math.floor(i / columns) * cellH,
  }));
  return { ...best, cells };
}

/** Aseprite "array" biçiminde bir kare. */
export interface SheetFrame {
  readonly filename: string;
  readonly frame: { x: number; y: number; w: number; h: number };
  readonly rotated: false;
  readonly trimmed: false;
  readonly spriteSourceSize: { x: number; y: number; w: number; h: number };
  readonly sourceSize: { w: number; h: number };
  /** Milisaniye. */
  readonly duration: number;
}

export interface SheetJson {
  readonly frames: readonly SheetFrame[];
  readonly meta: {
    readonly app: string;
    readonly version: string;
    readonly image: string;
    readonly format: "RGBA8888";
    readonly size: { w: number; h: number };
    readonly scale: string;
    readonly frameTags: readonly {
      name: string;
      from: number;
      to: number;
      direction: "forward";
      repeat?: string;
    }[];
    readonly kare: {
      readonly fps: number;
      readonly clips: readonly {
        name: string;
        from: number;
        to: number;
        loop: boolean;
        next: string | null;
      }[];
      readonly events: readonly { frame: number; name: string; data: string }[];
    };
  };
}

/**
 * Sayfanın JSON'u. `frames`: sayfadaki karelerin doküman kare numaraları (sırasıyla). Klipler
 * ve olaylar sayfadaki sıra numaralarına çevrilir; sayfada olmayan kareler atılır.
 */
export function sheetJson(
  doc: KareDocument,
  layout: SheetLayout,
  frames: readonly number[],
  size: { readonly w: number; readonly h: number },
  image: string,
  version: string,
  scale: number,
): SheetJson {
  const indexOf = new Map(frames.map((f, i) => [f, i]));
  const duration = Math.round(1000 / Math.max(1, doc.meta.fps));
  const base = doc.meta.name.trim() || "kare";
  const sheetFrames = frames.map((f, i): SheetFrame => {
    const cell = layout.cells[i] ?? { x: 0, y: 0 };
    return {
      filename: `${base} ${f}`,
      frame: { x: cell.x, y: cell.y, w: size.w, h: size.h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: size.w, h: size.h },
      sourceSize: { w: size.w, h: size.h },
      duration,
    };
  });
  /** Belge karesini sayfadaki sıraya çevirir; aralık sayfanın dışındaysa `null`. */
  const span = (from: number, to: number) => {
    const inside = frames.filter((f) => f >= from && f <= to);
    const first = inside[0];
    const last = inside.at(-1);
    if (first === undefined || last === undefined) return null;
    return { from: indexOf.get(first) ?? 0, to: indexOf.get(last) ?? 0 };
  };
  const clips = gameClips(doc).flatMap((clip) => {
    const s = span(clip.from, clip.to);
    return s ? [{ ...clip, ...s }] : [];
  });
  const events = gameEvents(doc).flatMap((event) => {
    const i = indexOf.get(event.frame);
    return i === undefined ? [] : [{ ...event, frame: i }];
  });
  return {
    frames: sheetFrames,
    meta: {
      app: "kare",
      version,
      image,
      format: "RGBA8888",
      size: { w: layout.width, h: layout.height },
      scale: String(scale),
      frameTags: clips.map((c) => ({
        name: c.name,
        from: c.from,
        to: c.to,
        direction: "forward" as const,
        // Aseprite: tekrar sayısı; döngüsüz klip bir kez oynar.
        ...(c.loop ? {} : { repeat: "1" }),
      })),
      kare: { fps: doc.meta.fps, clips, events },
    },
  };
}
