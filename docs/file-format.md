# Dosya formatı

Dosya formatı sürümü (`formatVersion`) uygulama sürümünden bağımsız bir tam sayıdır.
Her artışta bu belge güncellenir, bir migrasyon fonksiyonu ve testi eklenir.

## formatVersion 1 (taslak)

Henüz dosyaya kaydetme yok (v0.6'da gelecek); şema `packages/core/src/document.ts` içindeki
`KareDocument` tipiyle tanımlıdır ve v0.6'ya kadar değişebilir.

```json
{
  "formatVersion": 1,
  "id": "doc_x8k2m1q9z0ab",
  "meta": { "name": "Adsız", "fps": 24, "width": 1920, "height": 1080, "duration": 240 },
  "layers": []
}
```
