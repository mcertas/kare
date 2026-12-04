# Dosyalar ve dışa aktarma

## Otomatik kayıt

kare geçerli projenizi sürekli tarayıcının kendi deposunda tutar. Sayfayı yeniden yüklerseniz,
sekmeyi kapatırsanız ya da tarayıcı çökerse kare'yi bir sonraki açışınızda çalışmanız yerindedir.
Üst çubuk en son ne zaman saklandığını gösterir; örneğin "Saved in browser · 14:05".

Otomatik kayıt bir güvenlik ağıdır, dosya değildir. Bir projeyi kalıcı olarak saklamak, başka
bir bilgisayara taşımak ya da paylaşmak için dosya olarak kaydedin. **File → New** baştan başlar
(kaydedilmemiş değişiklik varsa kare önce sorar).

Geliştirme adresi (5173 portu) ve yüklenmiş uygulama (4173 portu) tarayıcı için ayrı sitelerdir;
bu yüzden her birinin kendi otomatik kaydı vardır.

## Proje dosyaları: .kare ve .json

- **.kare** normal proje dosyasıdır: projeyi görüntüleri, sesi ve içe aktarılan fırçalarıyla
  birlikte tutan tek bir paket.
- **.json** aynı projenin, görüntüleri, sesi ve fırçaları içine gömülü tek bir metin dosyası
  halidir.

Günlük iş için `.kare` kullanın. Projeyi başka araçlarla okumak ya da işlemek isterseniz `.json`
işe yarar. İkisi de kare'de ve oynatıcıda açılır.

## Açma ve kaydetme

- **File → Open…** (Ctrl+O) bir `.kare` ya da `.json` dosyası açar.
- **File → Save** (Ctrl+S) projeyi kaydeder.
- **File → Save As…** (Ctrl+Shift+S) yeni bir adla kaydeder.

Üst çubuk dosya adını gösterir; ardından gelen `•` kaydedilmemiş değişiklik olduğunu gösterir.

Kaydetmenin nasıl çalıştığı tarayıcınıza bağlıdır:

- **Chrome** ve **Edge**'de ilk seferde nereye kaydedeceğinizi seçersiniz (`.kare` ya da `.json`
  olarak); sonra Ctrl+S, sayfayı yeniden yükledikten ya da kare'yi yeniden açtıktan sonra da
  aynı dosyanın üstüne kaydeder (tarayıcı, kare'nin o dosyaya kaydetmesine izin vermeniz için
  bir kez sorabilir).
- Öteki tarayıcılarda kaydetme her seferinde projenin adını taşıyan yeni bir `.kare` dosyası
  indirir. Orada bir `.json` dosyası almak için **Export…**'u kullanıp **Project (.json)**'u
  seçin.
- **Masaüstü uygulamasında** (Windows, macOS, Linux) açma, kaydetme ve dışa aktarma sistemin
  kendi dosya pencerelerini kullanır. Ctrl+S, kare'yi kapatana kadar aynı dosyanın üstüne
  kaydeder; yeniden açtıktan sonra ilk kaydetme yeri yine sorar.

Önceki bütün kare sürümlerinin dosyaları açılır ve kendiliğinden güncellenir. Bir dosya
bozuksa kare bozuk bir proje açmak yerine dosyada neyin yanlış olduğunu söyler.

## SVG içe aktarma

**File → Import SVG…**, Illustrator, Inkscape, Affinity ya da başka herhangi bir programdan bir
vektör çizimi projeye düzenlenebilir şekiller olarak getirir.

