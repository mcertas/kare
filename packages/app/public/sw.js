// kare service worker: önce ağ, ağ yoksa önbellek.
// Sunucu çalışırken her zaman en güncel dosyalar gelir (geliştirmede eski kod görünmez);
// sunucu kapalıyken veya çevrimdışıyken yüklü uygulama son açılan haliyle başlar.

const CACHE = "kare-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Yalnızca kendi sitemizin GET istekleri; geliştirme sunucusunun canlı yenileme
  // bağlantıları ve başka sitelere giden istekler olduğu gibi geçer.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.includes("/@vite/client") || url.search.includes("token=")) return;
  // Uygulamanın kök sayfası: site bir alt adreste olabilir (GitHub Pages: /kare/).
  const root = new URL(self.registration.scope).pathname;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: url.pathname === root });
        return cached ?? Response.error();
      }),
  );
});
