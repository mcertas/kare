import type { Id, KareDocument } from "@kare/core";

// Renk paleti (v2.26): arayüzün gördüğü hali (etkin takımın renkleriyle örnekler).

/** Arayüzdeki bir palet örneği: adı ve etkin takımdaki rengi. */
export interface PaletteEntry {
  readonly id: Id;
  readonly name: string;
  readonly color: string;
}

/** Etkin takıma göre örnekler, sırasıyla; palet yoksa boş. */
export function paletteEntries(doc: KareDocument): PaletteEntry[] {
  const palette = doc.palette;
  if (!palette) return [];
  const active = palette.sets.find((s) => s.id === palette.active) ?? palette.sets[0];
  return palette.swatches.flatMap((s) => {
    const color = active?.colors[s.id];
    return color ? [{ id: s.id, name: s.name, color }] : [];
  });
}

/** Yeni örneğe verilecek ad: "Color N" (çevrilmez; kullanıcı yeniden adlandırır). */
export function nextSwatchName(doc: KareDocument): string {
  const names = new Set(doc.palette?.swatches.map((s) => s.name) ?? []);
  let n = (doc.palette?.swatches.length ?? 0) + 1;
  while (names.has(`Color ${n}`)) n++;
  return `Color ${n}`;
}

/** Yeni takıma verilecek ad: "Set N". */
export function nextSetName(doc: KareDocument): string {
  const names = new Set(doc.palette?.sets.map((s) => s.name) ?? []);
  let n = (doc.palette?.sets.length ?? 0) + 1;
  while (names.has(`Set ${n}`)) n++;
  return `Set ${n}`;
}

/** Renk seçicideki palet satırının ihtiyaçları. */
export interface PaletteChoice {
  readonly entries: readonly PaletteEntry[];
  /** Bu rengin bağlı olduğu örnek. */
  readonly linked?: Id | undefined;
  /** Örneği uygular (renk ve bağlantı). */
  readonly onPick: (entry: PaletteEntry) => void;
  /** Geçerli rengi palete yeni örnek olarak ekler ve bağlar. */
  readonly onAdd: (color: string) => void;
}
