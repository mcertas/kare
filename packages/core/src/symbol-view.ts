import type { KareDocument, SymbolDefinition } from "./document";
import type { Id } from "./ids";

// Bağlı sembolün doküman görünümü (v2.0). Sembol kendi katmanları ve zaman çizelgesiyle küçük
// bir doküman gibi davranır: değerlendirme ve "Edit Symbol" bu görünümle çalışır. Fırçalar,
// dokular ve semboller dokümanla ortaktır; aksiyonlar, ses, işaretçiler, klipler, düzenler ve
// kamera ana animasyona aittir.

export function findSymbol(doc: KareDocument, id: Id): SymbolDefinition | undefined {
  return doc.symbols?.find((s) => s.id === id);
}

/** Sembolü düzenlemek ya da çözmek için dokümanın görünümü. */
export function symbolDocument(doc: KareDocument, def: SymbolDefinition): KareDocument {
  const { clips: _clips, comps: _comps, camera: _camera, ...rest } = doc;
  void _clips;
  void _comps;
  void _camera;
  return {
    ...rest,
    meta: { ...doc.meta, duration: Math.max(1, def.duration) },
    layers: def.layers,
    animation: def.animation,
    actions: [],
    audio: [],
    markers: [],
  };
}

/** Çözülmüş sembol içeriğinin kimliği: örnek kimliği ve içerikteki katman kimliği. */
export const SYMBOL_ID_SEPARATOR = "/";

export const symbolContentId = (instanceId: Id, layerId: Id): Id =>
  `${instanceId}${SYMBOL_ID_SEPARATOR}${layerId}`;

/** Sembolün kendi karesi: örneğin karesi sembolün süresine sarılır ya da son karede durur. */
export function symbolFrame(frame: number, duration: number, loop: boolean): number {
  const d = Math.max(1, duration);
  if (!loop) return Math.min(Math.max(0, frame), d - 1);
  return ((frame % d) + d) % d;
}
