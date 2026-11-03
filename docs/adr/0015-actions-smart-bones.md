# ADR 0015 — Aksiyonlar ve smart bone'lar

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.12, Moho'daki smart bone sistemini getiriyor: kısa poz animasyonları (aksiyonlar) bir
kemiğin açısıyla sürülür (ör. kadranı çevirince kaş kalkar). Kabul ölçütleri: aksiyon farklı
değerlerde doğru karışmalı; aksiyon karışımı kanal sistemiyle çakışmamalı.

## Karar

1. **Aksiyon = dokümandaki ayrı bir `Animation`.** `KareDocument.actions[]` her biri
   `{ id, name, duration, animation, driver }`. Kanal yapısı ana animasyonla aynıdır; böylece
   anahtar, geçiş ve eğri işlemleri değişmeden aksiyonlarda da çalışır. Switch kanalları
   aksiyonda kullanılmaz.
2. **Sürücü: kemiğin kendi açısı.** `driver { boneId, from, to }`; açı `from`'dan `to`'ya
   giderken aksiyon 0. karesinden son karesine doğrusal ilerler, aralık dışında uçta kalır.
   Açı ana kanallardan, aksiyonlar ve kısıtlar uygulanmadan okunur: aksiyonlar birbirini
   sürmez ve kemik kendi sürdüğü aksiyondan etkilenmez; döngü olamaz.
3. **Toplamalı karışım.** Aksiyonun etkisi, kanallarının seçilen karedeki değerinin 0.
   kareye göre farkıdır; farklar kemiklerin kendi değerlerine (kısıtlardan önce), noktaların
   canlandırılmış konumlarına (kemik dönüşümünden önce) ve katman özelliklerine eklenir. Birden
   çok aksiyonun farkları toplanır. Aksiyonun 0. karesi dinlenme duruşudur; farkı sıfırdır.
4. **Kendi değer ile gösterilen değer ayrıdır.** `ResolvedBone.ownValues`,
   `ResolvedLayer.transform` / `ownOpacity` ve `ResolvedVectorLayer.pointOffsets` aksiyon
   farklarını içermez; araçlar ve paneller bunlara göre yazar. Böylece aksiyonun katkısı ana
   anahtarlara yazılmaz (kanal sistemiyle çakışma yok).
5. **Düzenleme bir görünümle yapılır.** `actionView(doc, id)` animasyonu aksiyonunkiyle,
   süreyi aksiyonun uzunluğuyla değiştirir ve aksiyon listesini boşaltır. Editör aksiyon
   düzenlerken araçlara bu görünümü verir; araçların ürettiği komut görünüme uygulanır ve
   `commitActionView` sonucu (kanallar aksiyona, katman ağacı dokümana) tek bir geri
   alınabilir komut olarak yazar. Mevcut araç ve komutların hiçbiri aksiyonu bilmek zorunda
   değildir.
6. **Aksiyonun 0. karesi kilitli.** Otomatik anahtar kuralı 0. karede kanalsız değeri kayda
   yazardı; bu dinlenme duruşunu değiştirirdi. Editör aksiyon düzenlerken 0. karedeki
   değişiklikleri uygulamaz ve aksiyonu 1. karesinden açar; ana animasyonun karesi saklanır.

## Sonuçlar

- Dosya formatı 6 (geçiş: `actions: []`).
- Oynatıcı ve dışa aktarma `evaluate` kullandığı için aksiyonları ek kod olmadan gösterir.
- Kemik silinince aksiyonlardaki kanalları kalkar, sürdüğü aksiyonlar sürücüsüz kalır.
- Arayüz `createEditingStore` ile panellere düzenlenen dokümanı verir; zaman çizelgesi ve
  paneller aksiyonu ayrı kod olmadan düzenler. Aksiyon listesi ve kadranlar asıl dokümanla
  çalışır.
