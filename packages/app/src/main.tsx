import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { loadAutosave, loadProjectFile, loadUnsaved } from "./autosave";
import { CrashGuard } from "./components/CrashGuard";
import { isDesktopApp } from "./files";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root not found");

// Yüklü uygulama (PWA) sunucu kapalıyken de açılabilsin. Yalnızca derlenmiş sürümde:
// geliştirme sunucusu modülleri her değişiklikte farklı adreslerle sunar ve önbellek
// farklı zamanların kodunu karıştırır. Geliştirmede eski kayıtlar temizlenir.
// Masaüstü uygulamasında (Tauri, v2.21) dosyalar zaten yerelde: service worker gerekmez.
const desktop = isDesktopApp();
if ("serviceWorker" in navigator && !desktop) {
  if (import.meta.env.PROD) {
    // Kapsam (scope) sw.js'nin klasörüdür: GitHub Pages'te /kare/.
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Service worker olmadan da uygulama normal çalışır.
    });
  } else {
    void navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => Promise.all(registrations.map((r) => r.unregister())))
      .then(() => caches.keys())
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))));
  }
}

// Önceki çalışma varsa onunla ve (kaydedildiyse) dosyasıyla başla.
void Promise.all([loadAutosave(), loadProjectFile(), loadUnsaved()]).then(
  ([restored, file, unsaved]) => {
    createRoot(root).render(
      <StrictMode>
        <CrashGuard version={__APP_VERSION__}>
          <App
            initialDoc={restored}
            initialFile={restored ? file : null}
            // Dosyası olmayan geri gelmiş çalışma hiç kaydedilmemiştir; eski sürümün kaydında
            // durum bilgisi yoksa böyle varsayılır.
            initialUnsaved={restored !== null && (unsaved ?? !file)}
          />
        </CrashGuard>
      </StrictMode>,
    );
  },
);
