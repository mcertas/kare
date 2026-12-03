# Kemikler

Kemikler, her noktayı tek tek taşımak yerine bir iskeleti döndürerek bir çizime poz vermenizi
ve onu canlandırmanızı sağlar. İskelet bir **kemik katmanında** durur; içine koyduğunuz
katmanlar kemiklerini izleyebilir.

Bitmiş bir iskelet görmek için **Help → Open Example: Waving Arm**'ı açın: üç kemikten (Upper
Arm, Forearm, Hand) oluşan, el sallayan bir kol; çizim esnek bağlı olduğu için dirsekte
bükülür.

## 0. kare kurulum pozudur

Moho'daki gibi **0. kare kurulum pozudur** (dinlenme pozu da denir). Kemikleri 0. karede
oynatmak çizimlerin nereye bağlı olduğunu değiştirir; bu yüzden bağlı şekiller oldukları yerde
kalır. Canlandırmak için 1. kareye ya da daha sonrasına gidin ve kemikleri orada oynatın;
şekiller o zaman izler.

Bir iskeletin 0. karesindeyken kare bunu tuvalin üstünde ve **Bones** bölümünde size
hatırlatır.

## İskelet kurma

1. Katman listesinin altında **More layer types (+ ▾) → Bone layer** ile bir kemik katmanı
   ekleyin.
2. **Add Bone** (N) aracını seçin ve bir kemik çizmek için tuvalde sürükleyin.
3. Daha çok kemik çizmek için sürüklemeyi sürdürün: her yeni kemik seçili kemiğin çocuğu olur;
   böylece art arda çizilen kemikler bir zincir oluşturur (omuz → dirsek → bilek).
4. Yeni bir zincire (örneğin öteki kola) başlamak için önce Esc'ye basın, sonra sürükleyin.
5. Katman listesinde çizim katmanlarınızı kemik katmanının içine sürükleyin.

Bir kemik katmanının **Bones** bölümü kemiklerini bir ağaç olarak listeler:

- Yeniden adlandırmak için bir kemiğe çift tıklayın. ● düğmesi (**Hide bone** / **Show bone**)
  düzenlerken kemiği tuvalde gizler ya da gösterir; taşıdıkları görünür kalır.
