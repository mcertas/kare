# Switch katmanları ve ses

## Switch katmanları

**Switch katmanı** alt katmanlarından yalnızca birini gösterir. Hareket etmek yerine yer
değiştiren şeyler için kullanın: ağız şekilleri, el pozları, açık ve kapalı gözler ya da elle
çizilmiş kare kare animasyon.

1. Katman listesinin altında **More layer types (+ ▾) → Switch layer**'ı seçin.
2. Katmanları switch katmanının içine sürükleyin ya da yeni çizimler ekleyin (aşağıya bakın).
3. **Switch · _ad_** bölümü alt katmanları listeler. Geçerli karede gösterilen ● ile
   işaretlidir.
4. Bir kareye gidin ve o listede bir alt katmana tıklayın: bu kareden itibaren o gösterilir.
   Kendiliğinden bir anahtar oluşur.
5. Düzenlemek için listede bir alt katmana çift tıklayın.

Switch anahtarları zaman çizelgesinde bir "Switch" satırında görünür. Her zaman bir çizimden
ötekine sıçrarlar (ara kare yoktur).

## Bir switch'i kemikle yönetme

Bir switch katmanı anahtarlar yerine bir kemiğin açısını izleyebilir: switch'in bölümünde
**Driven by** içinde kemiği seçin ve **Angle From° / To°** değerlerini ayarlayın. Kemiği ilk
açıdan ikinciye döndürmek switch'in katmanlarını listenin üstünden altına doğru geçer
(örneğin tek bir kadranda A, E, O ağız şekilleri). Kemik **Dials** bölümünde bir kaydırıcı alır.
Bir switch kemikle yönetilirken katmanlarına tıklamak anahtar oluşturmaz; anahtarlara dönmek
için **None (keys)**'i seçin.

## Kostümler (Skins)

Denemek için **Help → Open Example: Dress Up**'ı açın: Character katmanını seçip **Skins**
bölümünde Casual, Party ya da Plain'e tıklayın.

Kostüm bir karaktere bir çizim takımı giydirir: başka bir kıyafet, şapkalı ya da şapkasız,
başın arkası. Animasyon aynı kalır; yalnızca çizimler değişir. Kostümler bir kemik katmanında ya
da grupta (karakterde) durur ve her biri içerideki her switch katmanının hangi çizimi
gösterdiğini hatırlar.

1. Değişen her parçayı karakterin içinde bir switch katmanına koyun (örneğin mavi ve kırmızı
   çizimli bir **Shirt**).
2. Karakterin kemik ya da grup katmanını seçin. **Skins** bölümünde **New skin**'e tıklayın:
   switch katmanlarının şu an gösterdiği çizimleri hatırlar.
3. İkinci kostüm için yine **New skin**'e tıklayın. Sonra her switch katmanının **Switch**
   bölümünde öteki çizimleri seçin: bir kostüm giyiliyken bir çizime tıklamak switch'in
   anahtarlarını değil kostümü değiştirir.
4. Giymek için listedeki bir kostüme, çıkarmak için **None**'a tıklayın. Yeniden adlandırmak
   için kostüme çift tıklayın; × siler.

Bir kostümün yönettiği switch bunu söyler (**Controlled by the skin …**) ve kendi anahtarlarını,
kemiğini ve kemik setini yok sayar. **Remove from skins** onu yeniden anahtarlarına bırakır;
örneğin dudak senkronu yapılan bir ağız için. Sonradan eklenen bir switch **Add to skins** ile
kostümlere katılır. Hangi kostümün giyildiği canlandırılmaz: bütün animasyon boyunca aynıdır.
**File → Export**'ta **Skins** karakteri başka bir kostümle çizer ya da **Each skin** her kostüm
için bir dosya dışa aktarır.

## Kare kare çizim

Bitmiş bir örnek için **Help → Open Example: Candle Flame**'i açın: Flame switch katmanında her
biri 2 kare görünen 12 çizim vardır.

1. Bir switch katmanı ekleyin ve seçin.
2. Çizimin başlaması gereken kareye gidin ve **Shift+N**'ye basın (**Animation → New Drawing at
   Frame** ya da Switch bölümünde **New drawing**). Boş bir çizim eklenir ve bu kareden itibaren
   gösterilir.
