# Animasyon

kare anahtarlarla canlandırır. Bir anahtar bir karede bir değeri (bir konum, bir açı, bir
noktanın yeri…) saklar; iki anahtar arasındaki kareleri kare sizin için doldurur.

Bitmiş, anahtarlanmış bir animasyon görmek için **Help → Open Example: Bouncing Ball**'u
deneyin: anahtarlarını görmek için Ball katmanını seçin, sonra zaman çizelgesini **Curves**'e
çevirin.

## Kareler

- Bir kareye gitmek için zaman çizelgesi cetvelinde tıklayın ya da sürükleyin.
- `,` ve `.` bir kare geri ve ileri gider; projede ses varsa her adımda o karenin sesini
  duyarsınız.
- Home ve End ilk ve son kareye atlar.
- Space (ya da Enter) oynatır ve duraklatır. **Loop** (birbirini kovalayan iki ok) animasyonu tekrarlar.
- Zaman çizelgesindeki **Duration** kare cinsinden uzunluğu belirler; kare hızı **File →
  Document Settings** içindedir. Kareler 0'dan sayılır;
  48'lik bir süre 0'dan 47'ye kadar kareler verir.

## Anahtarlar kendiliğinden oluşur

Ayrı bir "kayıt" kipine hiç gerek yoktur. Kural şudur:

- **0. karede**, henüz anahtarı olmayan bir şeyi değiştirmek yalnızca çizimi değiştirir. Anahtar
  oluşmaz.
- **Başka herhangi bir karede**, bir şeyi değiştirmek o karede bir anahtar oluşturur. Daha önce
  canlandırılmamışsa kare eski değerini de 0. kareye anahtarlar; böylece değişiklik oradan
  başlayarak canlanır.
- Bir şey canlandırıldıktan sonra her değişiklik geçerli kareye bir anahtar yazar (0. kare
  dahil).

Bu; katmanın konumu, açısı, ölçeği ve opaklığı, şekil noktalarının konumları, kemikler, warp
ızgarası noktaları, switch katmanları ve bir şeklin **dolgu rengi**, **çizgi rengi** ve **çizgi
kalınlığı** için çalışır (bunları istediğiniz karede seçenek çubuğundan ya da Paint Bucket ile
ayarlayın). Renkler anahtarlar arasında yumuşakça geçiş yapar; bir rengi **None** yapmak
dolguyu ya da çizgiyi o anahtardan itibaren kapatır. Tutamaklar, fırçalar ve Line Width ile
çizilen kalınlıklar her karede aynıdır.

Canlandırılmış renkler ve kalınlıklar zaman çizelgesinde katmanın altında **Fill color**,
**Line color** ve **Line width** satırları olarak görünür; Line width eğri düzenleyicide de
biçimlendirilebilir. Bir aksiyonu düzenlerken renk ve kalınlık değişiklikleri çizimin kendisine
uygulanır (aksiyonlar henüz stilleri canlandırmaz).

İsteyerek de anahtarlayabilirsiniz: **◆ Add key** etkin katmanın geçerli değerlerini bu kareye
anahtarlar.

## Anahtarlarla çalışma

Zaman çizelgesi her katmanı bir ağaç olarak listeler. O katmanı etkin yapmak için bir satıra
tıklayın. Bir katmanın kanal satırlarını (konum, açı, noktalar, kemikler, switch) ve grupların
içindeki katmanları göstermek ya da gizlemek için ▸ / ▾'ye tıklayın. Kapalı bir satır
altındaki bütün anahtarları özetler.

1. Seçmek için bir anahtara tıklayın; Shift+tıklama daha fazlasını seçer. Birçoğunu birden
   seçmek için satırların boş bir yerinde onların çevresine kutu çizin (Shift seçime ekler).
