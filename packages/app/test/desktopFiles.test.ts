import { createDocument } from "@kare/core";
import { serializeJson } from "@kare/io";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Masaüstünde yerel dosya pencereleri (v2.24). Tauri'nin dialog ve fs eklentileri taklit edilir:
// diyalog bir yol döndürür, dosyalar bellekteki bir haritada.

const tauri = vi.hoisted(() => ({
  files: new Map<string, Uint8Array>(),
  denied: new Set<string>(),
  openPath: null as string | null,
  savePath: null as string | null,
  saveCalls: [] as { defaultPath?: string; filters?: { extensions: string[] }[] }[],
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: () => Promise.resolve(tauri.openPath),
  save: (options: { defaultPath?: string; filters?: { extensions: string[] }[] }) => {
    tauri.saveCalls.push(options);
    return Promise.resolve(tauri.savePath);
  },
}));

vi.mock("@tauri-apps/plugin-fs", () => ({
  stat: (path: string) => Promise.resolve({ size: tauri.files.get(path)?.length ?? 0 }),
  readFile: (path: string) => {
    const data = tauri.files.get(path);
    return data ? Promise.resolve(data) : Promise.reject(new Error("not found"));
  },
  writeFile: (path: string, data: Uint8Array) => {
    if (tauri.denied.has(path)) return Promise.reject(new Error("forbidden path"));
    tauri.files.set(path, data);
    return Promise.resolve();
  },
}));

beforeEach(() => {
  vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
});

afterEach(() => {
  vi.unstubAllGlobals();
  tauri.files.clear();
  tauri.denied.clear();
  tauri.openPath = null;
  tauri.savePath = null;
  tauri.saveCalls.length = 0;
});

describe("masaüstünde dosya açma ve kaydetme", () => {
  it("yerel pencerede seçilen dosyayı açar ve yolunu hatırlar", async () => {
    const { openProjectFile } = await import("../src/files");
    const doc = createDocument({ name: "Walk" });
    tauri.files.set("/home/ada/walk.json", new TextEncoder().encode(serializeJson(doc)));
    tauri.openPath = "/home/ada/walk.json";
    const opened = await openProjectFile();
    expect(opened?.result.ok && opened.result.doc.meta.name).toBe("Walk");
    expect(opened?.file).toEqual({
      name: "walk.json",
      format: "json",
      handle: null,
      path: "/home/ada/walk.json",
    });
    tauri.openPath = null;
    expect(await openProjectFile()).toBeNull();
  });

  it("ilk kayıtta yer sorar (uzantı eklenir), sonra aynı yola yazar", async () => {
    const { saveProjectFile } = await import("../src/files");
    const doc = createDocument({ name: "Run" });
    // Windows yolu: ters bölü ayırıcılarıyla.
    const folder = ["C:", "Users", "ada"].join("\\");
    tauri.savePath = `${folder}\\run`;
    const saved = await saveProjectFile(doc, null);
    expect(saved).toEqual({
      name: "run.kare",
      format: "kare",
      handle: null,
      path: `${folder}\\run.kare`,
    });
    expect(tauri.saveCalls[0]?.defaultPath).toBe("Run.kare");
    expect(tauri.files.get(`${folder}\\run.kare`)?.[0]).toBe(0x50); // zip
    tauri.savePath = null;
    const again = await saveProjectFile(doc, saved);
    expect(again).toBe(saved);
    expect(tauri.saveCalls).toHaveLength(1);
  });

  it("yazılamayan yolda (izin bitti) yeniden yer sorar; vazgeçilirse null", async () => {
    const { saveProjectFile } = await import("../src/files");
    const doc = createDocument();
    const old = { name: "a.kare", format: "kare" as const, handle: null, path: "/old/a.kare" };
    tauri.denied.add("/old/a.kare");
    tauri.savePath = "/new/a.kare";
    expect((await saveProjectFile(doc, old))?.path).toBe("/new/a.kare");
    tauri.savePath = null;
    expect(await saveProjectFile(doc, old)).toBeNull();
  });

  it("dışa aktarılan dosyayı seçilen yere yazar", async () => {
    const { saveBlob } = await import("../src/files");
    tauri.savePath = "/home/ada/clip.gif";
    const name = await saveBlob(new Blob([new Uint8Array([1, 2, 3])]), "clip.gif");
    expect(name).toBe("clip.gif");
    expect([...(tauri.files.get("/home/ada/clip.gif") ?? [])]).toEqual([1, 2, 3]);
    expect(tauri.saveCalls[0]?.filters?.[0]?.extensions).toEqual(["gif"]);
  });

  it("çok büyük dosyayı okumadan reddeder", async () => {
    const { openProjectFile } = await import("../src/files");
    tauri.files.set("/big.kare", new Uint8Array(1));
    tauri.openPath = "/big.kare";
    const { FILE_LIMITS } = await import("@kare/io");
    const huge = FILE_LIMITS.fileBytes + 1;
    const fsMock = await import("@tauri-apps/plugin-fs");
    vi.spyOn(fsMock, "stat").mockResolvedValueOnce({ size: huge } as never);
    const opened = await openProjectFile();
    expect(opened?.result.ok).toBe(false);
  });
});
