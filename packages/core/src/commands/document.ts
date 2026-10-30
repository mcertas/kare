import type { Command } from "../command";
import type { KareDocument } from "../document";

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
