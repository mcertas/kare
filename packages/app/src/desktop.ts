import { isDesktopApp } from "./files";
import { t } from "./i18n";

// Masaüstü uygulamasına (Tauri) özgü pencere işleri. Tarayıcıda bu işlevler ya tarayıcının
// kendi yolunu kullanır ya da hiçbir şey yapmaz. Tauri modülleri yalnızca masaüstünde yüklenir.

let previewCount = 0;

/**
 * Salt okunur oynatıcıyı (`player.html`) yeni bir pencerede açar. Tarayıcıda yeni sekme;
 * masaüstü uygulamasında `window.open` hiçbir şey açmaz, kabuğa yeni pencere açtırılır.
 * Oynatıcı belgeyi otomatik kayıttan okur: çağırmadan önce taslak yazılmış olmalı.
 */
export async function openPreviewWindow(projectName: string): Promise<void> {
  if (!isDesktopApp()) {
    // Site bir alt adreste olabilir (GitHub Pages: /kare/).
    window.open(`${import.meta.env.BASE_URL}player.html`, "_blank", "noopener");
    return;
  }
  const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
  previewCount += 1;
  const preview = new WebviewWindow(`preview-${previewCount}`, {
    url: "player.html",
    title: t("{name} — kare preview", { name: projectName }),
    width: 960,
    height: 640,
    minWidth: 320,
    minHeight: 240,
  });
  await new Promise<void>((resolve, reject) => {
    void preview.once("tauri://created", () => resolve());
    void preview.once<unknown>("tauri://error", (event) =>
      reject(new Error(String(event.payload))),
    );
  });
}

/** Pencere kapatılmak istenince ne yapılacağı: `true` dönerse pencere kapanır. */
export type CloseGuard = () => Promise<boolean>;

/**
 * Masaüstü uygulamasında ana pencerenin kapatılmasını yakalar (kaydedilmemiş değişiklik
 * sorusu için). Tarayıcıda hiçbir şey yapmaz: orada çalışma otomatik kayıtla saklanır ve
 * sayfa yeniden açılınca geri gelir. Dinlemeyi bırakan işlevi döndürür.
 */
export function guardWindowClose(guard: CloseGuard): () => void {
  if (!isDesktopApp()) return () => undefined;
  let stop: (() => void) | null = null;
  let stopped = false;
  let asking = false;
  void import("@tauri-apps/api/window").then(async ({ getCurrentWindow }) => {
    const window = getCurrentWindow();
    const unlisten = await window.onCloseRequested(async (event) => {
      // Kapatma her zaman önce durdurulur; karar verilince pencere elle yok edilir.
      event.preventDefault();
      if (asking) return;
      asking = true;
      let close = true;
      try {
        close = await guard();
      } catch {
        // Beklenmeyen bir hata kullanıcıyı açık pencereye hapsetmesin; çalışma otomatik
        // kayıtta duruyor.
      } finally {
        asking = false;
      }
      if (close) await window.destroy();
    });
    if (stopped) unlisten();
    else stop = unlisten;
  });
  return () => {
    stopped = true;
    stop?.();
  };
}
