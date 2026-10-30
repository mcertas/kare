# ADR 0006 — Dosyalar, doğrulama ve dışa aktarma

- Durum: Kabul edildi
- Tarih: 2026-10-30

## Bağlam

v0.6 ile çalışmalar dosyaya kaydedilip açılıyor ve resim/video olarak dışa aktarılıyor
(Alpha 1). Kaydedilen dosyalar ileride daha yeni sürümlerde açılabilmeli; bozuk veya eksik
dosyalar uygulamayı çökertmemeli.

## Karar

1. **Ayrı `io` paketi, DOM'suz.** Dosya biçimleri (okuma, yazma, doğrulama, geçiş) Node'da
   test edilir. Dosya seçme, indirme ve dışa aktarma (tuval, WebCodecs) arayüzdedir (`app`).
2. **İki biçim:** `.kare` (zip: `project.json` + `assets/` içinde resimler; resimler yeniden
   sıkıştırılmaz) ve düz `.json` (resimler data URL olarak içinde). Açarken uzantıya değil
   içeriğe bakılır (zip imzası "PK").
3. **Açma sırası: JSON → geçiş (migrasyon) → varlıkları çözme → şema doğrulama.** Şema
   `zod` ile tanımlıdır; nesneler `looseObject` olduğu için bilinmeyen alanlar korunur
   (daha yeni bir sürümün eklediği alanlar eski sürümde kaydedince kaybolmaz). Şemanın
   yakalayamadığı kurallar (kimliklerin tekilliği, anahtarların sıralı olması) ayrıca
   denetlenir. Hata iletisi bozuk alanın yolunu verir (`layers[0].opacity: ...`).
4. **`formatVersion` uygulama sürümünden bağımsızdır.** `MIGRATIONS[n]`, n → n+1 geçişidir;
   daha yeni bir formatla kaydedilmiş dosya anlaşılır bir hatayla reddedilir.
5. **Dosya açmak geri alınamaz;** `DocumentStore.reset` geçmişi temizler.
6. **Video dışa aktarma WebCodecs ile kare kare yapılır**, zaman damgası kare numarasından
   hesaplanır (`kare × 1 000 000 / FPS` µs). Gerçek zamanlı kayıt (MediaRecorder) yerine bu
   seçildi: kare atlanmaz ve videodaki kare sayısı editördekiyle birebir aynıdır. Kapsayıcı
   için `mp4-muxer` / `webm-muxer` kullanılır.
7. **Renderer'ın `output` modu** dışa aktarmada ve oynatıcıda aynı çizimi üretir; editörden
   farkı yalnızca çalışma alanı, kağıt gölgesi ve editör katmanının olmamasıdır.
8. **PNG kodlama kendi kodumuzla** (`fflate` ile zlib) yapılır; tarayıcının `convertToBlob`
   işlevi bazı ortamlarda kare başına yüzlerce milisaniye sürdü.

## Sonuçlar

- Format değişiklikleri artık bir geçiş fonksiyonu ve testi gerektirir (CLAUDE.md kuralı).
- WebCodecs olmayan tarayıcılarda video seçenekleri pasif görünür; GIF ve PNG her yerde çalışır.
- Oynatıcı ayrı bir sayfadır (`player.html`) ve editör kodunu içermez; gömmek için yalnızca
  core + render + io gerekir.
