# ADR 0013 — Esnek bağlama (flexi-bind) ve ağırlıklar

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.8'deki katı bağlamada her nokta tek kemikle hareket eder; dirsek gibi eklemlerde şekil
kırılır. v0.11 Moho'daki "flexi-binding"i getiriyor: noktalar yakınlarındaki kemiklerden
ağırlıklı etkilenir, kemiklerin etki alanı (bone strength) ayarlanır ve ağırlıklar elle
boyanabilir. Kabul ölçütü: dirsek bükülmesinde şekil bozulmadan makul görünmeli.

## Karar

1. **Doğrusal karışım (linear blend skinning).** Noktanın dönüşümü kemik dönüşümlerinin
   (`Dᵢ = kemik(kare) × kemik(dinlenme)⁻¹`) ağırlıklı toplamıdır; ağırlık toplamı 1'den
   küçükse kalan pay birim dönüşüme gider (nokta o oranda yerinde kalır). Kolların
   dönüşümü aynı matrisin doğrusal kısmıdır. 2B'de "candy-wrapper" sorunu yoktur; dış
   kenardaki hafif esneme kabul edildi (test: komşu noktalar arası adım %30–%150).
2. **Etki fonksiyonu `1 / (1 + (d/r)⁸)`.** `d` noktanın dinlenme duruşunda kemik parçasına
   uzaklığı, `r` kemiğin `strength`'i. Kemiğin üstünde 1, sınırda 0,5, 2r'de %0,4: alanın
   içi kemiğe tam bağlıdır, sınırda iki kemik yumuşakça karışır, uzak kemiklerin etkisi
   önemsizdir. Hiçbir yerde sıçrama yoktur. Ağırlıklar normalize edilir (toplam 1); böylece
   esnek bağlı her nokta en az bir kemikle hareket eder. `strength = 0` kemiği dışarıda tutar.
3. **Ağırlıklar dinlenme duruşundan hesaplanır ve önbelleklenir.** Kayıtlı nokta konumları
   ve 0. karedeki katman dönüşümleri kullanılır; böylece animasyonda ağırlık değişmez ve
   hesap kemik/katman değişmedikçe yeniden yapılmaz (`WeakMap`, `evaluate` saf kalır).
4. **Veri kemik katmanında:** `flexiBindings` (katman → kemik listesi veya `null` = hepsi)
   ve `pointWeights` (nokta → kemik → ağırlık), katı bağlamalar gibi. Kemik silinince
   listelerden ve ağırlıklardan çıkar; listesi boşalan katmanın esnek bağı kalkar (boş liste
   "hepsi" anlamına gelmesin diye `null` ayrı tutulur).
5. **Öncelik: katı nokta bağı > boyanmış ağırlık > katmanın esnek bağı.** Bir katman ya katı
   ya esnek bağlıdır (biri diğerini kaldırır). Boyamak noktanın katı bağını, katı bağlamak
   boyanmış ağırlığı siler; böylece bir noktanın tek bir geçerli kuralı olur.
6. **Fırça normalize ağırlıklarla çalışır.** Artırmak `w ← (1−a)·w + a·[kemik]` (diğerleri
   orantılı azalır); azaltmak kemiğin payını diğer kemiklere orantılı dağıtır, başka kemik
   yoksa nokta yerinde kalmaya başlar. Darbe sıklığı fare olayına değil yol uzunluğuna
   bağlıdır.
7. **Görselleştirme editör katmanında.** `ResolvedVectorLayer.boneWeights` editöre her
   noktanın geçerli ağırlıklarını verir; Bone Strength aracı etki alanlarını kapsül olarak,
   Paint Weights aracı noktaları ısı haritası (mavi 0 → kırmızı 1) olarak çizer. Seçili kemik
   etkin katmanın iskeletine ait olabilir (çizim katmanı etkinken de kemik seçilir).

## Sonuçlar

- Dosya formatı 5 (geçiş: kemiklere `strength = length / 2`).
- Eski dosyaların görünümü değişmez; esnek bağlama katman başına açılır.
- Esnek bağlama yalnızca vektör katmanlarında; resim ve grup katmanları katı bağlanır.
- Ağırlıklar kemiklerin dinlenme duruşuna bağlı olduğundan 0. karede kemik oynatmak otomatik
  ağırlıkları değiştirir (kurulum duruşu, Moho'daki gibi).
