# ADR 0001 — Temel mimari

- Durum: Kabul edildi
- Tarih: 2026-10-30

## Bağlam

kare, tarayıcıda çalışan bir 2D vektör/kemik animasyon programı olacak. Sonradan değiştirmesi
en pahalı kararlar (dil, paket yapısı, veri modeli, değişiklik/geri alma modeli, renderer sınırı)
ilk sürümde verilmeli.

## Karar

1. **TypeScript (strict) + pnpm monorepo + Vite + Vitest.** Arayüz için React.
2. **Headless çekirdek.** `core` ve `geometry` DOM'a bağımlı değildir; tsconfig `lib`
   ayarında DOM bulunmaz, bu yüzden ihlal derleme hatası verir. Testler Node'da çalışır.
3. **Düz, değiştirilemez doküman.** Doküman JSON'a çevrilebilir düz veridir, her nesnenin
   önekli kalıcı bir ID'si vardır (`lyr_…`). Değişiklikler yeni nesne üretir.
4. **Command + geçmiş.** Her değişiklik `apply`/`revert` çifti olan bir `Command`'dır. Geçmiş
   saf fonksiyonlarla (`execute`, `undo`, `redo`) yönetilir. Aynı `transaction` kimliğine
   sahip ardışık komutlar tek undo adımında birleşir.
5. **`evaluate(doc, frame) → ResolvedScene`.** Renderer doküman modelini bilmez, yalnızca
   çözülmüş sahneyi çizer.
6. **Renderer arayüzü.** Canvas2D ile başlanır; renderer bağlamı dışarıdan alır ve global
   DOM kullanmaz (ileride OffscreenCanvas/Worker). Viewport matematiği saf fonksiyonlardır.
7. **Kaynak olarak paket paylaşımı.** İç paketler derlenmeden, `exports` ile doğrudan
   `src/index.ts` üzerinden kullanılır; ayrı derleme adımı yoktur.

## Sonuçlar

- Çekirdek mantık hızlı ve deterministik şekilde test edilebilir; oynatıcı, dışa aktarma ve
  ileride sunucu tarafı render aynı çekirdeği kullanır.
- Değiştirilemez veri, undo/redo'yu ve React ile senkronu basitleştirir; çok büyük
  dokümanlarda yapısal paylaşıma dikkat etmek gerekir.
- Performans gerektiren hesaplamalar (IK, mesh deformasyon) ileride saf fonksiyon sınırından
  Rust/WebAssembly'ye taşınabilir.
