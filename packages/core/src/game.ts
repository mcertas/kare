import type { KareDocument } from "./document";
import { lastFrame } from "./frames";

// Oyun motoru çıktısı (v2.14): işaretçilerden klipler (adlı kare aralıkları, döngü ve geçiş)
// ve olaylar (adım sesi, efekt tetikleme). Sprite sheet JSON'u ve ileride başka çıktılar
// bunları okur.

/** Oyun çıktısındaki bir klip: from–to kareleri (ikisi de dahil). */
export interface GameClip {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  readonly loop: boolean;
  /** Klip bitince geçilecek klip (yoksa null): yalnızca var olan bir klibin adı. */
  readonly next: string | null;
}

/** Oyun çıktısındaki bir olay. */
export interface GameEvent {
  readonly frame: number;
  readonly name: string;
  /** İşaretçinin notu (boşsa ""): olaya iliştirilen veri. */
  readonly data: string;
}

/**
 * Klipler, kare sırasıyla. Her klip işaretçisi bir klip başlatır; klip bir sonraki klip
 * işaretçisinden bir önceki kareye (sonuncusu dokümanın son karesine) kadar sürer. Aynı
 * karedeki ikinci klip işaretçisi yok sayılır. Adsız klibe "clip N" adı verilir; aynı adlar
 * "-2", "-3" ile ayrılır.
 */
export function gameClips(doc: KareDocument): GameClip[] {
  const last = lastFrame(doc.meta);
  const starts = doc.markers
    .filter((m) => m.game?.kind === "clip" && m.frame <= last)
    .sort((a, b) => a.frame - b.frame)
    .filter((m, i, all) => i === 0 || all[i - 1]?.frame !== m.frame);
  const used = new Set<string>();
  const named = starts.map((m, i) => {
    const base = m.label.trim() || `clip ${i + 1}`;
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base}-${n}`;
    used.add(name);
    return { marker: m, name };
  });
  return named.map(({ marker, name }, i) => {
    const game = marker.game?.kind === "clip" ? marker.game : undefined;
    const end = named[i + 1]?.marker.frame;
    const next = game?.next?.trim();
    return {
      name,
      from: marker.frame,
      to: end === undefined ? last : end - 1,
      loop: game?.loop ?? false,
      next: next && used.has(next) ? next : null,
    };
  });
}

/** Olaylar, kare sırasıyla (dokümanın dışındakiler atılır). */
export function gameEvents(doc: KareDocument): GameEvent[] {
  const last = lastFrame(doc.meta);
  return doc.markers
    .filter((m) => m.game?.kind === "event" && m.frame <= last)
    .sort((a, b) => a.frame - b.frame)
    .map((m) => ({ frame: m.frame, name: m.label.trim() || "event", data: m.note }));
}
