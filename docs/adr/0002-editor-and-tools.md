# ADR 0002 — Editör ve araç sistemi

- Durum: Kabul edildi
- Tarih: 2026-10-30

## Bağlam

v0.2 ile kullanıcı tuvalde nokta ekleyip seçip taşıyabiliyor. Araçlar ileride çoğalacak
(bezier, kemik, ağırlık boyama...) ve her biri dokümanı değiştirecek. Araç mantığının test
edilebilir olması ve arayüzden ayrılması gerekiyor.

## Karar

1. **`tools` paketi DOM'suzdur.** Araçlar tarayıcı olaylarını değil, dünya koordinatlı soyut
   `ToolPointerEvent` / `ToolKeyEvent` alır. Arayüz (`app`) çeviriyi yapar. Böylece araçlar
   ve editör Node'da uçtan uca test edilir.
2. **Araçlar bir registry'ye kaydedilir.** `Tool` arayüzü (`pointerDown/Move/Up`, `keyDown`,
   `overlay`, `cursor`, `shortcut`, `hint`) yeni araç eklemenin tek yoludur.
3. **Editör durumu dokümandan ayrıdır.** Seçim, etkin araç ve etkin katman `Editor`'da tutulur,
   kaydedilmez ve undo geçmişine girmez. Undo sonrası artık olmayan noktalar seçimden düşer.
4. **Araçlar dokümanı yalnızca komutlarla değiştirir.** Sürükleme, aracın açtığı bir
   transaction kimliğiyle tek undo adımına birleşir; nokta ekleyip sürüklemek de tek adımdır.
5. **Editör yardımcıları `Overlay` olarak çizilir.** Tutamaçlar, vurgu, önizleme ve seçim kutusu
   sahneye ait değildir; renderer bunları ekran uzayında, zoom'dan bağımsız boyutta çizer.
   Oynatıcı ve dışa aktarma overlay vermez.
6. **Hit-test saf fonksiyondur (`core`).** Tolerans ekran pikseli olarak tanımlanır ve dünya
   birimine `pixelSize` (1 / zoom) ile çevrilir.

## Sonuçlar

- Araç davranışı (100 noktalı şekil, kutu seçim, tek adımlık sürükleme) tarayıcısız test edilir.
- Komutlar oluşturuldukları andaki şekil listesini yakalar; bu, doğrusal geçmişte doğrudur ama
  ileride eş zamanlı düzenlemeye geçilirse delta tabanlı komutlar gerekebilir.
- Katman dönüşümleri (v0.4) geldiğinde araçlar dünya koordinatını katman koordinatına çevirmeli.
