# Performans bütçesi

Hedef (yol haritası v0.7): **500 şekillik bir sahne 60 FPS'te oynamalı.** 60 FPS'te bir kareye
16,7 ms düşer; tarayıcının kendi işlerine (stil, birleştirme) pay bırakmak için bütçe:

| Aşama                                    | Bütçe (kare başına) | Ölçüm                            |
| ---------------------------------------- | ------------------- | -------------------------------- |
| `evaluate(doc, frame)` — animasyon çözme | ≤ 4 ms              | Otomatik: birim testi            |
| Canvas2D çizimi (`renderer.render`)      | ≤ 8 ms              | Uygulamada performans göstergesi |
| Toplam                                   | ≤ 12 ms             |                                  |

## Otomatik ölçüm

`packages/core/test/performance.test.ts` her `pnpm test` çalışmasında 10 katmana dağılmış
500 kapalı şekil (her biri 8 nokta; noktaların yarısı ve tüm katmanların konum/açısı
canlandırılmış) üretir, 120 kareyi çözer ve medyan ile p95'i yazdırır. Test makineleri
yavaş ve değişken olduğundan test **bütçenin iki katında** (8 ms) başarısız olur.

İlk ölçüm (2026-11-03, geliştirme makinesi, Node 24): medyan 0,41 ms, p95 1,13 ms.

### Onion skin

Aynı test dokümanında ±3 kare onion skin (6 komşu kare) hazırlanır; bütçe kare başına
6 × 4 ms, test iki katında başarısız olur. İlk ölçüm: medyan 1,84 ms.

## Fırçalı çizgiler

Canlanan fırçalı şeklin damgaları her karede yeniden hesaplanır (canlanmayanlar
önbellekten gelir). Bütçe: 100 fırçalı şeklin (≈ 34 bin damga, kalem fırçası) damgaları kare
başına 4 ms (`core/test/performance.test.ts`, test iki katında başarısız olur). İlk ölçüm:
medyan 3,6 ms. Şekil başına en fazla 20 000 damga basılır; aşılırsa aralık büyütülür.

## Warp (Smart Warp)

Warp katmanının içindeki her nokta her karede ızgarayla bükülür. Bütçe: 500 şekil (4000 nokta)
8×8 hücreli, canlanan bir ızgaranın içinde `evaluate` kare başına 8 ms
(`core/test/performance.test.ts`, test iki katında başarısız olur). İlk ölçüm: medyan 3,7 ms.
Bükülen resim uzun kenarda 24 hücreye (≈ 1150 üçgen) bölünür.

## Uygulamada ölçüm

View → **Show Performance Stats** tuvalin sol altında son bir saniyedeki çizim sayısını (FPS),
ortalama ve en yavaş çizim süresini gösterir. Çizim yalnızca bir şey değişince yapılır;
oynatma sırasında FPS animasyonun kare hızını, çizim süresi tuval maliyetini gösterir.

## Bütçe aşılırsa

Bilinen iyileştirme yolları (ihtiyaç olunca, ölçümle birlikte):

- Değişmeyen katmanları ekran dışı tuvallerde önbelleğe almak.
- Canlandırılmamış şekillerin `Path2D`'lerini kareler arasında yeniden kullanmak.
- `evaluate` sonucunu değişmeyen alt ağaçlar için paylaşmak (yapısal paylaşım).
