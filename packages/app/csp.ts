// İçerik güvenlik politikası (CSP, v2.21.1). vite.config.ts derlenmiş sayfalara ekler;
// src-tauri/tauri.conf.json aynısını kullanır (test/csp.test.ts eşitliği denetler).

/**
 * İçerik güvenlik politikası (CSP, v2.21.1): sayfa yalnızca kendi dosyalarını ve dosyanın içine
 * gömülü (`data:`, `blob:`) kaynakları yükler, kod üretemez, başka sitelere bağlanamaz.
 * Yalnızca derlemede eklenir: geliştirme sunucusu satır içi betik ve canlı bağlantı kullanır.
 * Masaüstü uygulaması (src-tauri/tauri.conf.json) aynı politikayı kullanır.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  // React stilleri öğelere yazar; satır içi stil betik çalıştıramaz.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  // Gömülü kaynaklar fetch ile çözülür (data:); ipc: masaüstü kabuğunun iç kanalı (tarayıcıda
  // anlamsız).
  "connect-src 'self' data: blob: ipc: http://ipc.localhost",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

/**
 * Oynatıcı sayfası `?src=` ile verilen bir adresteki animasyonu indirebilir (gömme özelliği):
 * yalnızca ona başka sitelere bağlanma izni verilir.
 */
export const PLAYER_POLICY = CONTENT_SECURITY_POLICY.replace(
  "connect-src 'self' data: blob: ipc: http://ipc.localhost",
  "connect-src 'self' data: blob: ipc: http://ipc.localhost https:",
);
