# ADR 0007 — Platform stratejisi (web, PWA, masaüstü, mobil)

- Durum: Kabul edildi
- Tarih: 2026-10-30

## Bağlam

kare web uygulaması olarak geliştiriliyor; ileride Windows, macOS, Linux, iPad ve Android'de
yüklenen bir uygulama olması isteniyor.

## Karar

1. **Şimdi: PWA.** Web uygulama manifest'i, `.kare` dosya bağlantısı (`file_handlers` +
   `launchQueue`) ve derlenmiş sürümde önce-ağ service worker'ı. Ek bir çerçeve gerekmez.
2. **1.0 sonrası masaüstü: Tauri** (Rust arka uç, işletim sisteminin web görünümü). Electron
   yedek seçenektir (her yerde aynı Chromium, ama büyük kurulum).
3. **Mobil (iPad/Android):** paketleme (Capacitor veya Tauri 2) kolaydır; asıl iş dokunmatik
   arayüzdür ve yol haritasında 1.0 sonrasındadır.
4. **Taşınabilirliği korumak için kurallar:**
   - `core`, `geometry`, `tools`, `io` tarayıcıdan bağımsız kalır.
   - Tarayıcıya özgü işler ayrı, değiştirilebilir modüllerdedir: `app/src/files.ts` (dosya
     aç/kaydet), `app/src/autosave.ts` (IndexedDB), `app/src/export/` (WebCodecs, tuval).
     Masaüstü sürümünde bunların yerine işletim sistemi karşılıkları yazılır.
   - Girdi her zaman işaretçi olaylarıyla (pointer events) alınır; kalem ve dokunmatik ekran
     fareyle aynı yoldan gelir.
5. **Service worker yalnızca derlenmiş sürümde.** Geliştirme sunucusu modülleri her
   değişiklikte farklı adreslerle sunduğu için önbellek farklı zamanların kodunu karıştırıyordu;
   geliştirmede eski kayıtlar silinir.

## Sonuçlar

- Yüklü PWA, Chrome/Edge'in desteklediği platformlarda dosya bağlantısıyla çalışır. iPad'de
  Safari dosya bağlantısını ve WebCodecs kodlamayı sınırlı desteklediği için tam deneyim
  yerel paketleme (Tauri/Capacitor) bekler.
- Uygulama henüz bir sunucuda yayında değil; yüklenen PWA bu bilgisayardaki `pnpm app`
  sunucusundan bir kez yüklenip sonra önbellekten çalışır.
