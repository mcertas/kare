import type { DocumentStore, KareDocument } from "@kare/core";

// Geçici otomatik kayıt: dosyaya kaydetme v0.6'da gelene kadar çalışma tarayıcıda (IndexedDB)
// tutulur. Dosya formatı o zamana kadar taslak olduğu için kayıt anahtarı sürümlüdür; biçim
// değişirse eski kayıt yüklenmez.
const DB_NAME = "kare";
const STORE_NAME = "autosave";
const KEY = "draft-v0.5";
const DELAY_MS = 800;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Couldn't open IndexedDB"));
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE_NAME, mode).objectStore(STORE_NAME));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("IndexedDB error"));
    });
  } finally {
    db.close();
  }
}

/** Kaydın beklenen biçimde olduğunu kabaca doğrular; v0.6'da şema doğrulaması gelecek. */
function looksLikeDocument(value: unknown): value is KareDocument {
  if (typeof value !== "object" || value === null) return false;
  const doc = value as Partial<KareDocument>;
  return (
    doc.formatVersion === 1 &&
    Array.isArray(doc.layers) &&
    typeof doc.meta === "object" &&
    typeof doc.animation === "object" &&
    doc.animation !== null &&
    typeof doc.animation.layers === "object" &&
    typeof doc.animation.points === "object"
  );
}

export async function loadAutosave(): Promise<KareDocument | null> {
  try {
    const value = await run<unknown>("readonly", (store) => store.get(KEY));
    return looksLikeDocument(value) ? value : null;
  } catch {
    return null;
  }
}

/** Hemen kaydeder (ör. oynatıcı aynı kaydı okumadan önce). */
export async function saveDraft(doc: KareDocument): Promise<void> {
  await run("readwrite", (store) => store.put(doc, KEY));
}

export async function clearAutosave(): Promise<void> {
  await run("readwrite", (store) => store.delete(KEY));
}

/**
 * Doküman her değiştiğinde kısa bir gecikmeyle kaydeder. `onSaved` kayıt bitince, `onError`
 * kaydedilemezse (ör. depolama dolu) çağrılır. Dönen fonksiyon kaydı durdurur.
 */
export function startAutosave(
  store: DocumentStore,
  onSaved: (at: Date) => void,
  onError: () => void,
): () => void {
  let timer = 0;
  let lastDoc = store.getState().doc;
  const unsubscribe = store.subscribe(() => {
    const doc = store.getState().doc;
    if (doc === lastDoc) return;
    lastDoc = doc;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      run("readwrite", (s) => s.put(doc, KEY)).then(() => onSaved(new Date()), onError);
    }, DELAY_MS);
  });
  return () => {
    window.clearTimeout(timer);
    unsubscribe();
  };
}
