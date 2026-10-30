# ADR 0004 — Katman ağacı ve dönüşümler

- Durum: Kabul edildi
- Tarih: 2026-10-30

## Bağlam

v0.4 katman türlerini (vektör, grup, resim), iç içe grupları ve katman dönüşümlerini getiriyor.
v0.2–v0.3'te "doküman koordinatı = dünya koordinatı" varsayımı vardı; araçlar ve hit-test bu
varsayıma dayanıyordu.

## Karar

1. **Katmanlar bir ağaçtır.** `GroupLayer.children` alt katmanları tutar; her dizi alttan üste
   çizim sırasıdır. Ağaç işlemleri `core/src/layers.ts` içinde saf fonksiyonlardır ve
   değişmeyen dalları aynı nesne olarak bırakır.
2. **Dönüşüm parametrik saklanır** (`x, y, rotation°, scaleX, scaleY, pivotX, pivotY`), matris
   değil. Böylece v0.5'te her biri ayrı bir animasyon kanalı olabilir. Matris
   `T(x+pivot) · R · S · T(−pivot)` sırasıyla hesaplanır.
3. **`evaluate` ağacı düzleştirir** ve her katmana dünya matrisini, birleşik görünürlüğü ve
   birleşik saydamlığı verir. Renderer yalnızca bu listeyi çizer; gruplar listede kalır
   (dönüştürme aracı için) ama çizilmez.
4. **Araçlar katman koordinatında çalışır.** Editör, işaretçi olayını etkin katmanın ters dünya
   matrisiyle çevirir (`point`, `pixelSize`); dünya koordinatı gereken araçlar için
   `worldPoint` da verilir. Editör katmanı (overlay) çizim için dünyaya geri çevrilir. Böylece
   v0.2–v0.3 araçları değişmeden dönüştürülmüş katmanlarda çalışır.
5. **Düzenlenebilirlik ağaçtan gelir:** bir katman, kendisi ve tüm üst grupları görünür ve
   kilitsizse düzenlenebilir.
6. **Ekranda sabit boyutlu tutamaçlar** için görünüm her çizildiğinde editöre bir ekran
   pikselinin dünya karşılığı bildirilir (`setViewPixelSize`); tutamaçların çizildiği yer ile
   tıklandığı yer aynı hesaptan gelir.

## Sonuçlar

- Dönüştürülmüş katmanda çizim, seçim, kol düzenleme ve boyama ek kod olmadan çalışır.
- Grup saydamlığı şimdilik alt katmanlara çarpılarak uygulanır (gerçek grup saydamlığı ara
  tuvale çizmeyi gerektirir); bilinen sınırlama olarak not edildi.
- Eğik ölçek (shear) desteklenmez; dönüşüm modeli bilerek basit tutuldu.
