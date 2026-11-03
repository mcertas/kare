# ADR 0009 — Kemik sistemi: veri modeli ve ileri kinematik

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.8 ile Moho'daki gibi kemiklerle animasyon başlıyor: kemik katmanı, kemik ağacı, ileri
kinematik (FK), kemik kanalları ve (2. bölümde) şekilleri kemiğe bağlama.

## Karar

1. **Kemik katmanı bir kaptır.** `BoneLayer` hem kemikleri (`bones`) hem alt katmanları
   (`children`) taşır; alt katmanlar grup gibi davranır. Ağaç yardımcıları "grup" yerine
   `isContainer` (grup veya kemik katmanı) ile çalışır.
2. **Kemikler düz dizi, ağaç `parentId` ile.** Kemik kimlikleri doküman genelinde tekildir;
   kanallar `animation.bones[kemikId]` altında. Döngü ve olmayan ebeveyn dosya açarken
   reddedilir; `solveBones` bozuk veride yine de çökmez (o kemiği kök sayar).
3. **Yerel koordinat.** Kök kemiğin konumu katman koordinatında, çocuğunki ebeveyn kemiğin
   koordinatında; açı ebeveyne göredir. Kemiğin matrisi
   `ebeveyn × taşı(x, y) × döndür(angle) × ölçekle(scale)`. Böylece ebeveyni döndürmek tek
   değeri değiştirir ve çocuklar kendiliğinden döner. Ölçek eşittir (tek `scale`), kemik
   matrisleri yalnızca taşıma, döndürme ve eşit ölçekten oluşur: herhangi bir duruştan yerel
   değerlere kesin olarak dönülebilir (`localValuesFor`).
4. **Dinlenme duruşu = kayıtlı değerler.** Kanallar animasyonu verir; kayıtlı değerler
   dinlenme duruşudur. Otomatik anahtar kuralı katmanlardakiyle aynıdır: kanalı olmayan
   değer ilk karede kayıtlı değeri değiştirir. 2. bölümdeki bağlama, şekli kemiğin dinlenme
   matrisinden şimdiki matrisine taşıyacaktır (`ResolvedBone.restMatrix` bunun için var).
5. **Ebeveyn değiştirme ve silme duruşu korur.** Kemik dinlenme duruşunda dünyadaki yerinde
   kalacak şekilde yeni ebeveyne göre yerel değerleri yeniden hesaplanır. Kemiğin kanalları
   yeniden hesaplanmaz (eski ebeveyne göre yazılmışlardır); bu, Moho'daki davranışa benzer.
6. **Kemikler editör katmanında çizilir.** `ResolvedScene` kemikleri içerir ama renderer
   çıktıda çizmez; editör etkin kemik katmanının kemiklerini `Overlay.bones` ile çizer.
   Seçili kemik editör durumundadır (`selectedBoneId`), dokümanda değil.

7. **Katı bağlama kemik katmanında saklanır** (`layerBindings`, `pointBindings`): kemik
   silinince bağları aynı yerde temizlenir, iskelet kopyalanınca birlikte taşınır. Bağlı
   nesne `D = kemik(kare) × kemik(dinlenme)⁻¹` ile taşınır; dinlenme duruşunda D birimdir,
   yani kemik çizildiği/bağlandığı yerde şekil yerinde kalır. Bağlı noktalar canlandırılmış
   konumlarından sonra, otomatik kollar hesaplanmadan önce taşınır. Editörde sürüklenen
   bağlı nokta, D'nin tersiyle kayıtlı konuma çevrilir (`ResolvedVectorLayer.pointDeforms`).

## Sonuçlar

- Dosya formatı 2'ye çıktı (geçiş: `animation.bones = {}`).
- Kemik kanalları mevcut anahtar işlemlerine (sil, taşı, kopyala, geçiş türü) `ChannelRef`
  türü `bone` ile katıldı; zaman çizelgesi ek kod gerektirmeden kemik anahtarlarını düzenler.
- Esnek (yumuşak) bağlama ve ağırlıklar yok; her nokta tek kemiğe bağlıdır. Bağlı noktanın
  kolunu dönmüş bir duruşta sürüklemek kolu kemik dönüşümü uygulanmamış gibi yazar.
- Eşit olmayan ölçek (kemik boyunca esneme) bu modelde yok; gerekirse ayrı bir özellik olarak
  eklenir ve `localValuesFor` genelleştirilir.
