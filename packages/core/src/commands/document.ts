import type { Command } from "../command";
import type { DocumentMeta, KareDocument } from "../document";

/** FPS ve süre gibi doküman ayarlarını değiştirir. */
export function updateMeta(
  doc: KareDocument,
  patch: Partial<Omit<DocumentMeta, "name">>,
  label = "Doküman ayarlarını değiştir",
): Command {
  const previous = doc.meta;
  const next = { ...doc.meta, ...patch };
  return {
    label,
    apply: (d) => ({ ...d, meta: { ...d.meta, ...next, name: d.meta.name } }),
    revert: (d) => ({ ...d, meta: { ...previous, name: d.meta.name } }),
  };
}

function withName(doc: KareDocument, name: string): KareDocument {
  return { ...doc, meta: { ...doc.meta, name } };
}

export function renameDocument(doc: KareDocument, name: string): Command {
  const previous = doc.meta.name;
  return {
    label: "Doküman adını değiştir",
    apply: (d) => withName(d, name),
    revert: (d) => withName(d, previous),
  };
}
