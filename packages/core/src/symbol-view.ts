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
  // v2.27: sembolün kareleri de 1..süre; 0. kare (kurulum) ana belgenin 0. karesinde görünür.
  const d = Math.max(1, Math.round(duration));
  if (frame <= 0) return 0;
  if (!loop) return Math.min(frame, d);
  return ((frame - 1) % d) + 1;
}
