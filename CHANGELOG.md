# Değişiklik Günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/), sürümleme
[Semantic Versioning](https://semver.org/lang/tr/) kurallarına uyar.

## [0.3.0] — 2026-10-30

### Eklendi

- **Bezier eğriler:** her noktanın iki kolu ve modu var — köşe (bağımsız), yumuşak (aynı
  doğrultu), simetrik, otomatik (komşulardan hesaplanır).
- **Eğri aracı (C):** seçili noktaların kollarını göster ve sürükle; Alt ile kolları ayır, Alt ile
  noktadan sürükleyerek kolsuz noktadan kol çek.
- **Boya kovası (B):** içe tıkla dolgu, çizgiye tıkla (veya Shift) çizgi rengi; Alt+tıkla renk al.
- **Stil:** şekil başına dolgu, çizgi rengi, çizgi kalınlığı ve dolgu kuralı. Kapatılan şekil
  geçerli dolgu rengiyle boyanır.
- **Delikli şekiller:** bir şekil birden çok konturdan oluşabilir; "Birleştir" iç içe şekilleri
  tek şekil yapar ve dolgu kuralına göre delik açar.
- **Panel:** renk seçiciler, "yok" seçeneği, kalınlık, 16 renklik palet (tıkla: dolgu,
  Shift+tıkla: çizgi), sıralama (en öne / öne / arkaya / en arkaya), dolgu kuralı, Yumuşat ve
  Keskinleştir.
- `geometry`: kübik bezier (değer, bölme, uzunluk, en yakın nokta, düzleştirme), sarım sayısı
  ve dolgu kuralına göre içinde-mi testi.
- `core`: `splitSegment` (çizgiye nokta eklemek eğrinin şeklini korur), `updatePoints`,
  `setShapeStyle`, `reorderShapes`, `combineShapes`, otomatik kolların `evaluate` içinde
  çözülmesi, dolgu hit-testi.

### Değişti

- Şekil modeli: `Shape.points/closed` yerine `Shape.contours[]` ve `Shape.style`; noktalarda
  `mode`, `handleIn`, `handleOut`. `setShapeClosed` → `setContourClosed`.
- Seç aracı: çoklu seçimdeki bir noktaya kımıldatmadan tıklamak seçimi o noktaya indirir.
- Hit-test eğrileri ve dolguyu hesaba katar; `HitResult` artık `contourId` içerir ve `fill`
  türü eklendi.

## [0.2.0] — 2026-10-30

### Eklendi

- Vektör çizim temelleri: şekiller (sıralı noktalar, açık/kapalı), yeni dokümanda varsayılan
  "Katman 1".
- Yeni `tools` paketi: araç kaydı (registry), tarayıcıdan bağımsız editör (seçim, etkin araç,
  vurgu), araçlar:
  - **Seç (V):** tıklama, Shift ile ekle/çıkar, kutu seçim, seçimi veya çizgiyi sürükleyerek
    taşıma.
  - **Nokta ekle (A):** art arda tıklayarak çizme, önizleme çizgisi, çizgiye tıklayarak araya
    ekleme, ilk noktaya tıklayarak şekli kapatma, ekle+sürükle tek undo adımı.
  - **Taşı (T):** her yerden sürükleyerek seçimi taşıma.
- Kısayollar: Delete/Backspace (sil), Esc (seçimi kaldır / çizimi bitir), Ctrl+A (tümünü seç),
  ok tuşları (1 birim, Shift ile 10).
- `core`: vektör komutları (`addShape`, `insertPoint`, `setPointPositions`, `deletePoints`,
  `setShapeClosed`), hit-test (nokta ve çizgi, ekranda sabit tolerans), `Overlay` tipi.
- `geometry`: `Rect`, `Segment`, doğru parçasına izdüşüm.
- `render`: şekil çizimi ve editör katmanı (tutamaçlar, vurgu, önizleme, seçim kutusu).

### Değişti

- `Renderer.render` isteğe bağlı `overlay` alır; `hitTest` tolerans parametresi alır.
  `HitResult` ve `Rect` sırasıyla `core` ve `geometry` paketlerine taşındı.

## [0.1.0] — 2026-10-30

### Eklendi

- pnpm monorepo: `core`, `geometry`, `render`, `app` paketleri; TypeScript strict, ESLint,
  Prettier, Vitest, GitHub Actions CI.
- `core`: ID'li doküman modeli, `Command` arayüzü, transaction destekli undo/redo geçmişi,
  `createDocumentStore`, örnek `renameDocument` komutu, `evaluate`.
- `geometry`: `Vec2` ve `Mat2D` (çarpma, ters alma, nokta dönüşümü).
- `render`: `Renderer` arayüzü, Canvas2D renderer, viewport (pan, imleç etrafında zoom,
  sığdırma, yeniden boyutlandırma).
- `app`: üst bar (doküman adı, geri al/yinele), araç çubuğu ve sağ panel yer tutucuları, tuval
  (orta tuş veya Space+sürükle ile kaydırma, tekerlekle zoom, Shift+1 ile sığdırma).