2. Zamanda taşımak için seçili anahtarları sola ya da sağa sürükleyin (tek geri alma adımı).
3. Menüsü için bir anahtara sağ tıklayın: ara değerleme türleri (aşağıya bakın), **Copy keys**,
   **Paste keys** ve **Delete keys**. O kareye gidip oraya yapıştırmak için bir satırın boş
   yerine sağ tıklayın. Klavye de çalışır: Delete seçili anahtarları siler, Ctrl+C kopyalar,
   Ctrl+V geçerli kareye yapıştırır.
4. **Delete key** seçili anahtarları, hiçbiri seçili değilse etkin katmanın bu karedeki
   anahtarlarını siler.

Kare değiştirmek için kare cetvelinde (satırların üstündeki numaralar) tıklayın ya da
sürükleyin. Bir satırın boş yerine tıklamak da o kareye gider; orada sürüklemek ise seçim
kutusu çizer.

### Ripple ve Scale %

- **Ripple** açıkken bir anahtarı taşımak aynı kanallardaki sonraki anahtarları da taşır;
  böylece ondan sonraki zamanlama aynı kalır.
- **Scale %** seçili anahtarlar arasındaki süreyi, ilk seçili anahtardan ölçerek uzatır ya da
  kısaltır. İki ya da daha çok anahtar seçin, bir değer yazın ve Enter'a basın: `200` o kısmı
  iki kat yavaş, `50` iki kat hızlı yapar.

## Ara değerleme: hareketin hissi

Her anahtarın bir ara değerleme (interpolation) türü vardır. Değerin o anahtardan bir
sonrakine nasıl gideceğine o karar verir.

| Tür                  | Hareket                                                                 |
| -------------------- | ----------------------------------------------------------------------- |
| **Linear**           | Sabit hız.                                                              |
| **Ease in-out**      | Yavaş başlar, hızlanır, sonda yavaşlar (yeni anahtarların varsayılanı). |
| **Ease in**          | Yavaş başlar ve hızlanır.                                               |
| **Ease out**         | Hızlı başlar ve yavaşlar.                                               |
| **Step**             | Ara kare yok: değer bir sonraki anahtarda sıçrar.                       |
| **Bezier**           | İki tutamakla biçimlendirdiğiniz kendi eğriniz.                         |
| **Bounce**           | Hedefe düşer ve zıplar.                                                 |
| **Elastic**          | Hedefi aşar ve yay gibi sallanır.                                       |
| **Back (overshoot)** | Hedefin biraz ötesine gider ve geri gelir.                              |
| **Noise**            | Doğrusal ilerler ve yolda rastgele titrer.                              |
| **Cycle**            | Bu anahtardan önceki kareleri sonsuza dek tekrarlar.                    |

1. Bir ya da daha çok anahtar seçin.
2. Birine sağ tıklayıp bir tür seçin. Bu tür bundan sonra oluşturacağınız anahtarlarda da
   kullanılır; yalnızca bunu değiştirmek için bir satırın boş yerine sağ tıklayın
   (**Interpolation for new keys**). Seçili anahtarların türü menüde işaretlidir.
3. Seçili bütün anahtarlar ayarları olan aynı türdeyse ayarlar satırların üstünde görünür:
   Elastic için **Amplitude** ve **Period**, Back için **Overshoot**, Bezier için **Out X**,
   **Out Y**, **In X**, **In Y**, Noise için **Amount** ve **Every (frames)**, Cycle için
   **Back (frames)**.

### Cycle: anahtar kopyalamadan döngüler

Cycle anahtarı, hemen önündeki karelerin hareketini tekrarlar. 24 kare süren bir yürüyüş için:

1. 0. kareden 24. kareye bir adım canlandırın; 24. karedeki poz 0. karedekiyle aynı olsun.
2. 24. karedeki anahtarları seçip **Cycle**'ı seçin; **Back (frames)** değerini 24 yapın.

3. kareden itibaren 0–23 arası kareler, o kanalın bir sonraki anahtarına kadar (varsa) tekrar
   tekrar oynar. Cycle anahtarları zaman çizelgesinde yeşildir.

