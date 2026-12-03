import { createId, type DocumentStore, type KareDocument } from "@kare/core";
import { ASSET_PREFIX, createAssetLedger, hydrate } from "./draftAssets";
import { parseDocument } from "@kare/io";
import type { ProjectFile } from "./files";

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

/** Ayrı saklanan büyük dosyaların (v2.24) anahtar öneki. */
const ASSET_KEY = "asset:";

/** Oturumun dosya defteri: hangi büyük dosya hangi kimlikle saklı (bkz. draftAssets.ts). */
const ledger = createAssetLedger(() => createId("ast"));

/** Kayıttaki referansların kimlikleri. */
function referencedIds(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    if (value.startsWith(ASSET_PREFIX)) out.add(value.slice(ASSET_PREFIX.length));
  } else if (typeof value === "object" && value !== null) {
    for (const item of Array.isArray(value) ? value : Object.values(value)) {
      referencedIds(item, out);
    }
  }
  return out;
}

export async function loadAutosave(): Promise<KareDocument | null> {
  try {
    const value = await run<unknown>("readonly", (store) => store.get(KEY));
    // Eski biçimdeki kayıt dosya açar gibi güncel formata geçirilir.
    if (value === undefined) return null;
    // Ayrı saklanan dosyalar (v2.24) yerlerine konur ve deftere işlenir.
    const assets = new Map<string, string>();
    for (const id of referencedIds(value)) {
      const data = await run<unknown>("readonly", (store) => store.get(ASSET_KEY + id));
      if (typeof data === "string") {
        assets.set(id, data);
        ledger.remember(id, data);
      }
    }
    const parsed = parseDocument(assets.size > 0 ? hydrate(value, (id) => assets.get(id)) : value);
    return parsed.ok ? parsed.doc : null;
  } catch {
    return null;
  }
}

/**
 * Belgeyi yazar: büyük dosyalar ayrı kayıtlara (yalnızca yeniler), belge referanslarla; artık
 * kullanılmayan dosya kayıtları silinir. Hepsi tek işlemde.
 */
async function writeDraft(doc: KareDocument): Promise<void> {
  const { value, fresh, used } = ledger.dehydrate(doc);
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      for (const [id, data] of fresh) store.put(data, ASSET_KEY + id);
      store.put(value, KEY);
      const keys = store.getAllKeys();
      keys.onsuccess = () => {
        for (const key of keys.result) {
          if (typeof key === "string" && key.startsWith(ASSET_KEY)) {
            if (!used.has(key.slice(ASSET_KEY.length))) store.delete(key);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB error"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB aborted"));
    });
    ledger.markSaved(fresh.keys());
  } finally {
    db.close();
  }
}

/** Hemen kaydeder (ör. oynatıcı aynı kaydı okumadan önce). */
export async function saveDraft(doc: KareDocument): Promise<void> {
  await writeDraft(doc);
}

/** Kaydedilen dosyanın kaydı (ad, biçim ve dosya erişimi); sayfa yenilenince geri gelir. */
const FILE_KEY = "project-file";

/**
 * Kaydedilmemiş değişiklik var mı (v2.15.3): sayfa yenilenince geri gelen çalışma dosyaya
 * kaydedilmemişse New ve Open yine sorsun.
 */
const DIRTY_KEY = "unsaved-changes";

export async function rememberUnsaved(unsaved: boolean): Promise<void> {
  try {
    await run("readwrite", (store) => store.put(unsaved, DIRTY_KEY));
  } catch {
    // Kaydedilemezse yalnızca uyarı eksik kalır.
  }
}

/** Kayıtlı durum; hiç yazılmamışsa (eski sürüm) `null`. */
export async function loadUnsaved(): Promise<boolean | null> {
  try {
    const value = await run<unknown>("readonly", (store) => store.get(DIRTY_KEY));
    return typeof value === "boolean" ? value : null;
  } catch {
    return null;
  }
}

export async function clearAutosave(): Promise<void> {
  await run("readwrite", (store) => store.delete(KEY));
  const keys = await run("readonly", (store) => store.getAllKeys());
  for (const key of keys) {
    if (typeof key === "string" && key.startsWith(ASSET_KEY)) {
      await run("readwrite", (store) => store.delete(key));
    }
  }
  await run("readwrite", (store) => store.delete(FILE_KEY));
  await run("readwrite", (store) => store.delete(DIRTY_KEY));
}

/**
 * Açık projenin dosyasını hatırlar: Save sayfa yenilense de aynı dosyaya yazsın. Dosya erişimi
 * (FileSystemFileHandle) tarayıcının kendi deposunda saklanabilir; yazma izni gerekirse
 * kaydederken bir kez sorulur. `null`: dosya yok (yeni ya da örnek proje).
 */
export async function rememberProjectFile(file: ProjectFile | null): Promise<void> {
  try {
    if (file?.handle || file?.path) await run("readwrite", (store) => store.put(file, FILE_KEY));
    else await run("readwrite", (store) => store.delete(FILE_KEY));
  } catch {
    // Saklanamazsa yalnızca bu oturumda hatırlanır.
  }
}

export async function loadProjectFile(): Promise<ProjectFile | null> {
  try {
    const value = await run<unknown>("readonly", (store) => store.get(FILE_KEY));
    if (typeof value !== "object" || value === null) return null;
    const file = value as Partial<ProjectFile>;
    if (typeof file.name !== "string" || (file.format !== "kare" && file.format !== "json")) {
      return null;
    }
    // Masaüstünde (v2.24) tanıtıcı yerine yol saklanır.
    if (typeof file.path === "string") {
      return { name: file.name, format: file.format, handle: null, path: file.path };
    }
    return file.handle ? { name: file.name, format: file.format, handle: file.handle } : null;
  } catch {
    return null;
  }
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
      writeDraft(doc).then(() => onSaved(new Date()), onError);
    }, DELAY_MS);
  });
  return () => {
    window.clearTimeout(timer);
    unsubscribe();
  };
}