- Çizim etkin katmanın üstüne, dosyanın adını taşıyan bir grup olarak gelir. SVG'nin her üst
  düzey grubu (Inkscape'te her katman) bu grubun içinde kendi vektör katmanı olur; böylece bir
  karakterin parçaları kemiklere bağlanabilir ya da ayrı ayrı canlandırılabilir. Grupların
  dışındaki şekiller "Shapes" katmanlarına gider.
- Sayfadan büyük bir çizim sığacak biçimde küçültülür; sayfada ortalanır.
- Yollar, dikdörtgenler (yuvarlatılmış olanlar da), daireler, elipsler, çizgiler, kırık
  çizgiler ve çokgenler düzenlenebilir noktalı şekiller olur. Dolgu ve çizgi renkleri, çizgi
  kalınlığı, dolgu kuralı, dönüşümler ve doğrusal ve dairesel gradyanlar korunur; `<style>`
  sınıflarındaki stiller de çalışır.
- İçe aktarılmayanlar (kare size söyler): metin (önce yola çevirin), gömülü görüntüler, yeniden
  kullanılan öğeler (`<use>`), kırpma yolları ve maskeler ve tek tek şekillerin saydamlığı.
- İçe aktarma tek bir geri alma adımıdır.

## PSD içe aktarma

<img src="../images/psd-import.png" alt="Import PSD penceresi" width="440">

**File → Import PSD…** bir Photoshop dosyasını katmanlarıyla getirir; böylece Photoshop'ta (ya
da Krita, Procreate, GIMP… ile .psd olarak kaydedilmiş) boyanmış bir karakter kare'de
iskeletlendirilebilir.

- Hiçbir şey değişmeden önce bir pencere kare'nin ne ekleyeceğini gösterir (resimler,
  kemikler, switch katmanları…). **Skip hidden layers** gizli katman ve grupları dışarıda
  bırakır.
- Her resim katmanı yerinde bir görüntü katmanı olur; Photoshop grupları grup olur. Hepsi etkin
  katmanın üstüne, dosyanın adını taşıyan bir grup içinde (dosyada `[bone]` etiketi varsa bir
  kemik katmanında, aşağıya bakın), sayfaya sığdırılmış ve ortalanmış olarak gelir.
- Korunanlar: katman adları, sıra, konum, opaklık, gizli katmanlar ve kare'de olan karışım
  kipleri (Multiply, Screen, Overlay, Darken, Lighten, Linear Dodge → Add). Öteki karışım
  kipleri Normal olur.
- Metin katmanları resim olarak gelir. Ayar ve dolgu katmanları, katman maskeleri, kırpma
  maskeleri ve katman stilleri (gölgeler, çizgiler) içe aktarılmaz; kare size söyler.
- İçe aktarma tek bir geri alma adımıdır.

### Katman etiketleriyle karakter iskeletlendirme

<img src="../images/psd-rig.png" alt="Kolunda iki kemik olan, kemik katmanı olarak içe aktarılmış etiketli bir PSD" width="1324">

Photoshop'ta katman ve grup adlarına köşeli parantez içinde etiketler yazın; kare içe aktarırken
iskeleti kurar. Etiketler adlardan silinir.

| Etiket     | Nerede            | Ne yapar                                                                                                                                                          |
| ---------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[bone]`   | grup ya da katman | Onun için bir kemik kurar ve resimlerini o kemiğe bağlar. Başka bir `[bone]` grubunun içindeki `[bone]` grubu çocuk kemik olur; böylece gruplar zincir oluşturur. |
| `[origin]` | küçük bir katman  | Bir `[bone]` grubunun içinde: kemiğin başladığı yer (omuz ya da dirsek gibi eklem). Kemik grubun çiziminin ortasına doğru uzanır. İçe aktarılmaz.                 |
| `[flex]`   | grup ya da katman | Resimleri tek bir kemiği izlemek yerine kemiklerle bükülür (**Flexible (bends)**). Üstünde bir `[bone]` olmalıdır.                                                |
| `[switch]` | grup              | Switch katmanı olur: ağız şekilleri, el pozları. Önce en üstteki katman görünür.                                                                                  |
| `[merge]`  | grup              | Katmanları tek bir resimde birleşir.                                                                                                                              |
| `[mask]`   | grup              | En alttaki katmanı üstündekileri maskeler (gözün beyazı ve göz bebeği gibi).                                                                                      |
| `[ignore]` | grup ya da katman | İçe aktarılmaz: eskizler, notlar, kılavuzlar.                                                                                                                     |

Örneğin Photoshop'ta bir kol:

```
Arm [bone]
├─ shoulder [origin]      (omuz ekleminde bir nokta)
├─ Upper arm [flex]
└─ Forearm [bone]
   ├─ elbow [origin]      (dirsekte bir nokta)
   └─ Forearm
