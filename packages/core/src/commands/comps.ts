import type { Command } from "../command";
import type { KareDocument, Layer, LayerComp } from "../document";
import { createId, type Id } from "../ids";
import { flattenLayers, isContainer } from "../layers";
import { patchDocument } from "./animation";

/** Şu anda görünür olan katmanların kimlikleri (katman ağacı sırasıyla). */
export function visibleLayerIds(doc: KareDocument): Id[] {
  return flattenLayers(doc.layers)
    .filter(({ layer }) => layer.visible)
    .map(({ layer }) => layer.id);
}

function findComp(doc: KareDocument, compId: Id): LayerComp {
  const comp = doc.comps?.find((c) => c.id === compId);
  if (!comp) throw new Error(`Layer comp not found: ${compId}`);
  return comp;
}

/** Katmanların görünürlüğünü düzene göre ayarlar; değişmeyen katmanlar aynı nesne kalır. */
function showComp(layers: readonly Layer[], shown: ReadonlySet<Id>): readonly Layer[] {
  let changed = false;
  const next = layers.map((layer) => {
    let out: Layer = layer;
    if (isContainer(layer)) {
      const children = showComp(layer.children, shown);
      if (children !== layer.children) out = { ...layer, children } as Layer;
    }
    const visible = shown.has(layer.id);
    if (visible !== layer.visible) out = { ...out, visible };
    if (out !== layer) changed = true;
    return out;
  });
  return changed ? next : layers;
}

/**
 * Düzeni uygulanmış doküman (saf): düzendeki katmanlar görünür, ötekiler gizli. Dışa aktarma
 * belgeyi değiştirmeden bir düzeni çizmek için kullanır.
 */
export function withComp(doc: KareDocument, compId: Id): KareDocument {
  const comp = findComp(doc, compId);
  const layers = showComp(doc.layers, new Set(comp.layers));
  return layers === doc.layers ? doc : { ...doc, layers };
}

/** Katmanların şu anki görünürlüğü düzenle aynı mı (silinmiş katmanlar sayılmaz)? */
export function compMatches(doc: KareDocument, compId: Id): boolean {
  return withComp(doc, compId) === doc;
}

/** Şu anki görünürlükten yeni düzen; düzen listenin sonuna eklenir. */
export function addComp(doc: KareDocument, name: string, id: Id = createId("comp")): Command {
  const comp: LayerComp = { id, name, layers: visibleLayerIds(doc) };
  return patchDocument(doc, "New layer comp", { comps: [...(doc.comps ?? []), comp] });
}

function patchComp(
  doc: KareDocument,
  compId: Id,
  label: string,
  patch: Partial<Omit<LayerComp, "id">>,
): Command {
  findComp(doc, compId);
  return patchDocument(doc, label, {
    comps: (doc.comps ?? []).map((c) => (c.id === compId ? { ...c, ...patch } : c)),
  });
}

/** Düzeni şu anki görünürlükle yeniden kaydeder. */
export function updateComp(doc: KareDocument, compId: Id): Command {
  return patchComp(doc, compId, "Update layer comp", { layers: visibleLayerIds(doc) });
}

export function renameComp(doc: KareDocument, compId: Id, name: string): Command {
  return patchComp(doc, compId, "Rename layer comp", { name });
}

export function deleteComp(doc: KareDocument, compId: Id): Command {
  findComp(doc, compId);
  return patchDocument(doc, "Delete layer comp", {
    comps: (doc.comps ?? []).filter((c) => c.id !== compId),
  });
}

/** Düzeni gösterir: katmanların görünürlüğü düzendeki gibi olur (tek undo adımı). */
export function applyComp(doc: KareDocument, compId: Id): Command {
  const layers = withComp(doc, compId).layers;
  return patchDocument(doc, "Show layer comp", { layers });
}