### Noise: sarsılma, titreme, vızıldama

Noise, anahtardan bir sonrakine düz bir çizgide gider ve üstüne yumuşak, rastgele bir titreme
ekler: **Amount** ne kadar uzağa gittiği (değerin biriminde: piksel, derece…), **Every
(frames)** ne sıklıkla yön değiştirdiğidir (1 hızlı bir vızıltı, 12 yavaş bir kayma).
Titreme anahtardan sonra belirir ve bir sonrakinden önce kaybolur; böylece anahtarlar tam
değerlerini korur. Bir kanalın son anahtarında titreme sonsuza dek sürer: Noise'lu tek bir
anahtar bir katmanı olduğu yerde titretir. Titreme her oynatışta aynıdır ve her kanal farklı
titrer. Noise anahtarları zaman çizelgesinde turuncudur.

## Eğri düzenleyici

Etkin katmanın kanallarını renkli hareket eğrileri olarak görmek için **Curves**'e (**Keys**'in
yanında) tıklayın. Burada gördüğünüz, tam olarak oynayandır.

<img src="../images/curves.png" alt="Zaman çizelgesinin Curves görünümü" width="1012">

- Değerini değiştirmek için bir anahtarı yukarı ya da aşağı, karesini değiştirmek için sola ya
  da sağa sürükleyin.
- Bir Bezier anahtarı seçin ve hareketin hızını biçimlendirmek için iki tutamağını sürükleyin.
- Eğrisini göstermek ya da gizlemek için soldaki bir kanal adına tıklayın. Başka katmanların
  eğrilerini de eklemek için onları ▸ ile açın. Bir noktanın konumu iki eğridir: X ve Y.

### Hız grafiği

Değerin kendisi yerine ne kadar hızlı değiştiğini görmek için **Speed**'e (Hız; **Curves**'ün
yanında) tıklayın: çizginin yüksekliği kare başına değişimdir, kesikli çizgi 0'dır.

- Düz çizgi sabit hızdır; eğim hızlanmak ya da yavaşlamaktır; tepe yavaş başlayıp yavaş
  bitmektir.
- 0'da değer durur. 0'ın altında öbür yöne gider (aşağı, sola, geri).
- Çizgide ani bir sıçrama, hızın birden değişmesidir (örneğin bir sekme).
- Bir anahtarı seçmek ve karesine gitmek için ona tıklayın. Değerleri ve tutamakları değer
  eğrilerinde değiştirin (**Speed**'e yeniden tıklayın).

## Hareket yolu

**View → Toggle Motion Path** (Shift+P) etkin katmanın pivotunun kareler boyunca izlediği yolu
ya da bir kemik katmanında bir kemik seçiliyken seçili kemiğin ucunun yolunu çizer.

- Her kare küçük bir noktadır: birbirine yakın noktalar yavaş, uzak noktalar hızlı hareket
  demektir. Bu, yavaşlama ve hızlanmayı bir bakışta gösterir.
- Kareler anahtarı olan kareleri gösterir; bir halka geçerli kareyi işaretler.
- Yol, katmanı hareket ettiren her şeyi izler: kendi anahtarları, grupları, kemikler,
  aksiyonlar, katman zamanı ve kamera.
- Uzun animasyonlarda yol geçerli karenin çevresindeki 120 kareye kadar gösterilir.

Hangi araç seçili olursa olsun hareketi doğrudan yolun üstünde biçimlendirebilirsiniz:

- Katmanı o karede oraya taşımak için bir kareyi (bir anahtarı) sürükleyin; anahtarın X ve Y
  değerleri değişir.
- O karede yeni bir anahtar oluşturmak için anahtarlar arasındaki bir noktayı sürükleyin.
- Bir kemikte bir noktayı sürüklemek, ucu fareyi izlesin diye kemiği o karede döndürür.
- Tek bir geri alma adımıdır; sürüklerken Esc iptal eder. Kendi zamanı olan bir katmanda (Time
  bölümü) anahtar katmanın kendi karesine gider. Bir aksiyonun 0. karesi dinlenme pozudur ve bu
  yolla değiştirilemez.

## Şekil dönüşümü (Shape tween)

Şekil dönüşümü bir çizimi başka birine çevirir: bir daireyi bir yıldıza, kapalı bir ağzı açık
bir ağza, bir su birikintisini bir sıçramaya. İki şeklin nokta sayısı farklı olabilir.

1. İki şekli de aynı katmana çizin: başlangıç şeklini ve yanına ya da üstüne bitiş şeklini.
2. Değişimin başlaması gereken kareye gidin ve iki şekli de seçin (örneğin **Select** (V) ile:
   çevrelerine bir kutu sürükleyin ya da Shift+tıklayın).
3. **Shape Tween** bölümünde **Direction**'ı (yönü) kontrol edin (varsayılan olarak alttaki
   şekil üsttekine dönüşür; **Swap** bunu tersine çevirir) ve **Length**'i kare olarak
   ayarlayın.
