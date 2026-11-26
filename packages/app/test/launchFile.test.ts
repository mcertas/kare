import { createDocument } from "@kare/core";
import { serializeJson } from "@kare/io";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LaunchOpen } from "../src/files";

// Masaüstü uygulamasında çift tıklanan .kare dosyasını açma (v2.21.2). Kabuğun komutları
// taklit edilir: dosya adı ve ham baytlar.

const doc = createDocument({ name: "Launched" });
const bytes = new TextEncoder().encode(serializeJson(doc));
const listeners: (() => void)[] = [];

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn((command: string) =>
    Promise.resolve(command === "launch_file_name" ? "scene.kare" : bytes.buffer),
  ),
}));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn((_event: string, handler: () => void) => {
    listeners.push(handler);
    return Promise.resolve(() => undefined);
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("masaüstünde açılış dosyası", () => {
  it("kabuğun verdiği dosyayı okuyup açar; tanıtıcısı yoktur", async () => {
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    const { onLaunchFiles, isDesktopApp } = await import("../src/files");
    expect(isDesktopApp()).toBe(true);
    const opened = new Promise<Awaited<ReturnType<LaunchOpen>>>((resolve) =>
      onLaunchFiles((load) => void load().then((value) => resolve(value))),
    );
    const { result, file } = await opened;
    expect(result.ok && result.doc.meta.name).toBe("Launched");
    expect(file).toEqual({ name: "scene.kare", format: "kare", handle: null });
    // macOS'ta uygulama açıkken gelen dosya için olay dinlenir.
    await vi.waitFor(() => expect(listeners).toHaveLength(1));
  });
});
