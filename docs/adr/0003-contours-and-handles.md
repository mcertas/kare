# ADR 0003 — Konturlu şekiller ve bezier kolları

- Durum: Kabul edildi
- Tarih: 2026-10-30

## Bağlam

v0.3 bezier eğriler, dolgu ve delikli şekiller getiriyor. v0.2'de şekil, tek bir nokta dizisiydi.
Delik için bir şeklin birden çok kapalı yolu birlikte doldurabilmesi gerekiyor.

## Karar

1. **Şekil = stil + konturlar.** `Shape { contours[], style }`, `Contour { points[], closed }`.
   Bir şeklin kapalı konturları tek yol olarak ve `fillRule` ile doldurulur (SVG/Canvas ile
   aynı anlam). Delik açmak, iç içe şekilleri `combineShapes` ile birleştirmektir. Varsayılan
   kural `evenodd`: kontur yönünden bağımsız olarak iç kontur delik olur.
2. **Kollar noktaya bağıl saklanır.** Noktayı taşımak kolları da taşır; taşıma komutu kollara
   dokunmaz.
3. **Nokta modu kolların ilişkisini belirler** (`corner`, `smooth`, `symmetric`, `auto`). Kol
   düzenleme kuralı tek bir saf fonksiyondadır (`withHandle`).
4. **`auto` kollar `evaluate` içinde çözülür.** Dokümanda saklanmaz; komşu nokta hareket edince
   (ileride animasyonda da) kendiliğinden güncellenir. Renderer, hit-test ve araçlar hep çözülmüş
   sahneyi kullanır, böylece çizilen ile tıklanan eğri aynıdır.
5. **Çizgiye nokta eklemek de Casteljau ile böler** (`splitSegment`); şeklin görüntüsü değişmez.
6. **Dolgu hit-testi eğrileri düzleştirir** (parça başına 16 alt parça) ve sarım sayısıyla
   dolgu kuralını uygular.

## Sonuçlar

- Delikler ve çoklu yollar ileride (ör. metin, boolean işlemler) aynı modelle temsil edilir.
- Kontur yönüne bağlı `nonzero` kuralı da desteklenir ama kullanıcıya varsayılan olarak
  sunulmaz.
- Dolgu hit-testi yaklaşık bir çokgen kullanır; kenara çok yakın tıklamalarda çizimle bir
  pikselden az fark olabilir. Çizgi hit-testi ise eğrinin kendisini kullanır.