4. **Create tween**'e tıklayın.

Başlangıç şekli iki dış çizgiye de uyan yeni noktalar alır. Bunlar geçerli karede başlangıç
çizgisiyle, son karede bitiş çizgisiyle anahtarlanır ve bitiş şekli silinir (o anahtarlar
olarak yaşamaya devam eder). Dolgu, çizgi rengi ve çizgi kalınlığı farklıysa onlar da anahtar
alır. Geri kalan her şey kendi yaptığınız anahtarlardaki gibi çalışır: ara değerlemeyi
değiştirin, zamanlamayı eğri düzenleyicide biçimlendirin ya da bitiş şeklini değiştirmek için
son karede noktaları taşıyın.

- Dış çizgiler, şekil yolda bükülmeyecek biçimde eşleştirilir; köşeler keskin kalır.
- Yalnızca bir şeklin sahip olduğu bir delik ya da parça kendi ortasından büyür (ya da kendi
  ortasına küçülür).
- Başlangıç şeklinin eski noktalarının anahtarları ve kemik bağları taşınmaz; kare onları
  değiştirmeden önce sorar. Gizli kenarlar ve değişken çizgi kalınlığı da korunmaz.
- Tek bir geri alma adımıdır.

## Sahneler

Uzun bir filmi parçalar halinde yapmak daha kolaydır. Bir proje birkaç **sahne** (çekim)
tutabilir; her birinin kendi katmanları, animasyonu, uzunluğu, sesi, işaretçileri,
aksiyonları, katman düzenleri ve kamerası vardır. Sayfa boyutu, kare hızı, fırçalar, dokular ve
semboller ortaktır.

<img src="../images/scenes.png" alt="Scenes menüsü" width="294">

- Seçenek çubuğunun (tuvalin üstünde) sağındaki **Scenes** menüsü bulunduğunuz sahneyi
  gösterir. Sahneleri oynama sırasıyla, geçerli olanı vurgulanmış halde görmek için tıklayın;
  oraya gitmek için başka birine tıklayın (tuval, katmanlar ve zaman çizelgesi ona geçer).
- **Name** geçerli sahneyi yeniden adlandırır. **New scene** ondan sonra boş bir sahne ekler;
  **Duplicate** geçerli sahneyi içindeki her şeyle kopyalar. **Move up** ve **Move down**
  sırayı değiştirir, **Delete scene** geçerli sahneyi siler (bir projede en az bir sahne
  kalır).