- Göz düğmesi (**Hide bone's drawing** / **Show bone's drawing**) kemiğin taşıdıklarını o anki
  kareden itibaren gizler ve bir anahtar ekler (Moho'daki gibi): kemiğe bağlı katmanlar ve bütün
  noktaları ona bağlı şekiller (bağlı noktalar ya da boyanmış ağırlığı en çok bu kemikte olanlar).
  Bazı noktaları başka bir kemikte olan şekil görünür kalır. Bir eli bazı karelerde başka bir
  çizimle değiştirmek için kullanın. Anahtarlar zaman çizelgesinde kemiğin satırındadır.
- Bir kemiği çocuğu yapmak için başka bir kemiğin ortasına, sıralamak için üstüne ya da
  altına sürükleyin. Bunu yaptığınızda kemikler kurulum pozunda yerlerinde kalır.
- Seçili kemik için: **Parent** (ebeveyn; ya da **None (root)**), **Color**, **Move** (X, Y),
  **Angle**, **Length**, **Scale** ve **Strength**.
- **Delete bone** seçili kemiği siler; çocukları oldukları yerde kalır.

Bir iskeletin içindeki bir katmanda çalışırken kemikler referans için soluk gösterilir.

## Kemiklere poz verme ve canlandırma

<img src="../images/bones.png" alt="Manipulate Bones ile kola poz verme" width="1012">

Kemik katmanı etkinken **Manipulate Bones** (M) aracını seçin:

- Seçmek için bir kemiğe tıklayın.
- Bir kemiği başlangıç noktası çevresinde döndürmek için sürükleyin. 15°'lik adımlar için
  Shift'e basılı tutun. Çocuk kemikler izler.
- **Ctrl+sürükleme** kemiğin ucunu imlece doğru çeker, ebeveyn kemik de döner (basit IK).
- Seçili kemikte **Squash & stretch** açıksa (aşağıya bakın) kemiğin **ucunda yuvarlak bir
  tutamak** vardır. Sürükleyince uç fareyi izler: kemik hem döner hem uzar ya da kısalır, çizim de
  onunla birlikte uzar (Shift: 15°'lik adımlar).
- **Alt+sürükleme** kemiğin yalnızca uzunluğunu değiştirir.
- Taşımak için kemiğin yuvarlak ucunu sürükleyin.

0'dan sonraki karelerde her değişiklik, katmanlardaki gibi kendiliğinden bir anahtar
oluşturur. Canlandırılan her kemik zaman çizelgesinde kendi satırını alır. **◆ Add key** seçili
kemiği (hiçbiri seçili değilse bütün kemikleri) anahtarlar.

## Raptiye kemikler (Pin bones)

**Raptiye kemiğin** uzunluğu yoktur: raptiye başı olarak çizilir ve çevresindeki noktaları
tutar; böylece o noktalar kendi başlarına oynatılabilir — kaşlar, yanaklar, ağız köşeleri.

- **Add Bone** (N) ile **Alt+tıklama** bir raptiye ekler (yeni bir kemik gibi seçili kemiğe
  bağlanır).
- Bir kemiğin ayarlarında **Pin bone** herhangi bir kemiği raptiyeye ve geri çevirir.
- Noktaları bir raptiyeye herhangi bir kemik gibi bağlayın; **Strength** esnek bağlı
  şekillerde ne kadar uzağa eriştiğini belirler. Bir raptiyeyi **Manipulate Bones** ile
  sürükleyerek taşıyın.

## Ezilme ve uzama (Squash and stretch)

Bir kemiğin ayarlarında **Squash & stretch**'i açın, 0'dan sonraki bir kareye gidin ve
**Manipulate Bones** (M) ile kemiğin ucundaki tutamağı kemikten uzağa ya da geri sürükleyin (ya
da kemiği Alt+sürükleyin veya **Length**'ini yazın): ona bağlı çizim kemik boyunca aynı oranda
uzar.
**Volume**, uzarken ne kadar inceleceğine ve ezilirken ne kadar kalınlaşacağına karar verir:
%100 alanını korur (zıplayan bir top, lastik bir kol), %0 yalnızca uzatır. Kurulum pozu (0.
kare) normal boyuttur. Bu seçenek olmadan bir kemiğin uzunluğu, eskisi gibi, yalnızca çocuk
kemiklerini taşır.

## Bir kemiğin ebeveynini zamanla değiştirme

Bir kemik animasyon sırasında ebeveynini değiştirebilir: bir el bir topu alır, taşır ve yere
bırakır. Topun kemiğini seçin, elin onu tuttuğu kareye gidin ve **Parent** içinde elin
kemiğini seçin. Bu kareden itibaren top eli izler; sıçramaz, çünkü konumu, açısı ve ölçeği yeni
ebeveyne göre anahtarlanır (ve önceki karede tutulur). Bırakmak için daha sonraki bir karede
**None (root)**'u seçin. 0. karede **Parent** eskisi gibi kurulumdaki ebeveyni belirler.
Değişiklikler kemiğin zaman çizelgesi satırında anahtarlardır (**Parent**'ın yanında ◆).

## Kemik takımları (Vitruvian kemikler)

Bir kemik katmanı birkaç iskelet tutabilir; örneğin bir karakterin önden ve yandan görünüşü.
Her görünüşün kemiklerine **Set** içinde aynı adı verin (Front, Side); Set'i boş olan kemikler
her zaman çalışır. Kemik katmanı bu durumda **Active set**'i gösterir: yalnızca o takımın
kemikleri gösterilir ve çizimi oynatır; ötekiler kurulum pozlarında kalır. Anahtarlamak için 0'dan
sonraki bir karede değiştirin (zaman çizelgesinde **Bone set** satırı).

Her görünüşün çizimlerini kemik katmanının içindeki bir switch katmanına koyun ve katmanlarını
takımlar gibi adlandırın: switch etkin takımı kendiliğinden izler.

## Gecikmeli takip (Delay)

Bir kemiğin ayarlarındaki **Delay**, onun ebeveynlerinin hareketini birkaç kare geriden
izlemesini sağlar; saç, kuyruk, kulaklar ya da atkı gibi: ebeveyn dönünce ya da hareket edince
kemik arkada kalır, sonra yetişir. **fr** kaç kare geriden izlediği, **%** gecikmenin ne kadar
güçlü olduğudur. Gecikmeler zincir boyunca toplanır (bir kuyruğun her kemiğine gecikme verin).
Önceki karelerden hesaplanır; böylece her oynatışta aynı görünür.

## Fizik

Görmek için **Help → Open Example: Cat Tail**'i açın: yalnızca iskelet katmanının anahtarları var,
kuyruk kendiliğinden sallanır.

Kemiğin ayarlarındaki **Physics**, ucunu bir yaya bağlı ağırlık gibi hareketin arkasından
sallar: saç, kuyruk, kulaklar ya da at kuyruğu, karakter hareket ettiğinde, döndüğünde ya da
durduğunda kendiliğinden hareket eder. Siz gövdeyi canlandırırsınız; sallanmayı kare hesaplar.

**Physics** altında üç tür hareket ayrı ayrı açılabilir (Moho'nun kemik dinamikleri gibi):

- **Swing** (Sallanma, varsayılan olarak açık): uç sallanır ve kemik döner.
  - **Stiffness** (sertlik): yayın ucu animasyonun koyduğu yere ne kadar güçlü çektiği.
    Düşük değerler gevşek sallanır ve daha çok geride kalır.
  - **Damping** (sönüm): sallanmanın ne kadar çabuk durduğu. 0'da uzun süre sallanır.
  - **Gravity** (yerçekimi): ucu aşağı çeker (negatif değer yukarı), ağır bir at kuyruğu gibi.
- **Position** (Konum): kemiğin başlangıcı hareketin gerisinde kalır ve yaylanarak döner: yanak,
  karın, burun. Pin kemiklerde de çalışır (pin kemikte tek seçenek budur).
- **Scale** (Ölçek): kemik ucu çekilince uzar, itilince kısalır, sonra jöle gibi yaylanarak
  döner. Kemiğin taşıdığı her şey onunla büyüyüp küçülür.

**Position** ve **Scale**'in kendi **Stiffness** ve **Damping** ayarları vardır.

Benzetim 0. karede (kurulum pozu) durgun başlar ve ileri doğru ilerler; bu yüzden bir kare, ona
nasıl gelirseniz gelin hep aynı görünür. Kemik katmanının kendisini taşımak (**Move**
anahtarları) da kemikleri sallar. Sallanan bir zincir için bir kuyruğun her kemiğine fizik
verin. Kendi doğrultusunda giden bir kemik sallanmaz; yana ya da dönerek giden hareket sallar.

**Bake physics to keys** hareketi o kemiğin her karesine anahtar olarak yazar (açı; açıksa konum
ve ölçek de) ve fiziğini kapatır; böylece elle ince ayar yapabilir ya da fiziği olmayan bir programa
gönderebilirsiniz.

## Poz kütüphanesi

Bir kemik katmanı seçiliyken **Animation → Poses…** tekrar tekrar kullandığınız pozları
saklar: oturma pozu, kalkık bir el, bir yumruk.

1. Herhangi bir karede kemiklere poz verin ve **Save pose**'a tıklayın. Bir ad yazın (sonradan
   yeniden adlandırmak için poza çift tıklayın).
2. Kullanmak için bir kareye gidin ve listede poza tıklayın. Kemikler o pozu alır; değişen her
   kemik değeri için bu karede bir anahtar oluşur (0. karede, her düzenlemede olduğu gibi,
   kurulum pozu değişir).

Pozlar projeye kemik katmanıyla birlikte kaydedilir (kopyalanan ya da kütüphaneden gelen bir
katman pozlarını korur). × bir pozu siler.

## Çizimleri kemiklere bağlama

Kemik katmanının içindeki bir katmanı seçin. **Bones · _iskelet adı_** bölümü nasıl bağlı
olduğunu gösterir.

Hiç bağlanmamış bir çizim ya da resim kemikler oynayınca yerinde kalır. kare bunu belirtir:
böyle bir katmanın **Bones** bölümü **Bend with bones** (esnek bağ) ve **Points to nearest
bones** düğmelerini önerir; **Manipulate Bones** ile seçenek çubuğu iskeletteki kemikle
gitmeyen çizimleri listeler, birine tıklamak onu seçer.

Bağlamanın üç yolu vardır:

### Katmanın tamamı tek bir kemiği izler (katı)

**Layer** listesinde bir kemik seçin. Katmanın tamamı, kendi katmanına çizilmiş bir el gibi o
kemikle birlikte hareket eder. Bu, görüntüler ve başka kemik katmanları dahil her katman
türünde çalışır.

### Noktalar kemikleri izler (katı)

<img src="../images/bind-bar.png" alt="Lasso ile seçilmiş, Hand kemiğine bağlanmaya hazır noktalar" width="1400">

Moho'daki gibi önce noktaları, sonra bir kemiği seçersiniz:

1. Çizim katmanı (kemik katmanının içindeki) etkinken **Lasso** (3) aracını seçin ve noktaların
   çevresinde sürükleyin. Shift seçime ekler, Alt seçimden çıkarır. **Select** (V) de çalışır.
2. Kemiği seçin: tuvalde Ctrl+tıklayın ya da tuvalin üstündeki seçenek çubuğunda listeden
   seçin.
3. Seçenek çubuğunda **Bind**'a tıklayın. Bu noktalar artık o kemikle birlikte hareket eder.
   **Unbind** seçili noktaların bağını kaldırır.
4. Ya da her noktayı en yakın kemiğine (kurulum pozunda) bağlamak için **Bones** bölümünde
   **Bind all points to nearest bones**'a tıklayın.

Seçenek çubuğu seçili noktalardan kaçının zaten bağlı olduğunu gösterir. Bağlama, hangi
karede olursanız olun, noktaları kurulum pozunda (0. kare) oldukları yerde tutar.

**Bones** bölümü kaç noktanın bağlı olduğunu gösterir. Hem katmanı hem noktalarını bağlamayın:
iki kez hareket ederler; böyle olursa kare sizi uyarır.

### Şekil kemiklerle bükülür (esnek)

Bir vektör, görüntü ya da raster katmanında **Layer** listesinden **Flexible (bends)**'i
seçin. Her nokta artık yakındaki kemikleri uzaklığa göre ağırlıklı olarak izler; böylece şekil
dirsek gibi bir eklemde kırılmak yerine yumuşakça bükülür. **Bones that bend this layer**
altında onu etkilememesi gereken kemiklerin işaretini kaldırın.

Bir resim de (örneğin bir PSD dosyasından gelen boyanmış bir kol) aynı biçimde bükülür: kare
resmin üstüne ince bir ızgara koyar ve her ızgara noktası kemikleri izler. **Bone Strength** (S)
her kemiğin ne kadar uzağa eriştiğini değiştirir; **Paint Weights** resimlerde henüz çalışmaz.
En yumuşak bükülme için her uzvu kendi görüntü katmanına koyun.

Bir katmanı katı bağlamak esnek bağını kaldırır; tersi de geçerlidir.

## Esnek bağı ince ayarlama

### Kemik gücü — Bone Strength (S)

Her kemiğin gölgeli bir kapsül olarak gösterilen bir etki alanı vardır.

1. Kemik katmanını etkin yapın ve **Bone Strength** (S) aracını seçin.
2. Seçmek için bir kemiğe tıklayın.
3. Alanını büyütmek için kemikten uzağa, küçültmek için ona doğru sürükleyin.

Esnek bağlı şekiller, alanlarının içinde bulundukları kemikleri izler. Değeri Bones
bölümündeki **Strength** alanına da yazabilirsiniz. Güç canlandırılmaz.

### Ağırlık boyama — Paint Weights (W)

Kendiliğinden çıkan sonuç tam doğru değilse bir kemiğin her noktayı ne kadar güçlü
oynattığını boyayın.

1. Çizim katmanını (iskeletin içindeki) etkin yapın ve **Paint Weights** (W) aracını seçin.
2. Hangi kemiğin ağırlıklarını boyayacağınızı seçmek için bir kemiğe Ctrl+tıklayın ya da onu
   **Weights** listesinden seçin.
3. Noktaların o kemiği daha çok izlemesi için üzerlerini boyayın. Daha az için Alt'a basılı
   tutun.
4. `[` ve `]` fırçayı küçültür ve büyütür.

Noktalar ağırlığa göre renklenir: kırmızı kemiği tamamen izler, mavi hiç izlemez. **Reset
painted weights** boyanmış ağırlıkları kaldırır (seçili nokta varsa yalnızca onlarınkini).
Noktaları katı bağlamak boyanmış ağırlıklarını kaldırır; boyamak da katı bağlarını kaldırır.

**Flexible (bends)** olarak bağlanan **resimler** de boyanabilir: resim (ya da raster) katmanını
etkin yapın ve yukarıdaki gibi **Paint Weights** ile boyayın. Noktalar resmi büken ızgaranın
noktalarıdır; onları gördüğünüz yerde, bükülmüş bir pozda da boyayabilirsiniz. Resmin **Bones**
bölümündeki **Reset painted weights** onu kendiliğinden ağırlıklara döndürür. Izgara resmin
boyutundan çıkar; resmi başka boyutta bir resimle değiştirmek (örneğin PSD'yi yeniden içe
aktararak) boyanmış ağırlıkları kendiliğinden olanlara döndürür.

## Kısıtlar ve IK

Kemik katmanında bir kemik seçin; Bones bölümünün **Constraints** kısmı şunları sunar:

- **Limit angle:** kemiğin ebeveynine göre açısını **Min°** ile **Max°** arasında tutar. Geriye
  bükülmemesi gereken dizler ve dirsekler için iyidir.
- **Follow:** seçilen kemik döndüğünde bu kemik de onunla döner. **Ratio** 1 aynı miktarda,
  −1 ters yönde, 0.5 yarısı kadar döndürür.
- **IK target:** her karede kemik ve ebeveynleri, kemiğin ucu hedef kemiğe ulaşacak biçimde
  döner. **Bones** bu kemik dahil kaç kemiğin döneceğini belirler (varsayılan 2). Kesik bir
  çizgi uçla hedefi birleştirir.
- **Soften full stretch** (IK hedefiyle): tam gerilmeye yakın uç, aniden düzleşmek yerine
  hedefe yumuşakça yaklaşır; böylece diz fırlamaz. Uzuv bu durumda hiçbir zaman tamamen
  düzleşmez.
- **Bend** (2 kemikli IK hedefiyle): dizin ya da dirseğin hangi yana büküleceği. **Auto**
  şimdiki bükülme yönünü korur; **Clockwise ↻** (saat yönü) ve **Counterclockwise ↺** (saat
  yönünün tersi) hedef öbür yana geçse de hiç ters dönmez.
- **Stretch to reach** (IK hedefiyle): hedef zincirin uzanabileceğinden uzaktaysa zincirin her
  kemiği aynı oranda uzar ve uç yine hedefe değer. **Squash & stretch** açıksa çizimler de
  uzar.
- **Copy from:** kemik, seçilen kemiğin açısını, yerini ve boyutunu alır; eldeki bir kılıç ya da
  el ele tutuşan iki karakter gibi. Kemik seçilince ikisinin kurulum duruşundaki uzaklığı
  korunur, hiçbir şey sıçramaz. **Rotate**, **Move** ve **Scale** her birinden ne kadar
  alınacağını belirler (%100: tamamı, %0: hiç). **Offset** seçilen kemiğe uzaklıktır (o kemiğin
  yönünde), ek açı (°) ve boyut (×) ile. **Snap to target** kemiği tam üstüne koyar; **Keep
  setup offset** kurulum uzaklığına döner. Kesik bir çizgi iki kemiği birleştirir. IK'dan sonra
  çalışır; böylece IK'nın taşıdığı bir eli izleyebilir.
- **Path:** kemik ve ebeveynleri bir şeklin çizgisi boyunca, en üstteki başta olmak üzere ve her
  biri kendi boyu kadar yer kaplayarak dizilir (yılan, ip, kuyruk). Önce yolu herhangi bir
  vektör katmanına çizin; görünmemesi gerekiyorsa o katmanı gizleyin. **Bones** bu kemik dahil
  kaç kemiğin dizileceğini belirler. **Position** zincirin yolda nereden başladığıdır (yol
  boyunun yüzdesi); diğer değerler gibi canlandırılır (0'dan sonraki karelerde anahtar), yani
  %0'dan %100'e anahtarlanınca zincir yol boyunca kayar. Kapalı yolda tur atar. **Rotate**
  kemiklerin yolla ne kadar döneceğini belirler (%0: yalnızca yer değiştirirler). Yol şekli
  taşınır ya da canlandırılırsa zincir onu izler.

Bir kısıt bir kemiği kendi değerinden uzağa döndürdüğünde panel o karede aldığı açıyı
gösterir. Kısıtlar anahtarlara yazılmaz; **Bake constraints to keys** bunu bütün kemik katmanı
için yapar: kısıtların her karede yaptığını anahtar olarak yazar ve kısıtları kaldırır (oyun
çıktısı ve kısıtları tanımayan programlar için).

### Bir ayağı yere sabitleme

1. Kemik katmanında Esc'ye basın ve ayağın ucunda kısa bir kök kemik çizin. Bu hedeftir;
   ayağın kalması gereken yerde bırakın.
2. Baldır kemiğini seçin ve hedef kemiği onun **IK target**'ı olarak seçin.
3. 0'dan sonraki bir karede kalçayı oynatın. Bacak bükülür, ayak yerinde kalır.

## İskeletlerin içinde iskeletler

Bir iskeleti başka birinin kemiğine takmak için (örneğin bir kafa kemiğine şapka iskeleti),
içteki kemik katmanını dıştaki kemik katmanının içine sürükleyin ve kemiği onun **Layer**
listesinden seçin. İçteki iskeletin içindeki esnek çizimler ikisini de izler.
