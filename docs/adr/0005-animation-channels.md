# ADR 0005 — Animasyon kanalları ve otomatik anahtar

- Durum: Kabul edildi
- Tarih: 2026-10-30

## Bağlam

v0.5 animasyonu getiriyor: katman dönüşümleri, saydamlık ve şekil noktaları zamanla değişmeli.
Araçların (v0.2–v0.4) ve panelin animasyon olmadan da aynı şekilde çalışmaya devam etmesi
gerekiyor.

## Karar

1. **Kanallar dokümanda ayrı bir bölümde** (`doc.animation`) tutulur: katman özellikleri için
   `layers[layerId][property]`, nokta konumları için `points[pointId]`. Katmanlardaki ve
   noktalardaki değerler "kayıtlı (taban) değer" olarak kalır; kanalı olan özellik değerini
   kanaldan alır. Böylece animasyonsuz doküman eskisiyle aynıdır.
2. **Kanal = kare numarasına göre sıralı, tekil anahtarlar.** Her anahtar, bir sonrakine
   geçişin türünü taşır. İlk anahtardan önce ilk, sondan sonra son değer geçerlidir.
3. **Geçiş türleri bir kayıt listesindedir** (`registerInterpolation`). Bilinmeyen tür doğrusal
   sayılır; böylece yeni türlerle kaydedilmiş dosyalar eski sürümde açılabilir.
4. **Otomatik anahtar:** düzenleme komutları kare alır. Kanalı olmayan özellik 0. karede
   kayıtlı değerini değiştirir; başka karede kanal açılır (0. kareye eski değer, bu kareye yeni
   değer). Kanalı olan özellik bu karedeki anahtarına yazılır. Kural tek bir yerde (`autoKey`).
5. **`evaluate(doc, frame)` her şeyi bu kareye çözer.** Editör sahneyi doküman ve kareye göre
   önbelleğe alır; araçlar konumları ve dönüşümleri çözülmüş sahneden okur. Kol düzenleme gibi
   canlandırılmayan alanlar yalnızca o alanları yazar, çözülmüş konumu tabana yazmaz.
6. **Oynatma zamana dayalıdır:** kare = başlangıç + geçen süre × FPS. Tarayıcı yavaşlarsa kare
   atlanır ama süre doğru kalır (ileride ses senkronu için gerekli).
7. **Geçici otomatik kayıt** tarayıcıda IndexedDB'ye yapılır; anahtar sürümlüdür, dosya
   formatı v0.6'da kesinleşene kadar eski kayıtlar yok sayılabilir.

## Sonuçlar

- Animasyon eklemek araçların veri modelini değiştirmedi; yalnızca okuma kaynağı (çözülmüş
  sahne) ve yazma komutları (kare parametresi) değişti.
- Kanalların tabandan ayrı tutulması, "animasyonu sil" işleminin tabana dönmek olmasını sağlar.
- Pivot canlandırılmaz; canlandırılmış katmanda pivot taşımak her anahtarda farklı düzeltme
  gerektirdiği için şimdilik engellenir.