```

Bu iki kemik kurar: omuz → dirsek ve dirsek → el. Üst kol iki kemikle birlikte bükülür, ön kol
kendi kemiğiyle döner.

- `[origin]` yoksa kemik çiziminin ortasından başlar ve uzun kenarı boyunca uzanır.
- Bir kemik tam istediğiniz yerde değilse onu 0. karede (kurulum pozu) **Manipulate Bones** ile
  taşıyın: resimler oldukları yerde kalır. Sonra sonraki karelerde poz verin.
- Dosyada `[bone]` etiketi yoksa eskisi gibi bir grup olarak içe aktarılır.
- Her vücut parçasını kendi katmanına (ya da `[merge]` grubuna) koyun; böylece her parça kendi
  kemiğini izleyebilir.

### Düzenlenmiş bir PSD'den güncelleme

İskeletlendirip canlandırdıktan sonra çizimi Photoshop'ta mı değiştirdiniz? **File → Reimport
PSD…** değişiklikleri çalışmanızı kaybetmeden getirir.

1. İçe aktarılmış grubu (dosyanın adını taşıyanı) ya da içindeki herhangi bir katmanı seçin.
2. **File → Reimport PSD…**'yi seçip düzenlenmiş PSD dosyasını seçin.
3. Pencere neyin değişeceğini listeler: güncellenen resimler, eklenen katmanlar ve artık dosyada
   olmayan katmanlar. **Update**'e tıklayın.

- Katmanlar adlarına ve bulundukları gruba göre eşleşir. Eşleşen bir resim yeni piksellerini,
  boyutunu ve yerini dosyadan alır; kemikleri, bağları, anahtarları ve efektleri kalır.
- Yeni katmanlar kendi gruplarına eklenir. Dosyada etiket varsa yeni katman aynı adlı kemiğe
  bağlanır.
- Artık dosyada olmayan katmanlar **silinmez**; kare onları listeler, isterseniz kendiniz
  silersiniz.
- Photoshop'ta bir katmanı yeniden adlandırmak onu yeni bir katman yapar (eskisi de "artık
  dosyada yok" olur).
- Güncellemenin tamamı tek bir geri alma adımıdır.

## Resim dizisi içe aktarma

Başka yerde (kâğıtta, başka bir programda) yapılmış kaba bir animasyonu temize çekmek için
karelerini tek bir katman olarak getirip üzerinden çizin.

1. **File → Import Image Sequence…** komutunu seçin ve bütün kareleri birlikte seçin (PNG ya da
   JPG). Adlarındaki numaralara göre sıralanırlar (`walk_2`, `walk_10`'dan önce gelir).
2. Pencerede **Start at frame** (başta geçerli kare), her resmin kaç kare kalacağı (**Each
   image**: 1 = birerli, 2 = ikişerli…) ve **Reference only** seçeneğini ayarlayın.
3. **Import**, dosyaların adını taşıyan, her resim için bir çizimi olan tek bir raster katmanı
   ekler. Dizi belgeden uzunsa belge uzar.

**Reference only** onu kılavuz katmanı yapar: çalışırken soluk görünür, hiç dışa aktarılmaz.
Üstüne bir katman ekleyip temiz çizgileri orada çizin; soğan kabuğu, **Shift+,** ve **Shift+.**
kaba çizimler arasında da çalışır. Zamanlamayı değiştirmek için zaman çizelgesinde katmanın
satırındaki anahtarları taşıyın. İlk resimden farklı boyuttaki resimler onun boyutuna sığdırılır.

## Video içe aktarma

Canlı çekimin üzerinden çizmek (rotoskop) ya da bir referans klibi incelemek için bir videonun
karelerini aynı biçimde getirin.

1. **File → Import Video…** (Video İçe Aktar) komutunu seçin ve tarayıcının oynatabildiği bir
   video seçin: MP4 (H.264) ya da WebM, ekran kayıtları dahil.
2. Pencerede kullanılacak bölümü (**From** ve **To**, saniye), her kareyi mi yoksa iki, üç ya da
   dört karede birini mi alacağınızı (**Take**; her biri o kadar kare kalır: ikişerli, üçerli…),
   **Start at frame**, **Half size** (daha küçük dosya, daha hızlı içe aktarma) ve **Reference
   only** seçeneklerini ayarlayın. Kareler belgenin kare hızında alınır.
3. **Import**, dosyanın adını taşıyan, her kare için bir çizimi olan tek bir raster katmanı
   ekler.

Bundan sonra içe aktarılmış bir resim dizisi gibi çalışır. Dosya küçük kalsın diye kareler JPEG
olarak saklanır; bir seferde en çok 1000 kare alınır (uzun bir klibi parça parça alın). Video
okunamazsa MP4'e (H.264) çevirin ya da resim dizisi olarak dışa aktarın.

## Dışa aktarma

<img src="../images/export.png" alt="Export penceresi" width="440">

**File → Export…** (Ctrl+E) seçin ve bir biçim seçin:

| Biçim                             | Sonuç                                                                |
| --------------------------------- | -------------------------------------------------------------------- |
| **Video (MP4, H.264)**            | Bir video dosyası; projede ses varsa sesli.                          |
| **Video (WebM)**                  | Bir video dosyası; projede ses varsa sesli.                          |
| **GIF**                           | Hareketli bir GIF, sessiz.                                           |
| **PNG sequence (.zip)**           | Bir zip içinde her kare için bir PNG; arka plan saydam olabilir.     |
| **Web page (.html, with player)** | Animasyonu ve bir oynatıcıyı içeren tek dosya; her tarayıcıda oynar. |
| **Lottie (.json)**                | Lottie animasyonları oynatan web ve mobil uygulamalar için.          |
| **Project (.json)**               | Projenin `.json` dosyası hali.                                       |

1. Bir biçim seçin.
2. Görüntü ve video için bir **Size** seçin: doküman boyutunun %100'ü, %50'si ya da %25'i.
   Pencere ortaya çıkacak boyutu, kare sayısını ve uzunluğu gösterir. Projede
   [katman düzenleri](layers.md#katman-düzenleri-layer-comps) varsa **Layers** hangi
   katmanların çizileceğini seçer: görünen katmanlar ya da bir düzenin katmanları (adı dosya
   adına eklenir). İki ya da daha çok düzen varsa **Each comp (one file each)** bunları her
   düzen için bir dosya olmak üzere art arda dışa aktarır. Bir karakterin
   [kostümleri](switch-and-audio.md#kostümler-skins) varsa **Skins** onu seçtiğiniz kostümle
   çizer (kostümün adı dosya adına eklenir) ya da **Each skin (one file each)** her kostüm için
   bir dosya dışa aktarır. Projede birden çok
   [sahne](animation.md#sahneler) varsa **Scenes**, **This scene** (bu sahne) ya da **All
   scenes (one file)** (bütün sahneler tek dosyada) seçer: her sahne sırayla tek bir PNG
   dizisinde, GIF'te ya da videoda, her sahnenin sesi kendi yerinde (dosya adı `-all-scenes`
   ile biter).
3. **Frames**: **All** (hepsi) ya da animasyonun yalnızca bir kısmını dışa aktarmak için
   **From** ve **To** ile (ikisi de dahil, 0'dan sayılarak) **Range**. Video bu durumda
   **From**'dan, o andaki sesle başlar; PNG dosyaları kare numaralarını korur
   (`kare_0010.png`…) ve dosya adı hangi kareleri içerdiğini söyler (`…-frames-10-49`).
4. **Export**'a tıklayın. Bir ilerleme çubuğu kareleri (ve her düzeni dışa aktarırken hangi
   düzende olduğunu) gösterir; **Cancel** dışa aktarmayı durdurur.
5. Dosyalar bitince indirilir. Tarayıcınız kare'nin birden çok dosya indirip
   indiremeyeceğini bir kez sorabilir.

Notlar:

- Video biçimleri video kodlayabilen bir tarayıcı gerektirir. Sizinki kodlayamıyorsa "not
  available in this browser" olarak işaretlenirler.
- Tarayıcı ses kodlayamıyorsa video sessiz dışa aktarılır ve kare bunu size söyler.
- GIF kare gecikmeleri 10 ms'lik adımlar kullanır; bu yüzden hız projenin FPS'inden biraz
  farklı olabilir.
- **Web page:** animasyonu, sesini ve küçük bir oynatıcıyı (oynat/duraklat, kare kaydırıcısı,
  duraklatmak için tıklama) içeren tek bir `.html` dosyası. Çift tıklayarak açın, birine
  gönderin ya da herhangi bir web sitesine yükleyin: sunucu ya da internet bağlantısı
  gerekmez. Her zaman animasyonun tamamını tutar; **Layers** yine bir düzen seçebilir.
  Tarayıcı sesi ancak oynatıcıya tıklandıktan sonra başlatır.
- **Lottie:** Lottie oynatıcı kullanan uygulamalar ve web siteleri için bir `.json` dosyası.
  Hareket "pişirilir": her kare, kemikler, warp'lar, kamera ve derinlik uygulandıktan sonra
  her şeklin nerede olduğunu saklar; böylece kare'deki ile aynı görünür. Yalnızca vektör
  katmanlar girer (dolgu ve çizgi renkleri, çizgi kalınlığı ve opaklığıyla); görüntüler, metin,
  gradyan ve doku dolguları, fırçalar, efektler ve maskeler dışarıda kalır ve kare dışarıda
  kalanları listeler. Lottie'de ses yoktur. Uzun ya da ayrıntılı animasyonlar büyük dosyalar
  oluşturur.
- Sayfa boyutu, kare hızı ve uzunluk **File → Document Settings…**'den gelir.

### Oyunlar için sprite sheet

**Sprite sheet for games (.png + .json)** bütün kareleri aralarında biraz boşlukla bir ızgara
hâlinde tek bir PNG'ye koyar ve yanına Aseprite'ın kullandığı biçimde, Phaser, Godot, Unity ve
Defold içe aktarıcılarının okuduğu bir .json yazar. İkisi tek bir .zip içinde gelir.

- Zemin saydamdır ve boyut %50'den başlar; bir sayfa en çok 8192 × 8192 piksel olabilir, bu
  yüzden uzun animasyonlarda daha küçük bir boyut ya da bir kare aralığı seçin.
- **Clip start** olarak ayarlanan işaretçiler animasyonlar olur (`frameTags`); döngüsüz klip
  bir kez oynar. **Olaylar** ile her klibin döngüsü ve sonraki klibi `meta.kare` altındadır
  (`clips`, `events`, `fps`); başka okuyucular bunları yok sayar. Bkz.
  [İşaretçiler](animation.md#işaretçiler).
- .json'daki kare numaraları sayfadaki ilk kareden sayılır; kare aralığı seçildiğinde klipler ve
  olaylar buna göre kaydırılır.
- **Skins** ve **Layers** (düzenler) öteki biçimlerdeki gibi çalışır: her kostüm için bir sayfa
  dışa aktarabilirsiniz.

## Önizleme ve oynatıcı

**File → Preview** animasyonunuzu editör olmadan, yeni bir sekmede kare oynatıcısında açar.
Birkaç sahnesi olan bir projede oynatıcı ve dışa aktarılan web sayfaları bütün sahneleri tek bir
film olarak, her sahne kendi sesiyle art arda oynatır; sayaç sahnenin adını gösterir. Oynatmak
ve duraklatmak için resme tıklayın ya da Space veya Enter'a basın; ileri geri sarmak için
kaydırıcıyı sürükleyin. Oynatmak için oynatıcıya bir `.kare` ya da `.json` dosyası da
bırakabilirsiniz.

Tarayıcılar tıklama olmadan ses başlatmaz; bu yüzden oynatıcı sessiz başlar; sesi duymak için
oynata basın.

Oynatıcı başka bir web sayfasına bir `iframe` ile gömülebilir. `src`'yi proje dosyanıza
yönlendirin:

```html
<iframe src="https://<siteniz>/player.html?src=animation.kare" width="640" height="400"></iframe>
```

## kare'yi uygulama olarak yükleme

**Chrome** ya da **Edge**'de kare'yi kendi penceresinde çalışacak ve çevrimdışı da çalışacak
biçimde yükleyebilirsiniz.

1. Kararlı sürümü `pnpm app` ile başlatın (bkz. ana [README](../../../README.md)) ve
   http://localhost:4173 adresini açın.
2. Adres çubuğundaki **Install** simgesine tıklayın.
3. Yüklenen kare kendi penceresinde açılır. Bir `.kare` dosyasına çift tıklamak onu kare'de açar
   ve sunucu kapalıyken de çalışmaya devam eder.
