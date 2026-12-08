# Proje Kuralları (kare)

Web tabanlı 2D vektör/kemik animasyon programı. Yol haritası: `animasyon-programi-yol-haritasi.md`.
Kullanıcıyla Türkçe konuş. kare evrensel dil olarak İngilizceyi kullanır (yerel diller ileride
çeviri olarak eklenecek): arayüz metinleri (menüler, düğmeler, ipuçları, hata iletileri, undo
geçmişindeki işlem adları), örnek/eğitim projeleri, kullanıcı belgeleri (README, `docs/guide/`,
kısayol listesi, PRIVACY) ve geliştirici belgeleri (`docs/adr`, `docs/*.md`, CHANGELOG)
**İngilizce**; kod tanımlayıcıları İngilizce. Kod yorumları ve commit mesajları Türkçe.

## Komutlar

pnpm 9 global olarak kurulu (`npm install -g pnpm@9`); kök betikler iç içe `pnpm` çağırır.

- `pnpm install` — bağımlılıklar
- `pnpm dev` — geliştirme sunucusu (http://localhost:5173)
- `pnpm test` — tüm paketlerin birim testleri (Vitest)
- `pnpm typecheck` / `pnpm lint` / `pnpm format`
- `pnpm build` — tip kontrolü + üretim derlemesi
- `pnpm manual` — kılavuz ekran görüntüleri (`docs/guide/images`), README vitrini (`docs/media`) + PDF
  (`docs/kare-user-manual.pdf`); arayüz değişince yeniden çalıştır. Şimdilik yalnızca İngilizce
  (ADR 0078); çeviri altyapısı (`t()`, `msg()`) yeni diller için kullanılmaya devam eder.
- Kılavuz (`docs/guide`) Adobe yardımı gibi bölüm klasörlerinde konu sayfalarıdır; sıra
  `docs/guide/contents.json`'da. Yeni sayfa oraya eklenir; `pnpm guide` içindekileri ve sayfa
  sonu gezinmesini üretir, kırık bağlantıyı ve eksik görüntüyü yakalar (CI'da `--check`).
  Ekran görüntüleri `docs/manual/shots/*.mjs` modüllerinde, numaralı işaretler `lib.mjs` `mark`.

## Paketler

Bağımlılık yönü: `geometry` ← `core` ← `tools`; `render` ← `core`; `app` hepsini kullanır.

- `packages/geometry` — Vec2, Mat2D, Rect, Segment; ileride bezier/kesişim. DOM'suz.
- `packages/core` — doküman modeli, ID, Command, undo/redo, vektör komutları, `evaluate`,
  hit-test, `Overlay` tipi. DOM'suz.
- `packages/tools` — araç registry'si, `Editor` (seçim, etkin araç), araçlar. DOM'suz; soyut
  olaylar alır, Node'da uçtan uca test edilir.
- `packages/render` — `Renderer` arayüzü, Canvas2D uygulaması, viewport matematiği.
- `packages/app` — React arayüzü (Vite); DOM olaylarını editöre çevirir.
- `packages/io` — dosya formatı: şema doğrulama (zod), geçişler, `.kare` (zip) ve `.json`. DOM'suz.
- `packages/app/player.html` — salt okunur oynatıcı (editörsüz).
- `src-tauri/` — masaüstü kabuğu (Tauri, Rust). Kurulum dosyaları yalnızca GitHub Actions'ta
  (`.github/workflows/desktop.yml`, `v*` etiketi) üretilir; yerelde derlenmez, simgeler CI'da
  `logo.png`'den üretilir.

Bağımlılık yönüne `core` ← `io` eklenir; `app` dışa aktarmayı (`src/export`) içerir.

Paketler derlenmeden kaynak olarak kullanılır (`exports` → `src/index.ts`).

## Kurallar

- Dil: TypeScript strict. `any` yasak; gerekirse `unknown` + doğrulama.
- `packages/core` ve `packages/geometry` DOM/Canvas/React'e bağımlı OLAMAZ (tsconfig `lib`'de DOM yok).
- Doküman modeli düz ve değiştirilemez (readonly) veridir; nesnelere ID ile referans ver.
- Her kullanıcı eylemi bir Command'dır ve undo/redo desteklemelidir. Sürükleme gibi sürekli
  işlemler aynı `transaction` kimliğiyle tek undo adımına birleşir.
- Animasyon değerleri `evaluate(doc, frame)` saf fonksiyonundan gelir; renderer yalnızca
  `ResolvedScene` görür.
- Yeni araç/katman/interpolatör = registry'ye kayıt, çekirdekte if/else değil.
- Dosya formatı değişirse: `formatVersion` artır + migrasyon + test + `docs/file-format.md`.
- Her değişiklik: test + `CHANGELOG.md` girdisi. Conventional Commits kullan.
- Mimari karar değişirse `docs/adr`'ye yeni kayıt ekle.
- Üçüncü taraf kod/varlık kopyalama; yeni bağımlılığı `LICENSES.md`'ye ekle.
