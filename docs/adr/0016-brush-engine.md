# ADR 0016 — Fırça motoru

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.13 (ara sürüm) çizgilere el çizimi karakteri veren bir fırça motoru getiriyor: birkaç
yerleşik fırça ve (2. bölümde) kendi PNG dosyalarımızdan fırça. Moho'da fırça bir PNG'dir ve
çizgi boyunca aralıklarla basılır; ayarları aralık, yöne hizalama, açı titremesi, çizgi
rengiyle renklendirme ve "kareden kareye rastgeleliği azalt"tır. Kabul ölçütü: aynı kare
her zaman aynı çizgiyi vermeli; fırçalı çizgiler oynatma bütçesini aşmamalı.

## Karar

1. **Damga tabanlı fırça.** Fırçalı çizgi, çizgi boyunca yay uzunluğuna göre eşit aralıklı
   damgalardan oluşur. Damga yerleşimi (`brushStamps`) çekirdekte saf bir fonksiyondur: konum,
   boyut, açı ve saydamlık. Renderer yalnızca fırça görüntüsünü bu damgalara basar; çekirdek
   DOM'suz kalır ve yerleşim Node'da test edilir.
2. **Tohumlu rastgelelik.** Rastgele değerler şeklin kimliğinden ve kontur sırasından türeyen
   tohumla (mulberry32 + FNV-1a) üretilir, her damgada aynı sırayla çekilir. Böylece aynı şekil
   her açılışta, oynatıcıda ve videoda aynı görünür. `stable: false` olduğunda karenin tam
   sayı kısmı tohuma katılır: çizgi her karede değişir ("kaynayan çizgi").
3. **Fırça şeklin stilinde.** `ShapeStyle.brush = { id, settings }`: kayıttaki fırçanın
   kimliği ve ayarların tam kopyası (fırçanın varsayılanları değişse bile mevcut çizgiler
   değişmez). Fırça yalnızca çizgiyi etkiler; dolgu aynıdır. Bilinmeyen fırça ya da henüz
   yüklenmemiş görüntü düz çizgiye düşer.
4. **Fırçalar kayıtta** (`registerBrush`), geçiş türleri gibi. Yerleşik fırçalar `builtin:`
   ile başlar; görüntüleri renderer'da tohumlu olarak üretilir (her açılışta aynı). Görüntü
   saydam zeminde siyahtır (renklendirme için bkz. 8. madde).
5. **Aralık kalınlığa orantılı** (yüzde), en küçük 0,25 birim; şekil başına en fazla
   20 000 damga (aşılırsa aralık büyütülür). Damgalar konturlar aynı kaldıkça önbellekten
   gelir; canlanan şekiller her karede yeniden hesaplanır (100 şekil, 34 bin damga ≈ 3,6 ms).
6. **İncelme yalnızca açık çizgilerde**; kapalı konturda son damga ilkinin üstüne binmez.
7. **İçe aktarılan fırçalar dokümanda** (`KareDocument.brushes`), kayıtta değil: proje başka
   bilgisayarda da aynı görünsün. Görüntü en fazla 256 piksele küçültülüp PNG olarak saklanır;
   pakette resimler ve sesler gibi `assets/` altındadır. Renderer görüntüyü sahnedeki
   `brushes` haritasından (kimlik → `src`) resimlerle aynı önbellekle yükler; yüklenene kadar
   çizgi düz çizilir. Dışa aktarmada `prepare` fırça görüntülerini de bekler.
8. **Renklendirme Moho kuralıyla:** opaklık = saydamlık × (1 − parlaklık), renk = çizgi rengi.
   Yerleşik fırçalar saydam zeminde siyah olduğu için aynı kural onlara da uygulanır.
   Renklendirilmiş kopya fırça ve renk başına bir kez hesaplanır.
9. **Fırça silinince** onu kullanan şekillerin fırçası kaldırılır (düz çizgi); komut geri
   alınabilir. Başka projeden yapıştırılan şeklin fırçası projede yoksa düz çizilir.

## Sonuçlar

- Dosya formatı 7 (geçiş: `brushes: []`; `style.brush` isteğe bağlı).
- Damgalarla çizim düz çizgiden yavaştır; çok uzun ve ince çizgilerde aralık otomatik büyür.
- Damgalar ayrı ayrı basıldığından yarı saydam fırçada üst üste binen damgalar koyulaşır
  (Moho'daki gibi); çizgi bütününe tek saydamlık uygulanmaz.
- Fırça görüntüsünün parlaklığı opaklığı belirlediğinden renkli bir görüntü renklendirmede
  açık tonlarda soluk basılır (yalnızca siyah tam opaktır); kendi renkleri için renklendirme
  kapatılır.
