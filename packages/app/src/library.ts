import { createId, evaluate, type KareDocument } from "@kare/core";
import { parseDocument } from "@kare/io";
import {
  createCanvas2DRenderer,
  createScratchCanvas,
  scratchContext,
  scratchToPng,
} from "@kare/render";

// İçerik kütüphanesi: projeler arası paylaşılan katmanlar (karakter, dekor). Tarayıcıda,
// otomatik kayıttan ayrı bir IndexedDB veritabanında saklanır; her öğe tek katmanlı bir
// dokümandır (`packageLayer`) ve küçük bir önizleme resmi taşır.

const DB_NAME = "kare-library";
const STORE_NAME = "items";
const THUMB_WIDTH = 160;

export interface LibraryItem {
  readonly id: string;
  readonly name: string;
  /** Eklenme zamanı (ms). */
  readonly created: number;
  /** PNG önizleme (data URL). */
  readonly thumbnail: string;
  readonly doc: KareDocument;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Couldn't open the library"));
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE_NAME, mode).objectStore(STORE_NAME));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Library error"));
    });
  } finally {
    db.close();
  }
}

/** Kütüphanedeki öğeler, eklenme sırasıyla. Bozuk ya da eski biçimdeki kayıtlar doğrulanır. */
export async function listLibrary(): Promise<LibraryItem[]> {
  const raw = await run<unknown[]>("readonly", (store) => store.getAll());
  return raw
    .flatMap((value): LibraryItem[] => {
      if (typeof value !== "object" || value === null) return [];
      const item = value as Partial<LibraryItem> & { doc?: unknown };
      const parsed = parseDocument(item.doc);
      if (!parsed.ok || typeof item.id !== "string") return [];
      return [
        {
          id: item.id,
          name: typeof item.name === "string" ? item.name : parsed.doc.meta.name,
          created: typeof item.created === "number" ? item.created : 0,
          thumbnail: typeof item.thumbnail === "string" ? item.thumbnail : "",
          doc: parsed.doc,
        },
      ];
    })
    .sort((a, b) => a.created - b.created);
}

/** Kitaplık değişince çağrılacaklar (açık Library paneli listeyi yeniler). */
const listeners = new Set<() => void>();
export function subscribeLibrary(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Paketlenmiş katmanı küçük resmiyle kitaplığa ekler. */
export async function addToLibrary(pkg: KareDocument): Promise<LibraryItem> {
  const item: LibraryItem = {
    id: createId("lib"),
    name: pkg.meta.name,
    created: Date.now(),
    thumbnail: await renderThumbnail(pkg).catch(() => ""),
    doc: pkg,
  };
  await putLibraryItem(item);
  for (const listener of listeners) listener();
  return item;
}

export async function putLibraryItem(item: LibraryItem): Promise<void> {
  await run("readwrite", (store) => store.put(item));
}

export async function deleteLibraryItem(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the image"));
    reader.readAsDataURL(blob);
  });
}

/** Paketin 0. karesinin küçük önizlemesi (sayfa oranında, saydam arka plan). */
export async function renderThumbnail(doc: KareDocument): Promise<string> {
  const width = THUMB_WIDTH;
  const height = Math.max(1, Math.round((THUMB_WIDTH * doc.meta.height) / doc.meta.width));
  const canvas = createScratchCanvas(width, height);
  const ctx = canvas && scratchContext(canvas);
  if (!canvas || !ctx) return "";
  const renderer = createCanvas2DRenderer(ctx, { mode: "output", background: null });
  const scene = evaluate(doc, 0);
  await renderer.prepare(scene);
  renderer.render(scene, {
    width,
    height,
    pixelRatio: 1,
    panX: 0,
    panY: 0,
    zoom: width / doc.meta.width,
  });
  return blobToDataUrl(await scratchToPng(canvas));
}
