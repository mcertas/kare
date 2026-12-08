# Çizim

kare'deki çizimler vektör şekillerdir: eğrilerle birbirine bağlanan noktalar, bir dolgu ve
bir çizgi. Şekiller **vektör katmanlarında** durur (bkz. [Katmanlar](layers.md)). Çizim
araçları yalnızca vektör katmanında çalışır; başka türde bir katman etkinse tuvalin
üstündeki seçenek çubuğu bunu söyler.

## Çizim araçları

- **Add Point (A):** noktaları birbiri ardına eklemek için tıklayın. Şekli kapatıp doldurmak
  için ilk noktaya tıklayın. Araya nokta eklemek için bir çizgiye tıklayın. Esc şekli bitirir.
- **Pencil (P):** serbest çizmek için sürükleyin. Bıraktığınızda çizgi yumuşak bir eğriye
  dönüşür; elinizin sert döndüğü yerlerde (V, zikzak, köşe) keskin köşe kalır. Kalem konarken ya da kalkarken oluşan küçük kancalar
  kesilir. Şekli kapatıp doldurmak için başladığınız yerde bitirin. Esc vazgeçer. Kalem ya da
  tabletle daha sert bastıkça çizgi kalınlaşır (fareyle çizgi tek kalınlıkta kalır); bkz.
  [Kalemle çizim](#kalemle-çizim).
- **Blob (O):** yuvarlak bir fırçayla boyayın; fırça darbesi dolgu renginde, çizgisiz dolu bir
  şekle dönüşür. Aynı renkte çizgisiz bir şeklin üstüne boyarsanız onunla birleşir; böylece
  keçeli kalemle boyar gibi şekil oluşturabilirsiniz. **[** ve **]** fırça boyutunu değiştirir.
- **Erase (X):** silmek için şekillerin üzerinde sürükleyin. Dolu alanlar kesilip çıkarılır
  (bir şekil ikiye bölünebilir), çizgiler sildiğiniz yerden bölünür. Kesik boyunca oluşan yeni
  kenarlar şeklin çizgisini alır; istemiyorsanız Hide Edge ile gizleyin. **[** ve **]** silgi
  boyutunu değiştirir.
- **Rectangle (R)** ve **Ellipse (E):** çizmek için sürükleyin. Shift: kare ya da daire. Alt:
  merkezden çizer.
- **Triangle (Z)** ve **Polygon (Y):** sürüklediğiniz kutuyu dolduran bir üçgen ya da düzgün
  çokgen çizer. Polygon etkinken tuvalin üstündeki seçenek çubuğunda **Sides** köşe sayısını
  belirler (3–32: beşgen için 5, altıgen için 6…). Shift ve Alt, Rectangle'daki gibi çalışır.
- **Curve (C):** seçili noktaların eğrilerini biçimlendirir (aşağıya bakın).
- **Paint Bucket (B):** dolgu rengini uygulamak için şeklin içine tıklayın; çizgi rengini
  uygulamak için çizgiye tıklayın (ya da Shift'e basılı tutun). Alt+tıklama bir şeklin
  renklerini alır. Çizgilerle çevrili boş bir alana tıklarsanız alan yeni bir şekille dolar
  (bkz. [Kapalı alanları doldurma](#kapalı-alanları-doldurma)).

Yeni şekiller geçerli renkleri alır (tuvalin üstündeki seçenek çubuğunda **Fill**, **Stroke**, **Width** ve **Brush**). Dikdörtgen ve elipsler noktaları
seçili olarak çizilir; böylece hemen taşıyabilir ya da boyayabilirsiniz.

### Kalemle çizim

Kalem tabletiyle, grafik tabletiyle ya da bir dokunmatik kalemle (Apple Pencil, Surface Pen,
S Pen…) **Pencil** ve **Paint Brush** kalemi yakından izler:

- **Basınç** çizgi kalınlığını belirler. Seçenek çubuğundaki **Pressure** bunun nasıl olacağını
  seçer: **Soft** (hafif dokunuş bile kalın çizer), **Medium** (dengeli) ya da **Firm** (kalın çizgi
  için bastırmak gerekir; hafif çizgiler ince kalır).
- **Tilt** (varsayılan olarak açık): kalemi iyice yatırınca çizgi genişler; kurşun kalemin
  yanıyla gölgelendirmek gibi. Kalemi normal tutmak kalınlığı değiştirmez; istemediğiniz halde
  çizgi genişliyorsa **Tilt**'i kapatın.
- kare kalemin bildirdiği her konumu kullanır (yalnızca ekranın her yenilenmesinde bir tane
  değil); hızlı çizgiler de pürüzsüz kalır. Çizilmekte olan çizgi kalemin gideceği yere biraz
  önden uzanır; böylece ucun gerisinde kalıyormuş gibi hissettirmez.

- **Smoothing** (0–100) çizgiyi dengeler: çizgi imleci bir iple çekiliyormuş gibi izler; titreyen
  bir el de pürüzsüz çizer, köşeler daha yuvarlak çıkar. Sayı büyüdükçe ip uzar. Fareyle de
  çalışır; 0 kapatır. Bıraktığınızda çizgi imlece yetişir.

Bu ayarlar tarayıcıda saklanır ve iki araç için de geçerlidir. Fare her zaman tek kalınlıkta
çizer.

Kalem tuvalin her yerinde de işe yarar:

- **Avuç içi reddi:** kare kaleminizi bir kez gördükten sonra ekrana parmağınızla ya da
  bileğinizle dokunmak çizmez; parmaklar bunun yerine kaydırır, yakınlaştırır ve dokunuşla geri
  alır. Yeniden parmakla çizmek için sayfayı yenileyin.
- **Silgi ucu:** kalemi çevirip arka ucuyla silin: uç değdiği sürece kare **Erase**'e (raster
  katmanda **Raster Eraser**'a) geçer, kaldırınca önceki araca döner.
- **Kalem düğmesi:** yan düğmeye basılı tutarak sürüklemek tuvali kaydırır (farenin orta tuşu gibi).

### Kapalı alanları doldurma

Pencil ya da serbest elle çizilen çizgiler çoğu zaman birbirini keser ya da tek bir kapalı
şekil oluşturmadan birbirine çok yaklaşır. **Paint Bucket** (B) yine de aralarındaki alanı
doldurabilir:

1. Seçenek çubuğunda **Fill** ile dolgu rengini seçin.
2. Alanın içine tıklayın. Alanı dolgu renginde, çizgisiz yeni bir şekil doldurur. Bu şekil
   çevresindeki çizgilerin altına yerleşir; çizgiler üstte kalır.

Çizgiler arasındaki küçük boşluklar sizin için kapatılır. Ne kadar büyük boşlukların
kapatılacağını seçenek çubuğundaki **Close gaps** ile seçin: **Off**, **Small**, **Medium** ya
da **Large**. Boyut ekranda ölçülür: yalnızca çok küçük boşlukları kapatmak için yakınlaştırın,
daha geniş boşlukları kapatmak için uzaklaştırın. Dolgu açık bir alandan taşacaksa hiçbir şey
doldurulmaz ve bir ileti boşluğu kapatmanızı ya da daha büyük bir boyut seçmenizi söyler.
Alanın içindeki şekiller (bir yüzün içindeki göz) delik olarak dışarıda bırakılır. Kova, etkin
katmanın çizgilerini geçerli karede göründükleri haliyle kullanır.

### Noktadan noktaya şekil çizme

1. **Add Point** (A) aracını seçin.
2. İlk noktayı koymak için tuvale tıklayın, sonra yeni noktalar eklemek için tıklamayı sürdürün.
   Bir önizleme çizgisi sonraki parçanın nereye gideceğini gösterir.
3. Şekli kapatmak için yeniden ilk noktaya tıklayın. Şekil geçerli dolgu rengiyle dolar.
   Şekli açık bırakmak için bunun yerine Esc'ye basın.

## Seçme ve taşıma

- **Select (V):** bir noktayı seçmek için ona, şeklin tamamını seçmek için dolgusuna
  tıklayın. Shift seçime ekler ya da seçimden çıkarır. Kutuyla seçmek için boş alanda
  sürükleyin. Taşımak için seçimi sürükleyin.
- **Lasso (3):** bir alanın içindeki noktaları seçer. Alanın biçimini seçenek çubuğunda seçin:
  - **Lasso**: noktaların çevresinde serbest bir çizgiyle sürükleyin;
  - **Rectangular** ve **Elliptical**: bir kutunun bir köşesinden ötekine sürükleyin;
  - **Polygonal**: köşelere tek tek tıklayın, kapatmak için yeniden ilk köşeye tıklayın (ya da
    Enter'a basın); Backspace son köşeyi siler, Esc vazgeçer.

  Shift seçime ekler, Alt seçimden çıkarır. Bir kemik katmanının içindeki çizimde noktaları
  kemiklere bağlamak da bununla yapılır (bkz.
  [Kemikler](bones.md#noktalar-kemikleri-izler-katı)).

- **Move (T):** seçili noktaları taşımak için herhangi bir yerde sürükleyin. Hiçbir şey seçili
  değilse tıkladığınız nokta ya da şekil taşınır.
- **Rotate (2):** seçili noktaları merkezlerinin çevresinde döndürmek için sürükleyin; Shift
  15°'lik adımlarla döndürür. Hiçbir şey seçili değilse bir şekle tıklayıp seçin ve döndürün
  ya da etkin katmanın tamamını pivotunun çevresinde döndürmek için boş alanda sürükleyin.
- **Pivot (1):** etkin katmanın pivotunu, yani katmanın çevresinde döndüğü ve ölçeklendiği
  noktayı yerleştirmek için tıklayın ya da sürükleyin. Katman olduğu yerde kalır. (Zaten
  canlandırılmış bir katmanın pivotu taşınamaz.)

<img src="../images/drawing-select.png" alt="Bütün noktaları seçili bir dikdörtgen ve bir elips" width="1012">

Noktalar seçiliyken işe yarayan tuşlar:

- Ok tuşları 1 birim, Shift+ok 10 birim kaydırır.
- Delete (ya da Backspace) seçili noktaları siler.
- Ctrl+A katmandaki her şeyi seçer; Esc seçimi temizler. Sürüklerken Esc'ye basmak
  sürüklemeyi iptal eder: her şey eski yerine döner.
- Ctrl+C, Ctrl+X, Ctrl+V ve Ctrl+D seçili şekilleri kopyalar, keser, yapıştırır ve çoğaltır.
  Hiçbir şey seçili değilse bunun yerine etkin katmanın tamamına uygulanır. Aynı iskeletteki
  bir katmana yapıştırılan şekillerin noktaları kemik bağlarını ve ağırlıklarını korur.

## Izgara ve yapıştırma

Sayfanın üstünde soluk bir ızgara göstermek için **View → Toggle Grid**'i (**'**) açın. Izgara
açıkken noktalar ızgaraya yapışır:

- **Add Point** ile eklenen yeni noktalar, **Rectangle** ve **Ellipse** köşeleri ve **Add
  Bone** ile çizilen yeni kemiklerin uçları;
- **Select**, **Move** ya da **Curve** ile sürüklediğiniz noktalar: tuttuğunuz yere en yakın
  nokta ızgaraya oturur, seçili öteki noktalar onunla birlikte hareket eder;
- **Transform Layer** ile taşınan katmanların tamamı; ızgara adımlarıyla hareket ederler.

Serbestçe yerleştirmek için sürüklerken **Alt**'a basılı tutun (Rectangle ve Ellipse hariç;
onlarda Alt merkezden çizer). Ok tuşları her zaman 1 birim kaydırır. **View → Toggle Snap to
Grid** (**Shift+'**) ızgarayı gösterirken yapışmayı kapatır; ızgarayı gizlemek de yapışmayı
kapatır. Izgara aralığını **File → Document Settings… → Grid** bölümünde ayarlayın; bu ayar
proje dosyasında değil, bu tarayıcıda saklanır.

## Perspektif kılavuzu

Sokak, oda ve bina çizerken **Perspective** aracıyla (**9**, Camera'nın yanında) bir perspektif
kılavuzu yerleştirin:

- Seçenek çubuğundan **1 Point**, **2 Points** ya da **3 Points**'i seçin ya da sayfaya tıklayarak
  tıkladığınız yerde tek noktalı bir kılavuz ekleyin.
- Bir kaçış noktasını taşımak için sürükleyin; ufku yukarı ya da aşağı taşımak için ufku
  sürükleyin. **Shift** noktayı yalnızca yatay ya da yalnızca dikey taşır. Görünümün dışındaki
  nokta kenarda bir ok olarak görünür; sürüklemek için uzaklaştırın.
- **Remove** kılavuzu siler. Her sahnenin kendi kılavuzu vardır ve proje dosyasına kaydedilir.

**Pencil**, **Paint Brush** ve **Raster Eraser** çizgilerini kılavuz boyunca düz yapmak için
seçenek çubuğunda **Snap lines**'ı (ya da **View → Snap to Perspective**'i) açın. Bir kaçış
noktasına doğru, ufuk boyunca ya da yukarı aşağı çizmeye başlayın: birkaç piksel sonra kare
yönünüze en yakın kılavuz doğrusunu seçer ve çizginin kalanı onu izler. Serbest çizmek için
başlarken **Alt**'a basılı tutun. **View → Show Perspective** kılavuzu gizler; kılavuz dışa
aktarmada ve oynatıcıda hiç görünmez.

## Noktalar ve eğriler

Her noktanın, eğrinin o noktadan nasıl büküleceğini belirleyen iki tutamağı vardır.

Noktalar kalabalık bir çizimi örtmesin diye yalnızca seçtiğiniz şekillerde ve imlecin altındaki
şekilde görünür. Noktalarını görmek için imleci bir çizginin ya da dolgunun üzerine getirin;
şekli seçmek için tıklayın. **View → Show All Points** eskisi gibi etkin katmandaki bütün
şekillerin noktalarını gösterir.

1. **Select** (V) ile bir ya da daha çok nokta seçin.
2. **Curve** (C) aracını seçin. Seçili noktaların tutamakları görünür.
3. Eğriyi bükmek için bir tutamağın ucunu sürükleyin.
4. İki yanın birbirinden bağımsız bükülmesi için bir tutamağı Alt+sürükleyerek çifti ayırın.
5. Tutamağı olmayan bir noktadan yeni bir tutamak çekmek için noktadan Alt+sürükleyin.

Yan paneldeki **Points** bölümünde:

- **Smooth** tutamakları komşu noktalardan kendiliğinden hesaplar.
- **Sharpen** tutamakları kaldırır ve keskin bir köşe yapar.

### Noktaları birleştirme, çekme ve temizleme

- **Weld (J):** bir noktayı başka bir noktanın üstüne sürükleyin; yaklaştıkça hedefe yapışır
  (bir daire hedefi gösterir). Birleştirmek için bırakın. Bir çizginin iki ucunu
  birleştirmek şekli kapatır ve doldurur; iki çizginin uçlarını birleştirmek onları tek çizgi
  yapar. Çizgi ucu olmayan noktalar yalnızca hedefin üstüne konur.
- **Magnet (Q):** çizimin herhangi bir yerinde sürükleyin. Dairenin altındaki noktalar,
  tuttuğunuz yerden uzaklaştıkça daha az olmak üzere, sizi izler; böylece bir çizgiyi yumuşakça
  yeniden biçimlendirebilirsiniz. **[** ve **]** daire boyutunu değiştirir.
- **Liquify (7):** bir resim programındaki Liquify gibi, çizimi yeniden biçimlendirmek için
  fırçayı üzerinde gezdirin. Modu seçenek çubuğundan seçin: **Push** çizimi fırçayla birlikte
  iter, **Twirl** döndürür, **Pinch** fırçaya doğru toplar (Alt basılıyken ters yöne döner ya
  da dışarı iter). Magnet'in aksine fırçanın o anki yerinde çalışır; çizimin üzerinde
  gezdikçe onu yoğurmaya devam eder. **[** ve **]** fırça boyutunu değiştirir; bir vuruş tek
  geri alma adımıdır. Fırça az noktalı uzun bir kenara (ör. dikdörtgenin bir yanına) değince
  önce şekli değiştirmeden o kenara nokta ekler; böylece kenar yumuşakça bükülür. Noktaları
  canlandırılmış ya da kemiğe tek tek bağlı kenarlar bölünmez; orada yalnızca var olan noktalar
  taşınır.
- **Simplify (K):** görünüşünü koruyarak şeklin gereksiz noktalarını kaldırmak için şekle
  tıklayın; Pencil ile çizdikten sonra işe yarar. Daha da sadeleştirmek için yeniden tıklayın.
  Şekil seçiliyse seçili bütün şekiller sadeleşir. **[** etkiyi yumuşatır, **]** güçlendirir.
  Elle bükülmüş noktalar (tutamaklı köşe ya da yumuşak noktalar) ve açık çizgilerin uçları
  korunur.

## Dolgu ve çizgi

Renkler tuvalin üstündeki seçenek çubuğundadır: **Fill**, **Stroke**, **Width** ve **Brush**.
Çizim araçları onları yeni şekiller için gösterir; **Select** ve **Lasso** şekil seçiliyken
gösterir (o zaman çubuk kaç şekil seçili olduğunu yazar) ve değiştirmek o şekilleri değiştirir.

1. **Fill** (dolgu) ya da **Stroke** (çizgi) kutusuna tıklayın. Bir renk seçici açılır.
2. Doygunluğu ve parlaklığı seçmek için karede, renk tonunu seçmek için çubukta sürükleyin.
   Alta bir onaltılık (hex) kod da yazabilir ya da dolgu ya da çizgi olmasın diye **None**'ı
   seçebilirsiniz.
3. Değişiklik siz sürüklerken canlı görünür; bir sürükleme tek bir geri alma adımıdır.
4. Küçük kutucuk satırı son kullandığınız renklerdir; birine tıklayınca o renk yeniden
   kullanılır. Chrome ve Edge'de hex kodunun yanındaki damlalık düğmesi ekranın herhangi bir
   yerinden renk alır.
5. Seçiciyi kapatmak için Esc'ye basın ya da başka bir yere tıklayın. Tuvale tıklamak yalnızca
   kapatır, çizim yapmaz.

**Width** çizgi kalınlığını belirler.

### Renk paleti

Palet, karakterleriniz için adlı renkleri (Ten, Gölge, Saç…) tutar; böylece bir rengi her yerde
birden değiştirebilirsiniz.

1. **Window → Color Palette…**'i açın. **Add color** geçerli dolgu rengini ekler; adını kendi
   satırında değiştirin.
2. Bir palet rengini kullanmak için satırındaki **Fill** ya da **Stroke**'a tıklayın (seçili
   şekillere ve yeni şekillere uygulanır) ya da **Fill** veya **Stroke** renk seçicisinin üstünde
   seçin. Oradaki palet renkleri adlarıyla görünür ve seçici kutucuğun hangi palet rengini
   kullandığını yazar. Oradaki **+** geçerli rengi palete ekler. Palet rengi kullanan renk
   kutucuğunda küçük bir nokta görünür. Panelde seçili şekillerin (ya da yeni şekillerin)
   kullandığı rengin satırı vurgulanır; **Fill** ya da **Stroke** basılı görünür.
3. Bir palet rengini kendi renk kutusuyla değiştirin (kare'nin renk seçicisi: son renkler,
   damlalık ve hex kodu): onu kullanan bütün şekiller, bütün sahnelerde ve sembollerde değişir.
4. **Color set** (renk takımı) aynı renklerin başka sürümlerini tutar: **New set** geçerli
   takımı kopyalar (gece, bir kostüm…). **Color set**'te takım değiştirmek paleti kullanan bütün
   şekilleri yeniden boyar; **Rename** orada görünen takımın adını değiştirir. Bir palet rengini
   silmek şekillerin rengini korur.

Bir rengi doğrudan (paletten değil) seçmek o şeklin dolgu ya da çizgi bağlantısını kaldırır.
Anahtarlarla canlandırılmış renkler anahtarlarını korur. Boya kovası, kalem ve şekil araçları,
geçerli renk paletten geliyorsa yeni şekilleri bağlar.

### Gradyanlar ve dokular

Bir şekil seçiliyken **Fill** kutusunun üstünde dört sekme vardır:

- **Solid:** tek renk (alışılmış seçici).
- **Linear** ve **Radial:** gradyan (renk geçişi). Şerit renkleri gösterir: rengini
  düzenlemek için şeridin altındaki bir durağa tıklayın, taşımak için sürükleyin, durak eklemek
  için şeride tıklayın, silmek için bir durağı şeritten uzağa sürükleyin (en az iki tane
  kalır).
- **Texture:** tekrarlanan bir görüntüyle doldurur. **Import image…** bir resim ekler (PNG,
  JPEG, WebP ya da GIF; büyük görüntüler 1024 piksele küçültülür); resim projenin içine
  kaydedilir. Listeden seçin ve **Scale %**, **Angle °** ve **Move X** / **Y** değerlerini
  ayarlayın (resmi şeklin içinde sağa/sola ve yukarı/aşağı kaydırır).

Bir gradyanın yönünü ayarlamak için **Gradient (U)** aracını kullanın: şeklin üzerinde, ilk
rengin başlaması gereken yerden son rengin bitmesi gereken yere sürükleyin (Radial'da
merkezden dışarı). Sonradan ayarlamak için çizginin yuvarlak uçlarını sürükleyin; 15°'lik
adımlar için **Shift**'e basılı tutun. Gradyanı olmayan bir şekil, dolgu renginden beyaza
giden bir gradyan alır. Gradyanlar ve dokular katmanla birlikte hareket eder; canlandırılmazlar
(düz dolgu rengi canlandırılabilir).

### Kalın ve ince çizgiler

Bir çizgi, mürekkep çizimi gibi bazı yerlerde kalın, bazı yerlerde ince olabilir.

1. Araç çubuğunda **Line Width (I)** aracını seçin.
2. Çizgiyi orada kalınlaştırmak için bir noktayı sağa, inceltmek için sola sürükleyin.
   Kalınlık noktalar arasında yumuşakça değişir; en sola kadar sürüklemek çizgiyi o noktada
   yok eder.
3. Birlikte değiştirmek için önce birkaç nokta seçin (Shift+tıklama). Yumuşak seçimi açmak için
   **]**'ye basın: yakındaki noktalar, uzaklaştıkça daha az olmak üzere, izler. Tuvaldeki daire
   erişimini gösterir; **]** büyütür, **[** küçültür ve kapatır.

Nokta kalınlıkları şeklin **Width** değeriyle çarpılır; bu yüzden **Width**'i sonradan
değiştirmek kalın ve ince kısımları korur. Fırçalı çizgiler de nokta kalınlıklarını izler.

### Kenarları gizleme ve silme

- **Hide Edge (H):** gizlemek için iki nokta arasındaki çizgiye tıklayın. Dolgu kalır;
  böylece bir yanı açık kenarlı şekiller çizebilirsiniz (bir yanak, kumaştaki bir kıvrım).
  Göstermek için gizli kenara yeniden tıklayın.
- **Delete Edge (D):** kaldırmak için iki nokta arasındaki çizgiye tıklayın. Kapalı bir şekil
  orada açılır ve dolgusunu kaybeder; açık bir çizgi ikiye bölünür.

İmlecin altındaki kenar, tıklamadan önce vurgulanır.

### Titreme (Wobble)

Shape bölümündeki **Wobble**, şeklin noktalarının her karede biraz titremesini sağlar; elle
çizilmiş ve "kaynayan" bir çizgi gibi. **Amount** noktaların ne kadar oynayacağıdır (0
kapatır); **Every** her titremenin kaç kare süreceğini belirler ("ikişerli" çizilen animasyon
için genellikle 2). Aynı kare editörde, oynatıcıda ve dışa aktarımlarda her zaman aynı
görünür.

### Çizginin görünen kısmı (Exposure)

Shape bölümündeki **Exposure**, çizginin uzunluğu boyunca ölçülen bir kısmını çizer:
**Start %** ve **End %**. Bir karede End'i %0, daha sonraki bir karede %100 yapın; çizgi el
yazısı ya da imza gibi kendini çizer. Start'ı da canlandırırsanız kısa bir parça çizgi boyunca
ilerler. İkisi de renkler gibi anahtarlanır (zaman çizelgesinde **Line start** ve **Line end**
satırları). Dolgu etkilenmez; fırçalar ve değişken kalınlıklı çizgiler de çalışır.

### Dizilim, delikler ve birleştirme

Şekiller seçiliyken **Shape** bölümü şunları sunar:

- **To front**, **Forward**, **Backward**, **To back**: hangi şeklin üstte çizileceğini
  değiştirir.
- **Fill rule** (dolgu kuralı): **Even-odd (nested = hole)** (iç içe olan delik olur) ya da
  **Nonzero (direction-based)** (yöne göre).
- **Combine (cut holes)**: seçili şekilleri tek şekilde birleştirir. Başka şekillerin içindeki
  şekiller delik olur (örneğin simidin deliği ya da O harfi).

## Raster katmanlar

Raster katman şekiller yerine piksel tutar: kaba eskizler, boyanmış arka planlar, dokular ya
da geleneksel kare kare animasyon.

1. Katman listesinin altında **More layer types (+ ▾) → Raster layer**'ı seçin. Yeni katman
   sayfayı kaplar ve **Paint Brush** sizin için seçilir.
2. **Paint Brush** (5) ile boyayın: çizgi rengini (seçenek çubuğunda **Stroke**) kullanır. Kalemle daha
   sert bastıkça daha kalın boyar (bkz. [Kalemle çizim](#kalemle-çizim)). Seçenek çubuğundaki
   **Brush** düğmeleri burada da çalışır: Pencil, Soft Round, Chalk ya da kendi resminizden
   yaptığınız bir fırçayla boya o fırçanın görüntüsü ve ayarlarıyla (aralık, titreme, saçılma,
   incelme) basılır, fırçalı çizgi gibi. **Raster Eraser** (6) aynı fırçayla siler
   (**Plain line** ile yuvarlak); kendi fırçasını seçmediyseniz (aşağıya bakın).
   Seçenek çubuğundaki **Size** her aracın boyutunu ayarlar (her biri kendi boyutunu hatırlar);
   `[` ve `]` de değiştirir.
   **Smudge** (8) fırçanın altındaki renkleri, ıslak boyada parmak gibi sürükler; Boya Fırçası
   için seçilen fırçayı kullanır (**Plain line** ile Soft Round), seçenek çubuğundaki
   **Strength%** rengin ne kadar uzağa taşınacağını ayarlar.
   **Raster Eraser**'a ya da **Smudge**'a ayrı bir fırça vermek için aracı seçin, **Brushes**
   panelini açın ve **Same brush as Paint Brush** işaretini kaldırın; bundan sonra seçtiğiniz
   fırça yalnızca o aracındır. Yeniden işaretlerseniz Boya Fırçası'nın fırçasına döner.
   Fırça ayarlarında **Wet paint** açıkken Boya Fırçası üzerinden geçtiği renkleri alır ve
   boyasına karıştırır (bkz. [Fırçalar](#fırçalar)); karışımı boyarken görürsünüz.
3. Alanları **Paint Bucket** (B) ile boyayın: çizgilerle çevrili bir alanın içine tıklayın,
   pikselleri dolgu rengini (seçenek çubuğunda **Fill**) alır. Çizgilerdeki küçük boşluklar
   **Close gaps** ayarına göre kapatılır; dolgu çizgilerin biraz altına girer, böylece yumuşak
   kenarlarında beyaz dikiş kalmaz. Rengini değiştirmek için boyanmış bir alana, arka planı
   doldurmak için çizgilerin dışına tıklayın. **Alt+tık** tıklanan pikselin rengini dolgu rengi
   yapar.
4. Her fırça darbesi ve dolgu tek bir geri alma adımıdır.

**Kare kare:** bir raster katman birçok çizim tutabilir. **Raster** bölümünde **New drawing**
geçerli karede boş bir çizim başlatır, **Duplicate drawing** ise biraz değiştirmek için
gördüğünüz çizimin bir kopyasını başlatır. Her çizim bir sonrakine kadar ekranda kalır;
zaman çizelgesindeki **Drawing** satırı her birinin nerede başladığını gösterir ve bu
anahtarları ötekiler gibi taşıyabilir, kopyalayabilir ve silebilirsiniz. Önceki ve sonraki
çizimleri görmek için soğan kabuğunu açın. **Delete drawing** gördüğünüz çizimi siler.

Raster katman her katman gibi taşınır, döner, ölçeklenir ve soldurulur; bir kemiğe
bağlanabilir, bükülebilir, maskelenebilir ve efekt alabilir. Sayfa kadar pikseldir (örneğin
1920 × 1080); bu yüzden çok yakınlaştırınca yumuşak görünür. Lottie dışa aktarımı raster
katmanları dışarıda bırakır.

## Fırçalar

Varsayılan olarak çizgi düz bir çizgidir. Fırça kullanıldığında kare, elle çizilmiş bir görünüm
için bunun yerine çizgi boyunca bir fırça görüntüsü basar. Dolgu değişmez.

<img src="../images/brush-dialog.png" alt="Fırça ayarları" width="400">

1. Değiştirmek istediğiniz şekilleri seçin (yeni şekillerin fırçasını ayarlamak için hiçbir
   şey seçmeyin).
2. Seçenek çubuğunda **Brush**'ın yanındaki bir fırçaya tıklayın: ilk düğme (kısa bir çizgi)
   **Plain line**'dır (normal çizgi), ardından **Soft Round**, **Pencil** ve **Ink** (sivri
   uçlu) gelir; her biri ucuyla, yani çizgi boyunca bastığı şekille gösterilir.
3. Fırça düğmelerinin ardındaki **Brushes…** (ya da **Window → Brushes…**) **Brushes**
   panelini açar. Panel tuvalin üstünde yüzer ve siz çizerken açık kalır. Her fırçayı bir düğme
   olarak gösterir: yerleşik olanlar (**Chalk** ve **Dots** de) ve **Loaded brushes** altında bu
   projeye yüklenenler. Başka bir fırça kullanılıyorsa düğmede onun adı yazar. Kullanmak için
   bir fırçaya tıklayın; ayarları altta görünür. **Presets** (hazır ayarlar) hazır
   başlangıç noktalarıdır (Pencil on paper, Charcoal, Dry brush, Watercolor, Oil paint): dokulu,
   ikinci uçlu ya da ıslak boyalı yerleşik bir uç; sonra değiştirebilirsiniz. Fırça çoksa
   **Find a brush** adlarına göre süzer; başka fırçaların kullandığı ikinci uçlar (ikili fırçanın
   ikinci ucu, birleşik Procreate fırçasının parçaları) **Second tips** altında ayrı durur. Her değişiklik hemen seçili şekillere (ya da
   yeni çizgilere) uygulanır, önizleme şeridi sonucu gösterir. Bir ayarın ne yaptığını okumak
   için yanındaki **?**'ye dokunun; kalemle ya da parmakla da çalışır:
   - **Spacing**: baskılar arasındaki boşluk, çizgi kalınlığının yüzdesi olarak.
   - **Jitter**: her baskıda **Angle°**, **Size%**, **Opacity%** ve **Scatter%** için rastgele
     değişim.
   - **Taper**: açık çizgilerin incelen **Start%** ve **End%** kısımları.
   - **Follow stroke direction**: her baskıyı çizgi boyunca döndürür.
   - **Tint with stroke color**: fırçayı çizgi renginde boyar.
   - **Same on every frame**: kapalıyken rastgele değişim her karede değişir ve "kaynayan",
     elle çizilmiş bir çizgi verir.
   - **Grain**: çizgiyi bir dokuyla maskeler; altından kâğıt, tuval ya da pürüzlü bir yüzey
     görünür. Bir **Texture** seçin (Paper, Canvas, Noise, Rough ya da **Load…** ile kendi
     resminiz; döşenir) ve dokunun nasıl hareket ettiğini seçin: **On the paper** dokuyu
     çizgilerin altında sabit tutar (katmanla birlikte taşınır), **With each stamp** her damganın
     dokuyu kendisinin taşımasını sağlar. **Scale%** dokunun boyutunu, **Depth%** açık yerlerin ne
     kadar boya alacağını ayarlar; **Invert texture** ile boyayı koyu yerler alır. **Brightness%**
     dokunun ne kadar boya alacağını kaydırır, **Contrast%** dokuyu keskinleştirir ya da
     yumuşatır. Doku fırçalı çizgilerde ve raster katmanlarda **Paint Brush** ile çalışır.
   - **Dual brush**: aynı çizgi boyunca bir **Second tip** (ikinci uç) basar ve çizgiyi onunla
     biçimlendirir: kuru fırça, kırık ya da yırtık kenarlar. **Keep where both** boyayı yalnızca
     ikinci ucun da bastığı yerde bırakır; **Cut out** bastığı yerden boyayı siler. **Tip size%**
     (çizgi kalınlığının yüzdesi), **Tip spacing%**, **Tip scatter%**, **Tip angle°** ve **Tip
     size jitter%** ikinci ucun nasıl basılacağını ayarlar. Kendi fırçalarınız dahil her fırça
     ikinci uç olabilir.
   - **Wet paint (Paint Brush)**: raster katmanlarda Boya Fırçası altındaki renkleri alır.
     **Mix%** ne kadar alacağını, **Water%** boyanın ne kadar sulanacağını ayarlar; **Lasts ×**
     boyanın o kadar fırça genişliği sonra bitmesini sağlar (0: hiç bitmez). Fırçalı çizgiler
     bunu yok sayar. Doku ve ikili fırça ıslak boyayı ve Smudge'ı da biçimlendirir.
4. Bir alanı düzenlemek tek geri alma adımıdır. **Reset settings** fırçanın kendi ayarlarına
   döner.

Çizgi kalınlığı yine seçenek çubuğundaki **Width** ile ayarlanır (raster katmanlarda fırça
boyutunu **Size** ayarlar). Fırçalı bir çizgi editörde,
oynatıcıda ve dışa aktarılan videolarda her seferinde aynı görünür.

### Bir görüntüden kendi fırçanızı yapma

1. **Brushes** panelini açmak için seçenek çubuğunda **Brush**'ın yanındaki **Brushes…**'a
   tıklayın.
2. **Load brush from image…**'a tıklayıp bir PNG, WebP, GIF ya da JPEG seçin. Saydam arka
   plan üstünde siyah bir şekil en iyi sonucu verir. 256 pikselden büyük görüntüler küçültülür.
3. Yeni fırça hemen seçilir ve ayarları aynı panelde açılır.
4. **Tint with stroke color** açıkken görüntünün koyu ve opak kısımları çizgi rengini alır,
   açık ya da saydam kısımları kaybolur (Moho'daki gibi). Kapalıyken görüntü kendi
   renkleriyle basılır.

Yüklenen fırçalar **Brushes** panelinde **Loaded brushes** altında görünür. Proje
dosyasının içine kaydedilirler; dosyayı başka bir bilgisayarda açtığınızda onlar da gelir.
Yüklenen bir fırçayı yeniden adlandırabilir ya da **Brushes** panelindeki **Delete brush**
ile kaldırabilirsiniz; silinen fırçayı kullanan çizgiler yeniden düz çizgi olur (bunu geri
alabilirsiniz).

### Fırça kütüphanesi

**Brushes** panelinde bir de **Brush library** (fırça kütüphanesi) var: kare ile gelen 10
ücretsiz fırça. **Basic Sketch**, **Fuzzy Ink**, **Teardrop Ink**, **Velvet** ve **Graphite Ink**
Catherine'in mürekkep ve eskiz fırçaları; **Cloud**, **Charcoal**, **Scratch**, **Sparkle** ve
**Splatter** Kenney'in parçacık resimlerinden yapıldı. Her biri adını ve kendisiyle çizilmiş kısa
bir çizgiyi gösterir. Birine tıklayınca projeye eklenir (dokusu varsa onunla) ve seçilir; sonra
**Loaded brushes** altında görünür, proje dosyasına kaydedilir ve kütüphanede **In project**
işareti alır.
Hepsi kamu malıdır (CC0); onlarla yaptıklarınızı dilediğiniz gibi kullanabilirsiniz.

### Photoshop ve Procreate fırçalarını içe aktarma

1. **File → Import Brushes…**'ı seçin (ya da **Brushes** panelinde **Import brushes (.abr, .brush,
   .brushset)…**'a tıklayın) ve bir Photoshop fırça dosyası (`.abr`) ya da Procreate fırçası
   (`.brush`) veya fırça seti (`.brushset`) seçin. Dosyayı kare'nin herhangi bir yerine
   bırakabilirsiniz de; bir resmi **Brushes** paneline bırakırsanız ondan fırça yapılır.
2. Dosyada birden çok fırça varsa her fırçanın ucuyla bir liste açılır. İstemediklerinizin
   işaretini kaldırıp **Import**'a tıklayın.
3. Fırçalar **Loaded brushes** altına eklenir (projeye kaydedilir) ve ilki seçilir.

Uç; açısı, yuvarlaklığı ve çevirmesiyle gelir. Aralık, boyut, açı ve saydamlık titremesi,
saçılma, doku (deseniyle **Grain** olarak), ikili fırça ve karıştırıcı fırçanın ıslak boya
ayarları da gelir. Photoshop'un kıl ve aşınan uçları yaklaşık çevrilir. kare'de olmayan ayarlar
(renk dinamikleri, ıslak kenarlar, saçılma sayısı gibi) her fırçanın altında **Differs from the
original** olarak listelenir.

Procreate'ten şekil (beyaz boyadır; şekil ters çevrilmişse siyah), doku (**Grain** olarak;
hareketli doku her damgayla gider), aralık, jitter (saçılma olarak), şekil saçılması (açı
titremesi olarak), çizgiyi izleyen döndürme, boyut ve saydamlık titremesi, incelme ve ıslak
karışım gelir. Procreate'in dosyada olmayan kendi şekillerini kullanan fırçalara yumuşak
yuvarlak uç verilir. Birleşik fırça (birlikte boyayan iki fırça) her parçası için bir fırça
olarak gelir. Photoshop'un doku kipleri ve doku parlaklık/karşıtlığı dokunun **Brightness%** ve
**Contrast%** ayarlarına çevrilir. Fırça boyu aktarılmaz: **Width** ile ayarlayın.
