# ADR 0010 — Switch katmanı, kare kare çizim ve onion skin

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.9'un ilk bölümü geleneksel animasyonu getiriyor: aynı yerde kareye göre farklı çizimler
(ağız şekilleri, el pozları), kare kare çizim ve komşu karelerin soluk gösterimi (onion skin).

## Karar

1. **Switch bir kap katmandır** (`isContainer`); alt katmanları gruptaki gibi taşınır, sıralanır,
   kopyalanır. Her karede yalnızca biri görünür. Görünmeyenler de sahnede çözülür (görünmez
   işaretli) ki araçlar onları düzenleyebilsin.
2. **Hangi alt katmanın görüneceği bir kanaldır** (`animation.switches`, değer: alt katman
   kimliği). `ChannelValue` metni de kapsar; metin değerleri karışmaz (`mix` öndekini döndürür).
   Böylece silme, taşıma, kopyalama, zaman çizelgesi gibi anahtar işlemleri ek kod olmadan switch
   anahtarlarında da çalışır. Otomatik anahtar kuralı aynıdır: kanalı yoksa 0. karede kayıtlı
   `current` değişir.
3. **Kare kare çizim ayrı bir katman türü değildir:** switch katmanına "o karede yeni çizim"
   eklemektir (`addDrawingAtFrame`). Çizim bir vektör katmanıdır; o kareden itibaren gösterilir
   ve isteğe bağlı olarak görünen çizimin kopyasıyla başlar. Ağız senkronu (2. bölüm) da aynı
   switch anahtarlarını kullanacak.
4. **Onion skin bir çizim seçeneğidir, doküman verisi değildir.** `onionSkin` (core, saf) komşu
   karelerin yalnızca etkin katmanı (etkin katman bir switch'in içindeyse switch'in tamamı)
   içeren sahnelerini verir; renderer bunları tek renkte ve soluk olarak asıl sahnenin altına
   çizer (`SceneGhost`). Önceki kareler kırmızı, sonrakiler yeşil. Oynatma sırasında çizilmez.
   Ayar (açık/kapalı, ±kare) tarayıcı tercihidir.

## Sonuçlar

- Dosya formatı 3'e çıktı (geçiş: `animation.switches = {}`).
- Onion skin her çizimde `2 × kare sayısı` kez `evaluate` çağırır; 500 şekilde ±3 kare yaklaşık
  2 ms (`docs/performance.md`). Gerekirse komşu sahneler doküman ve kareye göre önbelleğe
  alınabilir.