3. Çizin.
4. Birkaç kare ileri gidip tekrarlayın. Gördüğünüz çizimin bir kopyasından başlamak için
   bunun yerine **Alt+Shift+N**'ye basın (**Duplicate Drawing at Frame** ya da **Duplicate
   drawing**).
5. Komşu çizimleri soluk görmek için **Shift+O** ile soğan kabuğunu açın: önceki kareler yeşil,
   sonrakiler gri. Zaman çizelgesinde soğan düğmesinin yanındaki **±2 ▾** düğmesi kaç tane
   gösterileceğini belirler; kareler yerine çizimleri saymak için orada **Drawings**'i seçin
   (bkz. [Soğan kabuğu](animation.md#soğan-kabuğu-onion-skin)).
6. Çizimler arasında ışık masasındaki gibi gidip gelin: **Shift+,** önceki, **Shift+.** sonraki
   çizime gider (**Animation → Previous Drawing / Next Drawing** ya da soğan kabuğu ayarlarının
   yanındaki iki yaprak düğmesi). Tuşu ya da düğmeyi basılı tutunca o çizime bakarsınız;
   bırakınca kendi karenize dönersiniz. Kısa basış orada kalır.

Bu komutlar, etkin katman bir switch katmanıysa ya da onun içindeki bir katmansa çalışır.

### Otomatik boya

İlk çizimi **Paint Bucket** (Boya Kovası, B) ile boyayın, sonra renkleri kare'nin sonraki
çizimlere taşımasına bırakın (TVPaint ve CACANi'nin boyama araçları gibi):

- **Animation → Auto-Color from Previous Drawing** (Önceki Çizimden Otomatik Boya) gördüğünüz
  çizimin boş alanlarını ondan önceki çizimin dolgularıyla doldurur.
- **Animation → Auto-Color Following Drawings** (Sonraki Çizimleri Otomatik Boya) bunu bu
  çizimden sonraki her çizim için sırayla yapar: her biri (az önce boyanmış) bir öncekinin
  renklerini alır. Tek geri alma adımıdır.

Yeni çizimin her kapalı alanı, önceki çizimde onun çoğunu kaplayan dolgunun rengini alır.
Çizimin tamamı kaymışsa (sayfada yürüyen bir karakter), kare önce ne kadar kaydığını bulur ve
iki çizimi üst üste getirir. Kendi başına dönen ya da büyüyen bir parça (sallanan bir kol,
yaklaşan bir top) eski yeriyle az örtüşür; böyle bir alan biçimine, boyutuna ve konumuna göre
önceki çizimin en çok benzeyen boyalı alanıyla eşlenir (biri açıkça öne çıkıyorsa). Büyük biçim
değişiklikleri renkleri yine karıştırabilir, boyalı birine benzeyen yeni bir alan da onun rengini
alabilir; onları kovayla düzeltin. Zaten
boyalı alanlara dokunulmaz; yanlış bir rengi kovayla düzeltip geri kalanı için yeniden
çalıştırabilirsiniz. Karşılığı olmayan yeni bir alan (beliren bir el) boş kalır. Kovanın
**Close gaps** (boşlukları kapat) ayarı, çizgilerdeki ne kadar genişlikteki bir açıklığın yine de kapalı
sayılacağını belirler. Dolgular kovanın kendi şekilleridir (dolgulu, çizgisiz); gradyan ve doku
dolguları da kopyalanır.

**Raster çizimler** (birden çok çizimli raster katman) de aynı biçimde çalışır: ilk çizimi
kovayla boyayın, sonra aynı iki komutu kullanın. Çizgiler dolgulardan renkleriyle ayrılır: boş
kağıt boyunca uzanan renkler mürekkep, önceki çizimin öteki düz renkleri boya sayılır. Kağıt
saydam ya da düz bir renk olabilir (beyaz üstüne taranmış çizimler). Tam HD bir çizim yaklaşık
çeyrek saniye sürer.

## Ses

1. **File → Import Audio…**'yu seçin ve bir ses dosyası seçin (MP3, WAV, OGG ve tarayıcınızın
   çalabildiği başka biçimler).
2. Ses zaman çizelgesinde bir dalga biçimi satırı olarak görünür. Animasyondan uzunsa kare
   animasyonu o uzunluğa getirmeyi önerir.
3. Başladığı kareyi değiştirmek için dalga biçimini sola ya da sağa sürükleyin.

Çalışırken:

- Oynatma sesi izler; böylece görüntü ve ses uyumlu kalır.
- `,` ve `.` ile kare kare ilerlemek o karenin sesinden kısa bir parça çalar; bu, heceleri
  bulmayı kolaylaştırır.
- Kanalın yanındaki düğmeler onu susturur ya da kaldırır. Ayarlarını açmak için kanalın adına
  tıklayın: **Name**, **Start frame**, **Volume** ve susturma.

Birden çok ses kanalı içe aktarabilirsiniz. Dışa aktarılan MP4 ve WebM videoları hepsini
karıştırılmış olarak içerir; GIF ve PNG'de ses yoktur.

## Dudak senkronu (Lip sync)

Bitmiş bir örnek için **Help → Open Example: Talking Head**'i açın: 10 ağız şeklinin hepsini
tutan, anahtarları metinden üretilmiş bir Mouth switch katmanı.

Önce ağız şekillerini her şekil için bir çizim olacak biçimde bir switch katmanına koyun. Sesleri
(fonemleri) kullanan yollar için katmanları Moho ve Papagayo'daki gibi **Preston Blair** ağız
takımına göre adlandırın: **AI**, **E**, **O**, **U**, **etc**, **FV**, **L**, **MBP**, **WQ** ve
**rest** (büyük ya da küçük harf fark etmez; "closed" ve "silence" de çalışır). Eksik bir
şeklin yerine benzer biri kullanılır ve kare hangilerinin eksik olduğunu söyler.

### İşaretçilerden (doğru)

1. Ağız katmanlarını seslere göre adlandırın; örneğin "AI", "E", "O", "MBP" ve "rest".
2. `,` ve `.` ile ses boyunca ilerleyin. Bir sesin başladığı yerde işaretçi eklemek için
   **Shift+M**'ye basın.
3. Her işaretçiye çift tıklayın ve **Label**'ını ağız şeklinin adı yapın.
4. Switch katmanını seçin ve Switch bölümünde **Key from markers**'a tıklayın. Etiketi
   switch'teki bir katman adına uyan her işaretçi, kendi karesinden itibaren o katmanı
   gösterir.

### Metinden (fonemler)

1. Switch katmanını seçin ve Switch bölümünde **From text…**'e tıklayın.
2. Söyleneni İngilizce yazın ve **Lip-sync with** _ses kanalı_'na tıklayın.
3. kare sesin konuşulan kısımlarını bulur, sözcükleri bunlara yayar ve her sözcüğü ağız
   şekillerine çevirir (yazım kurallarıyla; bu yüzden yakın ama kusursuz değildir); sessizlikler
   **rest** alır. Ses yoksa şekiller geçerli kareden başlayarak eşit aralıklarla yerleşir.

Tek tek ağızları sonradan zaman çizelgesinde anahtarlarını taşıyarak ya da değiştirerek
düzeltin.

### Bir dudak senkronu dosyasından (en doğru)

**Papagayo** (Moho için dışa aktarma, `.dat`) ve **Rhubarb Lip Sync** (`.tsv` ya da `.json`)
gibi programlar ağız şekillerini sesten sizin için zamanlar. Switch bölümünde **Import file…**'a
tıklayıp dosyayı seçin: şekiller sesin başladığı yerden itibaren anahtarlanır (ses yoksa 0.
kare). Rhubarb'ın A–H ve X harfleri Preston Blair takımına çevrilir.

Metin ve dosya yolları switch'in anahtarlarını yalnızca ilk ve son ağızları arasında
değiştirir.

### Sesin yüksekliğinden (hızlı)

1. Switch katmanında ağız şekillerini kapalıdan açığa, **aşağıdan yukarıya** sıralayın. En
   alttaki sessizlik için kullanılır.
2. Switch katmanını seçin ve Switch bölümünde **Lip-sync from audio**'ya tıklayın. Birden çok ses
   kanalı varsa önce yanındaki listeden kanalı seçin.
3. kare her karede sesin ne kadar yüksek olduğuna göre bir ağız şekli seçer: sessiz kareler en
   alttaki şekli, daha yüksek kareler daha yukarıdaki şekilleri alır. Çok kısa titremeler
   yumuşatılır.

Sesten dudak senkronu switch'in anahtarlarını yalnızca sesin çaldığı yerde değiştirir; onun
dışındaki anahtarlar korunur. Gerçek heceleri değil yüksekliği izler; tam ağız şekilleri için
işaretçileri kullanın.
