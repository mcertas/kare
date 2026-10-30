# Değişiklik Günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/), sürümleme
[Semantic Versioning](https://semver.org/lang/tr/) kurallarına uyar.

## [0.1.0] — Geliştiriliyor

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
