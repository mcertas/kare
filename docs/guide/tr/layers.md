# Katmanlar

Bir kare projesindeki her şey bir katmanın üstünde durur. Katmanlar yan paneldeki **Layers**
bölümünde listelenir; listenin en üstündeki katman en önde çizilir.

## Katman türleri

| Tür           | Ne yapar                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| **Vector**    | Şekilleri tutar. Bütün çizim araçları burada çalışır.                                                         |
| **Group**     | Başka katmanları birlikte taşımak ve düzenlemek için tutar. Gruplar iç içe olabilir.                          |
| **Image**     | Arka plan ya da referans için bir PNG ya da JPG resim.                                                        |
| **Raster**    | Boyadığınız pikseller, kare aralığı başına bir çizim. Bkz. [Raster katmanlar](drawing.md#raster-katmanlar).   |
| **Symbol**    | Bağlı bir sembolün örneği: sembolü bir kez düzenleyin, bütün örnekleri değişir. Bkz. [Semboller](#semboller). |
| **Bone**      | Bir iskelet. İçindeki katmanlar kemiklerini izleyebilir. Bkz. [Kemikler](bones.md).                           |
| **Switch**    | Katmanlarından birini gösterir. Bkz. [Switch katmanları](switch-and-audio.md).                                |
| **Warp**      | Başka katmanların çevresinde bükülebilir bir ızgara. Bkz. [Smart Warp](warp.md).                              |
| **Particles** | Yağmur, kar, toz, kıvılcım, ateş ya da duman. Bkz. [Parçacıklar](#parçacıklar).                               |

## Katman ekleme ve silme

<img src="../images/layers-add.png" alt="Öteki katman türlerinin menüsü" width="299">

Katman listesinin altındaki düğmeler çoğu çizim ve animasyon programındaki gibi çalışır; adını
görmek için fareyle bir düğmenin üzerinde durun:

| Düğme                          | Ne yapar                                                                                                                                                                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **New vector layer** (sayfa +) | Boş bir vektör katmanı ekler.                                                                                                                                                                                                |
| **New group** (klasör +)       | Boş bir grup ekler; katmanları içine sürükleyin.                                                                                                                                                                             |
| **More layer types** (+ ▾)     | **Bone layer**, **Switch layer**, **Warp**, [**Raster layer**](drawing.md#raster-katmanlar), [**Guide layer**](#kılavuz-katmanlar), [**Note**](#notlar) ve **Image…** (sayfaya sığacak biçimde ortalanan bir PNG ya da JPG). |
| **Duplicate layer**            | Etkin katmanı (alt katmanları, anahtarları ve kemik bağıyla) üstüne kopyalar.                                                                                                                                                |
| **Delete layer** (çöp kutusu)  | Etkin katmanı siler (geri alma onu geri getirir).                                                                                                                                                                            |

Yeni katman etkin katmanın üstüne eklenir. **Warp** farklı çalışır: etkin katmanı bir warp
katmanının içine sarar; bu yüzden önce bükmek istediğiniz katmanı seçin.

**Layer** menüsünde aynı komutlar (**New Layer**, **New Group**, **Duplicate Layer**,
**Delete Layer**) ve etkin katmanla çalışan iki komut daha vardır:

- **Group Layer** (Ctrl+G) etkin katmanı aynı yerde yeni bir grubun içine alır. Katman tuvalde
  yerinden oynamaz. Switch katmanının içindeki katmanlar gruplanamaz.
- [**Convert to Symbol…**](#semboller) etkin katmanı yeniden kullanılabilir bir sembole çevirir.

## Katmanları düzenleme

1. Etkin katman yapmak için bir katmana tıklayın. Araçlar ve yan panel onun üzerinde çalışır.
2. Sırasını değiştirmek için bir katmanı listede yukarı ya da aşağı sürükleyin ya da
   **Layer → Raise Layer** (Ctrl+]) ve **Lower Layer** (Ctrl+[) komutlarını kullanın.
3. Bir katmanı içine koymak için onu bir grup, kemik, switch ya da warp katmanının ortasına
   bırakın. ▸ / ▾ alt katmanları olan bir katmanı açar ve kapatır.
4. Yeniden adlandırmak için katmanın adına çift tıklayın.

Şekiller, Moho'daki gibi, her zaman kendi vektör katmanlarında düzenlenir. Bir grup (ya da
başka bir kapsayıcı) etkinken çizim ve nokta araçları bir şey yapmaz; tuvalin üstündeki
seçenek çubuğu içindeki vektör katmanlarını listeler, böylece tek tıklamayla düzenlenecek
katmanı seçersiniz. **Transform Layer** (L) grubu içindeki her şeyle birlikte taşır,
ölçeklendirir ve döndürür.

Hiç şekil seçili değilken Ctrl+C, Ctrl+X, Ctrl+V ve Ctrl+D etkin katmanı (alt katmanları ve
animasyonuyla) kopyalar, keser, yapıştırır ve çoğaltır. Yapıştırılan katman etkin katmanın
üstüne gelir.

### Sırayı zamanla değiştirme

Arkasını dönen bir karakterin kolu önce gövdenin arkasında, sonra önünde olmalıdır. Onları
taşıyan grup ya da kemik katmanını seçin ve ayarlarında **Animated layer order** seçeneğini
açın. Sonra sıranın değiştiği kareye gidin ve katmanı taşıyın (listede sürükleyin ya da Raise /
Lower Layer): kare, sırayı bütün animasyon için değiştirmek yerine o kareye bir **katman sırası
anahtarı** koyar. Sıra bir sonraki anahtara kadar geçerlidir; ara değer üretilmez.

- Katman listesi geçerli karedeki sırayı gösterir.
- Anahtarlar zaman çizelgesinde kabın **Layer order** satırında görünür; diğer anahtarlar gibi
  taşınabilir, kopyalanabilir ve silinebilir.
- 0. karede, henüz anahtar yokken katmanı taşımak her zamanki gibi bütün animasyonun sırasını
     değiştirir.
- Sonradan eklenen katmanlar yerinde kalır; bir katmanı silmek anahtarları bozmaz.
- **Animated layer order** kapatılınca anahtarlar silinmez ama uygulanmaz; yeniden açınca geri
  gelir.
- Maskeli grupta en alttaki katman maske olarak kalır. Aksiyon düzenlerken katman taşımak
  bütün animasyonun sırasını değiştirir.

## Görünürlük ve kilit

Her satır katman türünün simgesiyle başlar (kalem eğrisi: vektör, klasör: grup, resim:
görüntü, kemik: kemik katmanı, üst üste kartlar: switch, ızgara: warp, T: metin, yapışkan not:
not) ve iki düğmeyle biter:

- göz (**Hide** / **Show**) katmanın görünürlüğünü kapatıp açar; üstü çizili göz gizli
  demektir;
- asma kilit (**Lock** / **Unlock**) katmanı değişikliklere karşı korur; açık kilit soluk,
  kapalı kilit belirgin çizilir.

Gizli ya da kilitli bir grubun içindeki katmanlar da düzenlenemez.

### Bir katmanı bazı karelerde gizleme

Görünürlük de Moho'daki gibi canlandırılabilir: elde beliren bir eşya, sahneden çıkan bir
karakter, birkaç kare görünen bir efekt.

1. Katmanın kaybolacağı kareye gidin (0'dan sonraki herhangi bir kare).
2. Gözüne tıklayın. Bu bir anahtar ekler: katman bu kareden itibaren, bir sonraki anahtara kadar
   gizlidir.
3. Daha sonraki bir kareye gidip göze yeniden tıklayın; katman oradan itibaren görünür.

- 0. karede, görünürlük anahtarı olmayan katman eskisi gibi her karede gizlenir ya da görünür.
- Göze **Alt+tık** katmanı her zaman anahtarsız, her karede gizler ya da gösterir (çalışırken
  aradan çekmek için).
- Anahtarlar zaman çizelgesinde katmanın **Visibility** (Görünürlük) satırındadır. Karışmazlar:
  her biri bir sonrakine kadar geçerlidir. Öteki anahtarlar gibi taşınır, kopyalanır, silinir.
- Göz ve katman adı katmanın o karedeki durumunu gösterir.
- Bir aksiyon düzenlenirken göz katmanı her karede gizler ya da gösterir.

## Katman düzenleri (Layer Comps)

Bir katman düzeni, hangi katmanların görünür olduğunu bir adla hatırlar: örneğin
"Background" (yalnızca dekor) ve "Characters" (yalnızca karakterler); bunları ayrı ayrı dışa
aktarmak ya da bir sahnenin sürümleri arasında hızla geçmek için. **Layer → Layer Comps…** ile
açın.

1. Düzende olmasını istediğiniz katmanları gösterin, ötekileri gizleyin (göz düğmeleri).
2. **Save visible layers as comp**'a tıklayıp bir ad yazın (yeniden adlandırmak için düzene çift
   tıklayın).
3. Yeniden göstermek için listedeki bir düzene tıklayın: katmanların görünürlüğü düzendeki
   gibi olur (tek geri alma adımı). Geçerli görünürlüğe uyan düzen ◉ ile işaretlenir.

- ↻ (**Update**) şu anda görünen katmanları düzene kaydeder.
- × düzeni siler; katmanlar değişmez.
- Düzen kaydedildikten sonra eklenen bir katman, o düzeni gösterdiğinizde gizlenir. Onu da
  katmak için düzeni güncelleyin.
- **File → Export…** içinde **Layers** bir düzen seçer: yalnızca onun katmanları çizilir ve adı
  dosya adına eklenir. Katmanlarınızın görünürlüğü değişmez.

## Bir katmanı taşıma, ölçekleme ve döndürme

<img src="../images/transform-layer.png" alt="Transform Layer aracı" width="1012">

Etkin katmanın tamamını değiştirmek için **Transform Layer** (L) aracını seçin:

1. Taşımak için katmanı sürükleyin.
2. Pivotunun çevresinde ölçeklemek için bir köşeyi sürükleyin.
3. Döndürmek için üstteki tutamağı sürükleyin. 15°'lik adımlar için Shift'e basılı tutun.
4. Pivotu (katmanın çevresinde ölçeklendiği ve döndüğü nokta) taşımak için artı işaretini
   sürükleyin. Katmanın kendisi yerinden oynamaz.

Bir grupta alt katmanlar birlikte dönüşür.

Tuvalin üstündeki seçenek çubuğu aynı değerleri, kullandığınız araca göre sayı olarak gösterir:

| Araç                    | Seçenek çubuğundaki alanlar                               |
| ----------------------- | --------------------------------------------------------- |
| **Transform Layer** (L) | **Move** (X, Y), **Scale** (X, Y), **Angle** ve **Reset** |
| **Move** (T)            | **Move** (X, Y); nokta seçiliyse seçili noktaların yeri   |
| **Rotate** (2)          | **Angle**                                                 |
| **Pivot** (1)           | **Pivot** (X, Y) ve **Center pivot**                      |

**Opacity**, katman listesinin hemen altındaki **_ad_ settings** bölümündedir. Bir değeri 0'dan
sonraki bir karede değiştirmek bir anahtar oluşturur (bkz. [Animasyon](animation.md)). Bir
değerin yanındaki ◆ o karede anahtarı olduğunu; ◇ canlandırıldığını ama burada anahtarı
olmadığını gösterir. **Reset** bu karede konumu, açıyı ve ölçeği varsayılana döndürür, pivotu
korur.

**Move** ile noktalar seçiliyken çubuk kaç nokta seçili olduğunu ve seçimin ortasını (katmanın
koordinatında) gösterir. Noktaları oraya taşımak için bir değer yazıp Enter'a basın.

Pivot, sayfanın neresinde çizerseniz çizin katmanın çiziminin ortasında kalır: her çizdiğinizde,
yapıştırdığınızda, sildiğinizde ya da şekilleri düzenlediğinizde yeniden ortaya taşınır. Bu,
katman döndürülmemiş ya da ölçeklenmemişken olur (o zaman sayfada hiçbir şey kımıldamaz).
Pivotu kendiniz taşıdığınızda (Transform Layer ya da **Pivot** alanlarıyla) katman sizin
pivotunuzu korur. **Center pivot** onu yeniden çizimin ortasına taşır ve çizimi izlemeye
döner; katman olduğu yerde kalır.

İpucu: bir katmanı canlandırmadan önce pivotunu ayarlayın. Pivotun kendisi canlandırılmaz
(konumu, açısı ya da ölçeği canlandırılmış bir katmanda Center pivot kullanılamaz).

## Metin

**Text** aracını (F) seçip tuvale tıklayın: orada bir metin katmanı başlar (etkin katmanın
üstünde, katman listesinde **T** ile işaretli) ve hemen altında "Text" sözcüğü seçili bir yazma
kutusu açılır; hemen yazmaya başlayabilirsiniz. Tuvaldeki metin siz yazdıkça değişir; Enter ya
da Esc bitirir, Shift+Enter yeni satır açar, tuvalde başka bir yere tıklamak da bitirir. Bir
metni sonradan değiştirmek için ona Text aracıyla tıklayın. Metnin **Text** bölümünde:

- metnin kendisi (Enter yeni satır başlatır);
- **Font** — çoğu bilgisayarda bulunan yaygın yazı tipleri;
- **Size** ve **Lines ×** (satır aralığı);
- **Color**, **Bold**, **Italic** ve **Align** (sola, ortaya, sağa — tıkladığınız noktanın
  çevresinde);
- **Reveal** — metnin harf harf ne kadarının göründüğü. Daktilo etkisi için %0'dan %100'e
  canlandırın (zaman çizelgesinde **Reveal** satırı).

Bir metni sonradan seçmek için ona **Select** (V) ile tıklayın: katmanı etkin katman olur ve
çevresinde bir çerçeve görünür. Taşımak için Select ile sürükleyin ya da **Move** (T) ile
herhangi bir yerde sürükleyin (0'dan sonraki karelerde bu, Transform Layer gibi bir anahtar
oluşturur). Metin katmanı her katman gibi taşınır, döner, ölçeklenir ve soldurulur; bir kemiğe
bağlanabilir, maskelenebilir ve efekt alabilir; pivotu metnin ortasında kalır. Yazı tipi
yalnızca adıyla kaydedilir: o yazı tipi olmayan bir bilgisayarda tarayıcı benzer bir yazı tipi
kullanır.

## Semboller

Sembol, birden çok kez kullandığınız bir parçadır: kalabalıkta yürüyen bir karakter, dönen bir
tekerlek, yanıp sönen bir ışık. Onu bir kez yaparsınız; her kopyası (bir **örnek**, instance)
aynı çizimi ve animasyonu gösterir ve sembolü değiştirdiğinizde bütün örnekler değişir.

1. Bir katman seçin (bir çizim, bir grup ya da iskeletli bir karakterin tamamı) ve **Layer →
   Convert to Symbol…** komutunu seçin. Katman ve animasyonu sembolün içine taşınır,
   yerini tıpatıp aynı görünen bir örnek alır.
2. **Symbols** bölümü projenin sembollerini örnek sayılarıyla (×2, ×3…) listeler. **Insert**
   katman listesinin en üstüne bir örnek daha ekler.
3. **Edit** (ya da seçili bir örnekte **Edit symbol**) sembolü açar: tuval, katman listesi ve
   zaman çizelgesi artık kendi kareleriyle yalnızca sembolü gösterir. Her zamanki gibi çizin,
   iskeletlendirin ve canlandırın; değişiklik her örnekte görünür. Sembolün **Length** (süre)
   ve **Name** (ad) değerlerini **Symbol** bölümünde ayarlayın ve geri dönmek için **Done**'a
   tıklayın.

Her örnek kendi başına bir katmandır: taşıyın, döndürün, ölçekleyin ve soldurun, efekt verin
ve örnekler aynı adımla hareket etmesin diye **Layer → Layer Time…** (kaydırma ve hız)
ayarlarını kullanın. **Loop** (varsayılan olarak açık) sembol sonuna ulaşınca onu yeniden
başlatır; son karede durması için kapatın. Symbols listesindeki **Delete** sembolü ve bütün
örneklerini siler. **Library**'ye eklenen ve sembol içeren bir katman sembollerini de götürür.

**Detach from symbol** (bir örnek seçiliyken) o örneği yeniden sıradan katmanlara çevirir:
örneğin yerini, zamanını, efektlerini, bağlarını ve anahtarlarını alan bir grup; içinde sembolün
katmanlarının ve animasyonunun kendine ait bir kopyası. Sembol ve öteki örnekleri değişmez; kopya
artık sembolü izlemez. Belgeden kısa, döngülü bir sembol ayrıldıktan sonra yalnızca bir kez
oynar.

**Sembollerin içinde semboller:** bir sembol başka sembollerin örneklerini tutabilir; örneğin
içinde dört tekerlek örneği olan bir araba sembolü. Önce tekerleği sembol yapın; sonra ya içinde
zaten tekerlek örnekleri olan bir grubu sembole çevirin ya da araba sembolünü düzenleyip Symbols
listesinde tekerleğin yanındaki **Insert**'e tıklayın (bir sembolü düzenlerken **Insert** örneği
onun içine ekler). İçeriden de kurabilirsiniz: araba sembolünü düzenlerken içindeki bir katmanı
seçip **Layer → Convert to Symbol…** komutunu seçin; katman, arabanın içinde bir örneği olan yeni bir sembole
dönüşür. İç içe her sembol dıştakinin içinde kendi zaman çizelgesinde oynar. İç örneği döngüye
almak, ayırmak ya da sembolünü düzenlemek için düzenlerken onu seçin. Bir sembolü başka bir
sembolün içinden düzenlediğinizde tuvalin üstündeki yazı yolu gösterir (örneğin "Car › Wheel"),
**Done** dıştaki sembole döner, **Back to main animation** ise hepsinden birden çıkar. Bir sembol
kendisini ya da kendisini içeren bir sembolü içeremez; bu yüzden o **Insert** düğmeleri kapalıdır.

Şimdilik sınırlar: katman en üst düzeyde ya da bir grubun içinde olmalıdır ve aksiyonlar (akıllı
kemikler) bir sembolün içinde çalışmaz.

## Kılavuz katmanlar

Kılavuz katman, çalışırken gereken ama bitmiş animasyonda olmayacak çizimleri tutar: üstünden
geçeceğiniz kaba bir eskiz, bir referans poz, bir ufuk çizgisi ya da güvenli alan çerçevesi.

- Yeni bir tane için katman listesinin altında **More layer types (+ ▾) → Guide layer**'ı seçin
  ya da var olan bir katmanı (ya da bütün bir grubu) kılavuza çevirmek için herhangi bir
  katmanın ayarlarında **Guide (editor only)** kutusunu işaretleyin.
- Kılavuzlar düzenlerken soluk görünür ve katman listesinde kesik çizgili kâğıt simgesiyle
  işaretlenir.
- Dışa aktarımlarda, web sayfalarında, Lottie dosyalarında, önizleme oynatıcısında, kütüphane
  küçük resimlerinde ya da soğan kabuğunda asla çizilmezler.
- Bir kılavuzun üstünde başka her katmandaki gibi çizer, düzenler ve canlandırırsınız. Yalnızca
  üstünden geçmek istiyorsanız kilitleyin (asma kilit).

## Notlar

Not katmanı tuvaldeki yapışkan bir nottur: kendiniz için bir hatırlatma ("40. karede kolu
düzelt") ya da projeyi paylaştığınız biri için bir yorum. Notlar yalnızca düzenlerken görünür:
dışa aktarımlarda, önizleme oynatıcısında ya da kütüphane küçük resimlerinde asla çizilmezler.

1. Katman listesinin altında **More layer types (+ ▾) → Note**'u seçin. Sayfanın ortasında bir
   not açılır (katman listesinde yapışkan notla işaretli) ve **Note** bölümünde "Note"
   sözcüğü seçili gelir; hemen yazabilirsiniz.
2. Note bölümünde **Width** (metin buna göre satıra kırılır), metin **Size** ve kâğıt **Color**
   (sarı, pembe, yeşil ya da mavi) değerlerini ayarlayın.
3. Taşımak için nota **Select** (V) ile tıklayıp sürükleyin ya da not katmanında **Move** (T)
   ile herhangi bir yerde sürükleyin.

Notlar canlandırılmaz: bir notu taşımak ya da düzenlemek hiçbir karede anahtar oluşturmaz.
Aradan çekmek için not katmanını gizleyin (göz düğmesi) ya da birlikte gösterip gizlemek için
notları bir gruba koyun.

## Maskeler

Bir grup, katmanlarını yalnızca en alttaki katmanının şeklinin içinde gösterebilir: gözden hiç
çıkmayan bir göz bebeği ya da gömleğin içinde kalan bir desen gibi.

1. Maske şeklini (örneğin gözün beyazını) bir grubun en altına, kesilecek katmanları (göz
   bebeği) onun üstüne koyun.
2. Grubu seçin ve ayarlarında **Mask with bottom layer**'ı açın.
3. Maske katmanının kendisi gizlenir; onu da çizmek için **Show mask**'ı açın (burada: gözün
   beyazı).
4. Canlandırmak için grubun içindeki katmanı seçin: etrafa baksın diye göz bebeği katmanını
   **Transform Layer** (L) ile ya da noktalarını taşımak (göz kırpma) için maske katmanını
   **Select** ile. Maske her karede izler.

Yalnızca maske katmanının dolu şekilleri sayılır (maske olarak bir grup bütün dolu şekillerini
kullanır; bir görüntü dikdörtgenini kullanır). Maskeler kemikleri, warp'ları ve animasyonu
izler; gruplar maskeli grupların içinde maskelenebilir. Maske katmanını gizlemek (göz simgesi)
maskeyi kapatır. Moho katman başına daha çok maske kipi sunar; kare en yaygın olanını sunar:
"en alttaki katman maskedir".

## Yama katmanları (Patch)

Bir kolun gövdeyle birleştiği yerde iki şeklin de dış çizgisi olduğu için eklem boyunca bir
çizgi görünür. **Yama katmanı** bunu gizler:

1. Parçaların bulunduğu grubun içinde, onların üstüne bir vektör katmanı ekleyin ve eklemi
   örten bir şekil çizin (herhangi bir dolgu rengiyle).
2. Ayarlarında **Patch layer**'ı açın.

Yama şekli çizilmez. İçinde, aynı gruptaki altındaki katmanların dolguları çizgisiz olarak
yeniden çizilir; böylece dış çizgi kalırken dikiş yeri kaybolur.

## Bir yolu izleme

Bir katman, başka bir katmana çizilmiş bir çizgi boyunca ilerleyebilir: yolda bir araba, bir
arının uçuşu, kavisle atılan bir top.

1. Ayrı bir vektör katmanında yolu çizin (açık ya da kapalı herhangi bir şekil; yol
   görünmeyecekse katmanı gizleyin).
2. Hareket edecek katmanı seçin, **Layer → Follow Path…**'i açın ve **Follow** içinde şekli
   seçin.
3. **Progress**'i canlandırın: %0 yolun ilk noktası, %100 sonudur. 0. karede %0, daha sonraki
   bir karede %100 yapın (her ara değerleme çalışır; kapalı bir yol döngü yapar, %150 bir buçuk
   turdur). Anahtarlar zaman çizelgesinin **Path** satırına gider.
4. Katman gittiği yöne baksın diye **Orient along path**'i açın.

Katmanın çiziminin merkezi (kurulum pozunda üstüne çizilen her şeyin ortası) yol üzerinde
ilerler. Bir yol seçmek katmanın pivotunu da oraya taşır; böylece katman yol üzerindeki noktanın
çevresinde döner (Orient ile) ve ölçeklenir. **Move X / Y** katmanı yoldan kaydırır — örneğin
araba yolun içinden değil üstünden gitsin diye yarı yüksekliği kadar yukarı — açı ve ölçek de
bunun üstüne çalışmaya devam eder (pivotun çevresinde döndürür ve ölçekler). İzlemeyi bırakmak
için **None**'ı seçin.

## Katman zamanı

**Layer → Layer Time…**, etkin katmanın animasyonunun içindeki her şeyle birlikte ne zaman ve
ne hızda oynayacağını değiştirir:

- **Offset** — animasyonu bu kadar kare sonra başlatır (eksi: önce). Yürüyen bir karakteri
  kopyalayıp kopyaya bir kaydırma verirseniz ikisi farklı adımlarla yürür.
- **Speed** — %50 yarı hızda, %200 iki kat hızlı oynatır.

Anahtarlar katmanın kendi zamanında, oluşturuldukları yerde kalır; zaman çizelgesi onları
oynadıkları yerde gösterir. Katmanı bir karede düzenlediğinizde anahtar katmanın kendi
karesine gider (hız %100 değilse tam kareye yuvarlanır). İç içe grupların kaydırma ve hızları
toplanır. **Curves** görünümü yine katmanın kendi karelerini gösterir.

## Parçacıklar

Katman listesinin **+▾** menüsündeki **Particles** (Parçacıklar) bir parçacık katmanı ekler:
kendi kendine doğan, uçan ve sönen çok sayıda küçük nokta, çizgi ya da kare. Katman seçiliyken
ayarları yan paneldedir.

- **Preset** (Hazır ayar): sayfa boyutuna göre **Rain** (yağmur), **Snow** (kar), **Dust** (toz),
  **Sparks** (kıvılcım), **Fire** (ateş) ya da **Smoke** (duman). Birini seçmek ayarları
  değiştirir; sonra ince ayar yapın. Ateş ve duman yumuşak noktalardır: bu iki hazır ayar
  **Blend & Effects**'e **Blur** (bulanıklık; Ateş ayrıca **Glow**, ışıma) da ekler ve noktalar
  aleve, buluta dönüşür. Başka bir hazır ayar seçince bunlar, değiştirmediyseniz kalkar; kendi
  efektleriniz kalır. Kamp ateşi için ateş katmanının üstüne bir duman katmanı koyun.
- **Shape** (Biçim): **Dots** (noktalar), **Streaks** (hareket yönünde çizgiler: yağmur,
  kıvılcım), **Squares** (dönen kareler: konfeti, yaprak) ya da **Drawing** (Çizim): her
  parçacık sizin bir vektör katmanınızı (yaprak, kuş, kar tanesi) parçacığın **Size** boyutunda
  çizer. Onu kendi katmanında çizin, o katmanı gizleyin ve **Drawing** altında seçin. **Turn**
  (Dönüş), parçacıkların **yuvarlanarak** mı (yaprak, konfeti) yoksa **gittiği yöne bakarak** mı
  (kuş) gideceğini seçer. Çizim bağlı kalır: katmanı düzenleyince parçacıklar da değişir, üstündeki
  nokta anahtarları her parçacıkta oynar (kanat çırpma).
- **Emitter** (Yayıcı): parçacıkların doğduğu yer, katmanın koordinatında bir dikdörtgen.
  Genişlik ya da yükseklik 0 ise bir çizgi olur (yağmur sayfanın üstündeki bir çizgiden yağar),
  ikisi de 0 ise tek bir nokta (kıvılcım).
- **Yayıcı olarak şekil**: bir vektör katmanında şekilleri seçip **Layer → Particles from
  Selected Shapes**'i (Seçili Şekillerden Parçacıklar) seçin. Hemen üstte aynı dönüşümle yeni
  bir parçacık katmanı çıkar; parçacıklar şekillerin **Inside** (içinde) ya da **On the
  outline** (kenarında) doğar (logoda parıltı, kütük boyunca ateş). Yayıcı şekillere bağlı
  kalır: onları düzenleyince, noktalarını canlandırınca ya da katmanlarını taşıyınca parçacıklar
  da izler. Şekiller silinirse yayıcı, oluşturulduğu andaki kopyayı kullanır. Hazır ayarlar
  şekli korur; **Use a rectangle** (dikdörtgen kullan) çevresindeki dikdörtgene döner.
- **Rate** (saniyedeki parçacık) ve **Life** (ömür, saniye). **Already running on frame 0**
  (0. karede başlamış olsun) efekti bir süredir sürüyormuş gibi başlatır; yağmur sayfayı baştan
  kaplar. **Rate** canlandırılabilir: sonraki bir karede değiştirince renk efektlerindeki gibi
  anahtar (◆) yazar. Sıklık düşünce daha az yeni parçacık doğar, ama uçmakta olanlar ömürlerini
  tamamlar; böylece yağmur birden kaybolmaz, yavaşça diner. Anahtarları zaman çizelgesindeki
  **Particle rate** (parçacık sıklığı) satırında görünür.
- **Motion** (Hareket): **Speed** (hız) ve **Variation** (değişkenlik), **Direction** (yön: 0°
  sağ, 90° aşağı, −90° yukarı) ve **Spread** (yayılma), **Gravity** (uçarken aşağı çeker;
  kıvılcımlar geri düşer) ve **Sway** (kar taneleri gibi sağa sola salınım).
- **Look** (Görünüş): doğarken ve sönerken **Size** (boyut), **Variation**, başlangıç ve bitiş
  **Color** (renk), **Opacity** (opaklık), **Fade in and out** (belirip sönsün).
- **Pattern** (Desen): aynı ayarlarla başka bir rastgele desen için sayıyı değiştirin.

Parçacıklar her karede yeniden hesaplanır; bu yüzden bir kare hep aynı görünür ve oynatma her
yerden başlayabilir. Tek tek düzenlenemezler: bütün katmanı **Transform Layer** ile taşıyın,
ölçekleyin ya da döndürün, **Opacity** ile soldurun, bir görünürlük anahtarıyla durdurun,
**Blend & Effects**'te ışıma ya da bulanıklık ekleyin. Katman zamanı efekti yavaşlatır ya da
kaydırır. Parçacıklar Lottie dışa aktarımında yoktur.

## Karışım kipleri ve efektler

**Layer → Blend & Effects…** etkin katmanın karışım kipini ve efektlerini ayarlar:

- **Blend** — katmanın altındakilerle nasıl karıştığı: _Multiply_ koyulaştırır (gölgeleme),
  _Screen_ ve _Add_ açar (ışık, parlama), _Overlay_ kontrast katar, _Darken_ ve _Lighten_ koyu
  ya da açık rengi tutar.
- **Shadow** — yumuşak bir düşen gölge: **Offset** X / Y, **Softness**, opaklık (%) ve
  **Color**.
- **Blur** — katmanın tamamını yumuşatır (alan derinliği, parlama).
- **Motion blur** — katmanın arkasında çizilen önceki karelerin sayısı; her biri bir
  sonrakinden daha soluk: hızlı hareketler için bir iz. 0'dan önceki kareler kullanılmaz.

**Color** (Renk) efektleri katmanın renklerini değiştirir:

- **Hue** (Renk tonu) — bütün renkleri renk çemberinde kaydırır (−180° ile 180° arası).
- **Saturation** (Doygunluk) — %0 gri, %100 çizildiği gibi, fazlası daha canlı.
- **Brightness** (Parlaklık) — %0 siyah, %100 çizildiği gibi, fazlası daha parlak.
- **Tint** (Renklendirme) — katmanı bir **Color** (renk) ile **Amount** (miktar) oranında
  boyar (%100: düz bir siluet). Kısa bir beyaz renklendirme, vurulan karakterin klasik
  parlamasıdır.
- **Glow** (Işıma) — katmanın çevresinde bir **Color** renginde yumuşak ışık; **Amount** gücü,
  **Size** ne kadar yayıldığı.

Renk efektleri opaklık gibi canlandırılabilir: 0'dan sonraki bir karede değeri değiştirmek bir
anahtar ekler (adın yanında ◆; ◇ canlandırılmış ama bu karede anahtar yok demektir). Her birinin
zaman çizelgesinde kendi satırı (**Hue**, **Saturation**, **Brightness**, **Tint**, **Glow**) ve
Curves görünümünde eğrisi vardır. **Tint** ya da **Glow** işaretini kaldırmak efekti ve
anahtarlarını siler. Renklendirmenin ve ışımanın rengi ile ışımanın boyutu canlandırılmaz.

Boyutlar doküman birimindedir; efektler her yakınlaştırmada ve dışa aktarımlarda görünüşünü
korur. Bir grupta efektler grubun tamamına tek bir resim gibi uygulanır. Opaklığı %100'ün
altındaki bir grup da tek bir resim gibi soldurulur; içindeki üst üste binen parçalar
birbirinin içinden görünmez. Gölge, bulanıklık ve hareket bulanıklığı canlandırılmaz. Soğan
kabuğu katmanları efektsiz gösterir.

## Bilinen sınırlar

- **Blur**, tuvalin ekran kartıyla çizildiği her yerde çalışır (WebGPU, bkz.
  [Tarayıcı desteği](../../browser-support.md)). WebGPU yoksa kare tarayıcının tuvaliyle çizer;
  onda bulanıklık için tuval filtreleri gerekir ve olmadıkları yerde (eski Safari) katman keskin
  çizilir. Gölgeler ve karışım kipleri her zaman çalışır. Dışa aktarılan dosyalar da tarayıcının
  tuvaliyle çizildiği için aynısı onlar için de geçerlidir.
- Efektler görünüm boyutunda fazladan bir görüntüye çizilir; çok sayıda efektli katman çizimi
  yavaşlatır.
