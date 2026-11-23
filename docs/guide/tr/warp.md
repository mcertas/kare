# Smart Warp

**Warp katmanı** başka katmanların çevresine bükülebilir bir ızgara koyar. Izgara noktalarını
oynatmak içindeki her şeyi yumuşakça büker: şekilleri, iç içe grupları, kemik katmanlarını ve
görüntüleri. Bir aksiyonla birleşince tek bir kadran bir çizimi bükebilir; örneğin bir kafayı
çevirebilir. Bu, Moho'nun Smart Warp'ının kare'deki karşılığıdır.

Bir warp ızgarası ve tek bir kadranla sağa sola dönen bir yüz görmek için **Help → Open
Example: Head Turn**'ü açın.

## Bir katmanı warp ile sarma

1. Bükmek istediğiniz katmanı (ya da grubu) etkin katman yapın.
2. Katman listesinin altında **More layer types (+ ▾) → Warp**'ı seçin.
3. kare katmanı, çizimin biraz ötesine uzanan 4 × 4'lük ızgaralı yeni bir warp katmanına sarar,
   onu seçer ve **Warp Mesh** aracına (G) geçer.

## Warp Mesh aracıyla (G) bükme

1. Warp katmanını etkin yapın ve **Warp Mesh** (G) aracını seçin.
2. Seçmek için bir ızgara noktasına tıklayın. Shift+tıklama seçime ekler; kutuyla seçmek için
   boş alanda sürükleyin; Ctrl+A bütün noktaları seçer.
3. Seçili noktaları sürükleyin. Ok tuşları onları 1 birim (Shift ile 10) kaydırır.

<img src="../images/warp.png" alt="Bir yüzün çevresindeki warp ızgarası" width="1012">

Bükülme bütün ızgara boyunca yumuşaktır; hücre sınırlarında kırılmaz ve ızgaranın dışında
çizim yırtılmadan en yakın kenarı izler.

Izgara noktaları şekil noktaları gibi davranır: 0'dan sonraki karelerde kendiliğinden anahtar
alırlar ve zaman çizelgesinde ve eğri düzenleyicide görünürler. 0. karede onları oynatmak
(anahtarları olmadan önce) dinlenme halindeki bükülmeyi değiştirir.

## Yumuşak seçim

Yumuşak seçimde seçiminizin çevresindeki noktalar, uzaklaştıkça giderek daha az olmak üzere,
onu izler. Geniş ve hafif bükülmeleri kolaylaştırır.

- Yumuşak seçimi açmak için `]`'ye, alanını büyütmek için yeniden basın.
- Küçültmek ve sonunda kapatmak için `[`'ye basın.

Açıkken etki alanı tuvalde bir daire olarak gösterilir.

## Izgara ayarları

Bir warp katmanı etkinken **Warp · _ad_** bölümü şunları sunar:

- **Mesh** **Columns** ve **Rows**: hücre sayısı (her biri 1–32). Daha çok hücre daha ince
  denetim verir.
- **Fit to content**: ızgarayı içindeki çizimlerin çevresine oturtur.
- **Reset mesh**: bu karede bütün ızgara noktalarını dinlenme yerlerine geri taşır. Noktalar
  seçiliyken düğme **Reset selected** olur.

Hücre sayısını değiştirmek ya da **Fit to content**'i kullanmak ızgarayı yeniden kurar. Geçerli
bükülme korunur ama ızgaranın anahtarları (aksiyonlardakiler de) silinir; bu yüzden kare önce
sorar.

## Kafa çevirme yapma

1. Yüzü (gözler, burun, ağız, dış çizgi) tek bir katmana ya da bir gruba çizin.
2. **More layer types (+ ▾) → Warp** ile sarın.
3. Bir kemik katmanında kadran olarak kullanılacak bir kemik çizin, **Manipulate Bones** (M)
   ile seçin ve **Animation → Actions…** içinde **New action**'a tıklayın. Aksiyona "Turn Right"
   adını vermek için çift tıklayın ve **From°** / **To°** değerlerini 0 ve 45 yapın.
4. Warp katmanını etkin yapın. Aksiyonun son karesinde, isterseniz yumuşak seçimle, yüz
   hatlarını sağa itmek ve yüzün o yanını sıkıştırmak için **Warp Mesh**'i (G) kullanın.
5. **Done**'a tıklayın. Kadran kemiğini yeniden seçin ve **From°** / **To°** değerleri 0 ve −45
   olan ikinci bir aksiyon, "Turn Left", yapın. Son karesinde ızgarayı sola bükün.
6. **Done**'a tıklayın, sonra ana animasyonun farklı karelerinde **Dials** bölümündeki kadranı
   çevirin. Daha fazlası için bkz. [Aksiyonlar ve kadranlar](actions.md).

## Bilinen sınırlar

- Warp, Moho'daki gibi şekillerin noktalarını taşır. Yalnızca birkaç noktası olan bir şekil
  (örneğin basit bir dikdörtgen) ızgaranın ortasındaki noktalarla daha az bükülür. Ayrıntılı
  çizimler ve görüntüler yumuşakça bükülür.
