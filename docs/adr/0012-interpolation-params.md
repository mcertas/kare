# ADR 0012 — Parametreli geçiş türleri

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.10 Bézier eğrileri ve "bounce", "elastic" gibi hazır hareketler getiriyor. Bézier'in kolları
ve esnemenin genliği her anahtarda farklı olabilmeli; eğri editörü (2. bölüm) bunları
sürükleyerek değiştirecek. Yol haritasının kabul ölçütü: yeni bir geçiş türü çekirdeğe
dokunmadan eklenebilmeli.

## Karar

1. **Geçiş = kayıttaki bir fonksiyon `easing(t, params)`.** `t` 0–1 ilerleme, sonuç karışım
   oranı (0'da 0, 1'de 1; arada 0–1 dışına çıkabilir). `params` anahtarın kendi ayarları; yoksa
   türün `defaultParams`'ı. Türün `params` listesi (ad, en küçük, en büyük) arayüzü besler: zaman
   çizelgesi ayar alanlarını kayda bakarak kendisi çizer.
2. **Ayarlar anahtarda saklanır** (`Keyframe.params?: number[]`), o anahtardan sonrakine geçişe
   aittir (geçiş türü gibi). Tür değişince eski ayarlar silinir; aynı türde kalınca değer yazmak
   (otomatik anahtar) ayarları korur.
3. **Bézier CSS ile aynı tanımdır:** `[x1, y1, x2, y2]`, uçlar (0,0) ve (1,1). x tekdüze
   olsun diye x kolları 0–1'e sıkıştırılır; y serbesttir (taşma mümkün). x(s) = t Newton ile,
   yakınsamazsa ikiye bölmeyle çözülür.
4. **Bilinmeyen tür doğrusal sayılır;** böylece eklentiyle kaydedilmiş bir türü bilmeyen sürüm
   dosyayı yine açar.

5. **Eğri editörü hesap yapmaz, örnekler.** Eğriler `sampleCurve` ile `channelValue`'dan
   (oynatmanın kullandığı fonksiyon) çeyrek kare aralıkla örneklenir; bu yüzden editörde
   görülen eğri oynatmadakiyle aynıdır (`core/test/interpolation.test.ts`). Bezier kolları
   anahtarlar arasındaki orana çevrilip `setKeysParams` ile yazılır; x 0–1'e sıkıştırılır.

## Sonuçlar

- Dosya formatı 4 (geçiş 3 → 4 yapısal değişiklik yapmaz).
- `core/test/interpolation.test.ts` çekirdeği değiştirmeden bir tür kaydedip dokümanda
  kullanarak mimari ölçütü doğrular.
