// Fırçalar panelinin listeleri (v2.26): yardımcı uçlar ayrılır, adla arama, kütüphane
// fırçalarının eklenmeden önizlenmesi. Saf; test edilir.

import type { DocumentBrush, DocumentTexture, KareDocument } from "@kare/core";
import type { LibraryBrush } from "./brushLibrary";

/**
 * Projenin fırçalarını ikiye ayırır: kendi başına seçilen fırçalar ve yalnızca başka bir fırçanın
 * ikinci ucu (ikili fırça, Procreate birleşik fırçasının parçası) olarak kullanılanlar. Yardımcı
 * uç kendisi de bir ikili fırça değilse ve başka bir fırça onu ikinci uç olarak kullanıyorsa
 * yardımcı sayılır.
 */
export function splitHelperBrushes(brushes: readonly DocumentBrush[]): {
  main: DocumentBrush[];
  helpers: DocumentBrush[];
} {
  const used = new Set(brushes.flatMap((b) => (b.defaults.dual ? [b.defaults.dual.brushId] : [])));
  const main: DocumentBrush[] = [];
  const helpers: DocumentBrush[] = [];
  for (const brush of brushes) {
    (used.has(brush.id) && !brush.defaults.dual ? helpers : main).push(brush);
  }
  return { main, helpers };
}

/** Ad aramaya uyuyor mu (büyük/küçük harf ve baştaki/sondaki boşluk önemsiz)? */
export function matchesBrush(name: string, query: string): boolean {
  const q = query.trim().toLocaleLowerCase();
  return q === "" || name.toLocaleLowerCase().includes(q);
}

/** Kütüphane fırçasının önizlemedeki geçici kimliği (projeye eklenmeden çizilir). */
export const libraryPreviewId = (entry: LibraryBrush) => `library:${entry.id}`;

/**
 * Kütüphane fırçalarını önizleyebilmek için dokümanın bir kopyası: fırçalar ve dokuları kütüphane
 * adresleriyle eklenir. Kopya yalnızca önizlemede kullanılır, projeye girmez.
 */
export function libraryPreviewDoc(
  doc: KareDocument,
  entries: readonly LibraryBrush[],
  baseUrl: string,
): KareDocument {
  if (entries.length === 0) return doc;
  const brushes: DocumentBrush[] = [];
  const textures: DocumentTexture[] = [];
  for (const entry of entries) {
    let defaults = entry.settings;
    if (entry.grain && defaults.grain) {
      const textureId = `library-grain:${entry.id}`;
      textures.push({
        id: textureId,
        name: entry.grain.name,
        src: `${baseUrl}${entry.grain.file}`,
        width: entry.grain.width,
        height: entry.grain.height,
      });
      defaults = { ...defaults, grain: { ...defaults.grain, textureId } };
    }
    brushes.push({
      id: libraryPreviewId(entry),
      name: entry.name,
      src: `${baseUrl}${entry.tip}`,
      width: entry.width,
      height: entry.height,
      defaults,
    });
  }
  return {
    ...doc,
    brushes: [...doc.brushes, ...brushes],
    textures: [...(doc.textures ?? []), ...textures],
  };
}

/** Kütüphane fırçası projede zaten var mı (aynı adla eklenmiş)? Varsa o fırça. */
export function libraryBrushInProject(
  doc: KareDocument,
  entry: LibraryBrush,
): DocumentBrush | undefined {
  return doc.brushes.find((b) => b.name === entry.name);
}
