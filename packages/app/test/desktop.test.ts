import { afterEach, describe, expect, it, vi } from "vitest";

// Masaüstü uygulamasının pencere işleri (v2.23): kapatırken soru ve önizleme penceresi.
// Tauri'nin pencere API'si taklit edilir.

type CloseHandler = (event: { preventDefault(): void }) => Promise<void>;

const tauri = vi.hoisted(() => ({
  closeHandler: null as CloseHandler | null,
  destroyed: 0,
  created: [] as { label: string; options: { url: string; title: string } }[],
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    onCloseRequested: (handler: CloseHandler) => {
      tauri.closeHandler = handler;
      return Promise.resolve(() => {
        tauri.closeHandler = null;
      });
    },
    destroy: () => {
      tauri.destroyed += 1;
      return Promise.resolve();
    },
  }),
}));

vi.mock("@tauri-apps/api/webviewWindow", () => ({
  WebviewWindow: class {
    constructor(label: string, options: { url: string; title: string }) {
      tauri.created.push({ label, options });
    }
    once(event: string, handler: () => void) {
      if (event === "tauri://created") queueMicrotask(handler);
      return Promise.resolve(() => undefined);
    }
  },
}));

/** Kapatma isteği gönderir; olay engellendi mi? */
async function requestClose(): Promise<boolean> {
  let prevented = false;
  await tauri.closeHandler?.({ preventDefault: () => (prevented = true) });
  return prevented;
}

afterEach(() => {
  vi.unstubAllGlobals();
  tauri.closeHandler = null;
  tauri.destroyed = 0;
  tauri.created.length = 0;
});

describe("masaüstü pencereleri", () => {
  it("kapatmayı yakalar; onay gelirse pencereyi kapatır, gelmezse açık bırakır", async () => {
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    const { guardWindowClose } = await import("../src/desktop");
    let answer = false;
    const stop = guardWindowClose(() => Promise.resolve(answer));
    await vi.waitFor(() => expect(tauri.closeHandler).not.toBeNull());

    expect(await requestClose()).toBe(true);
    expect(tauri.destroyed).toBe(0);

    answer = true;
    await requestClose();
    expect(tauri.destroyed).toBe(1);

    stop();
    expect(tauri.closeHandler).toBeNull();
  });

  it("beklenmeyen hatada pencereyi yine kapatır (kullanıcı hapsolmasın)", async () => {
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    const { guardWindowClose } = await import("../src/desktop");
    guardWindowClose(() => Promise.reject(new Error("boom")));
    await vi.waitFor(() => expect(tauri.closeHandler).not.toBeNull());
    await requestClose();
    expect(tauri.destroyed).toBe(1);
  });

  it("tarayıcıda kapatmaya karışmaz", async () => {
    vi.stubGlobal("window", {});
    const { guardWindowClose } = await import("../src/desktop");
    guardWindowClose(() => Promise.resolve(false))();
    await Promise.resolve();
    expect(tauri.closeHandler).toBeNull();
  });

  it("önizlemeyi masaüstünde yeni pencerede, tarayıcıda yeni sekmede açar", async () => {
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    const { openPreviewWindow } = await import("../src/desktop");
    await openPreviewWindow("Walk");
    await openPreviewWindow("Walk");
    expect(tauri.created.map((w) => w.options.url)).toEqual(["player.html", "player.html"]);
    expect(tauri.created[0]?.options.title).toBe("Walk — kare preview");
    // Her önizleme kendi penceresi: etiketler çakışmaz.
    expect(new Set(tauri.created.map((w) => w.label)).size).toBe(2);

    const open = vi.fn();
    vi.stubGlobal("window", { open });
    await openPreviewWindow("Walk");
    expect(open).toHaveBeenCalledWith("/player.html", "_blank", "noopener");
    expect(tauri.created).toHaveLength(2);
  });
});