- Her sahne kendi **Duration**'ını (zaman çizelgesi çubuğunda) tutar.
- Filmin tamamını izlemek için **File → Preview**'u kullanın: oynatıcı bütün sahneleri art arda
  oynatır ve sayacı hangi sahnenin oynadığını gösterir. Bütün sahnelerden tek bir video yapmak
  için **Scenes → All scenes (one file)** ile dışa aktarın (bkz.
  [Dışa aktarma](files-and-export.md#dışa-aktarma)).

Başka bir sahneye geçmek, sahne eklemek ve silmek geri alma geçmişinde birer adımdır.

## Soğan kabuğu (Onion skin)

Soğan kabuğu geçerli karenin çevresindeki kareleri soluk gösterir; aralıkları ayarlamaya ve kare
kare çizime yardımcı olur.

<img src="../images/onion-skin.png" alt="Soğan kabuğu önceki ve sonraki kareleri gösterir" width="1012">

1. Zaman çizelgesinde **Loop**'un yanındaki soğan düğmesine tıklayın (ya da Shift+O'ya basın,
   **Animation → Toggle Onion Skin**).
2. Açıkken yanındaki **±2 ▾** düğmesi soğan kabuğu ayarlarını açar:
   - **Show**: önce ve sonra kaç kare (ya da çizim) gösterileceği, ±1–±5.
   - **Count**: **Frames** hemen önceki ve sonraki kareleri gösterir. **Drawings** kare kare
     animasyonda (switch ya da raster katmanında) önceki ve sonraki çizimleri gösterir; her
     çizim kaç kare sürerse sürsün.
   - **Layers**: **Active** yalnızca etkin katmanı (ya da içinde olduğu switch katmanını),
     **All** bütün görünen katmanları gösterir.
   - **Outlines only** dolgusuz ince ana hatlar çizer; üzerinde çalıştığınız çizimin altından
     öbür çizimin çizgilerini görürsünüz.
   - **Colors** önceki ve sonraki karelerin rengi (başta yeşil ve gri), **Opacity** en yakın
     karenin saydamlığı; uzaktakiler daha soluktur.
   - **Reset to defaults** ±2 kareye, %40 yeşil ve griye döner.

Soluk kareler etkin katmanın hemen altına çizilir: altındaki arka plan onların altında kalır,
üzerinde çalıştığınız çizim üstte görünür. Soğan kabuğu oynatırken gizlenir. Ayarlar bir
sonraki açılışta da kalır.

## İşaretçiler

İşaretçiler karelerin üstündeki etiketli bayraklardır; zamanlama notları ve dudak senkronu için
işe yarar.

- **Shift+M** (**Animation → Add Marker at Frame**) geçerli kareye bir işaretçi ekler.
- Karesine gitmek için bir işaretçiye tıklayın; taşımak için sürükleyin.
- **Label** (etiket), **Frame** (kare) ve **Note** (not) değerlerini düzenlemek için bir
  işaretçiye çift tıklayın.
- Alt+. ve Alt+, sonraki ve önceki işaretçiye atlar.
- İşaretçi penceresindeki **In games** (oyunlarda) [sprite sheet çıktısını](files-and-export.md#oyunlar-için-sprite-sheet)
  hazırlar: **Clip start** (klip başlangıcı) bir sonraki klip başlangıcına kadar süren adlı bir
  animasyon başlatır (adı işaretçinin etiketidir); **Loop** (döngü) ve **Then play** (oyunun
  ardından oynatacağı klip, örneğin zıplama → bekleme) ayarlanabilir. **Event** (olay: adım
  sesi, efekt) kendi karesinde tetiklenir; notu olayın verisidir. Zaman çizelgesi klip
  başlangıcını ▶, döngülüsünü ↻, olayı ⚡ ile gösterir.

## Pozlama tablosu

**Animation → Exposure Sheet…** (Pozlama Tablosu) animasyonu klasik bir pozlama tablosu
(X-sheet) olarak gösterir: her kare aşağı doğru bir satır, canlandırılmış her katman bir sütun.

- **Frame** (Kare) — kare numarası. Kalın bir çizgi her saniyeyi işaretler.
- **Action** (Hareket) — işaretçilerin etiketleri ve notları, kendi karelerinde.
- **Sound** (Ses) — her sesin adı, başladığı karede.
- Her switch katmanı ve kare kare (raster) katman için bir sütun: çizimin adı başladığı karede,
  sonra tutulduğu sürece aşağı doğru bir çizgi. Raster çizimler numaralanır.
- Anahtarı olan öteki her katman için bir sütun (noktaları ve kemikleri dahil): anahtarlı
  karelerde ◆. Grupların içindeki katmanlar içeriden başlar. Anahtarı olmayan katmanın sütunu
  olmaz.

O kareye gitmek için bir satıra tıklayın. **Print…** (Yazdır) yalnızca tabloyu yazdırır;
ekibe bir PDF hazırlamak için yazdırma penceresinde **PDF olarak kaydet**'i seçin.

## Kamera

Sayfa, kameranın gördüğüdür. Katmanları oynatmadan sahneyi çerçevelemek için kamerayı taşıyın,
yakınlaştırın ve döndürün; oynatıcı ve her dışa aktarım aynı görünümü gösterir.

<img src="../images/camera.png" alt="Camera Pan örneği" width="1400">

- **Camera** aracını (4) seçin:
  - kamerayı taşımak için sürükleyin (sahne fareyi izler);
  - yakınlaştırmak ya da uzaklaştırmak için Alt+yukarı ya da aşağı sürükleyin;
  - kamerayı sayfanın ortası çevresinde döndürmek için Ctrl+sürükleyin (15°'lik adımlar için
    Shift'e basılı tutun).
- **Camera** bölümü (Camera aracı seçiliyken görünür) aynı değerleri sayı olarak gösterir:
  **Move** X ve Y, **Zoom** % ve açı. ◆ / ◇ katmanlardaki gibi anahtarları işaretler.
- Katmanlarda olduğu gibi 0'dan sonraki bir karede kamerayı değiştirmek bir anahtar oluşturur;
  zaman çizelgesi en üstte **Camera X**, **Camera Y**, **Camera zoom** ve **Camera angle**
  satırlarını gösterir; eğri düzenleyici de Camera aracı seçiliyken kameranın eğrilerini
  gösterir.
- **Reset camera** kameranın anahtarlarını siler ve sayfanın tamamını yeniden gösterir.
- Kamera ana zaman çizelgesine aittir: bir aksiyonu düzenlerken taşınamaz.
- Kamera taşınmış, yakınlaştırılmış ya da döndürülmüşken çizim ve düzenleme araçları çalışmaya
  devam eder.

### Derinlik (paralaks)

Kamera hareket ettiğinde uzaktaki şeyler yakındakilerden daha yavaş hareket ediyor gibi
görünür. Bir katman seçin ve **Parallax** değerini ayarlamak için **Layer → Depth
(Parallax)…**'ı açın:

- **%100** (varsayılan): katman kamerayla birlikte hareket eder.
- **%50**: yarısı kadar; uzak bir arka plan için. Çok uzak tepeler için **%30**.
- **%0**: katman ekranda sabit kalır; başlıklar, altyazılar ya da bir çerçeve için.
- **%100'den fazla**: katman daha çok hareket eder; yakın ön plandaki şeyler için.

Paralaks, kameranın taşımasını, döndürmesini ve yakınlaştırmasını o katman ve alt katmanları
için ölçekler (bir alt katmanın kendi Parallax değeri grubununkinin yerini alır). Kamera
dururken hiçbir şeyi değiştirmez. Görmek için **Help → Open Example: Camera Pan**'ı açın.

## İpuçları

- Bir şeyin bir süre kıpırdamadan durmasını mı istiyorsunuz? Anahtarını kopyalayıp birkaç kare
  sonrasına yapıştırın ya da **Step**'i kullanın.
- Bir aksiyonun anahtarları aynı zaman çizelgesinde düzenlenir; bkz.
  [Aksiyonlar ve kadranlar](actions.md).
- Kemiklerde 0. karenin kurulum pozu olduğunu unutmayın; bkz. [Kemikler](bones.md).
