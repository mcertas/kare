# Arayüz

kare penceresi altı bölümden oluşur: üst çubuk, solda araç çubuğu, tuvalin üstünde seçenek
çubuğu, ortada tuval, sağda yan panel ve altta zaman çizelgesi.

## Üst çubuk

<img src="../images/menu-file.png" alt="File menüsü" width="334">

Soldan sağa:

- **Menüler**: File, Edit, Layer, Animation, View, Window ve Help.
- Ortada **proje adı**. Adı değiştirmek için tıklayın; onaylamak için Enter'a, vazgeçmek için
  Esc'ye basın.
- Kaydedilen dosyanın **dosya adı** (hiç kaydetmediyseniz "Not saved"). Ardından gelen `•`,
  son kayıttan beri değişiklik olduğunu gösterir.
- **Otomatik kayıt durumu**, örneğin "Saved in browser · 14:05".
- **Undo** (geri al) ve **Redo** (yinele) düğmeleri. Hangi işlemi geri alacaklarını ya da
  yineleyeceklerini görmek için fareyle üzerlerinde durun.

Menüler klavyeyle de kullanılır: gezinmek için ↑ ↓ ← →, seçmek için Enter, kapatmak için Esc.
Her menü satırı kendi kısayolunu gösterir.

| Menü      | İçinde neler var                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------- |
| File      | New, Open…, Save, Save As…, Document Settings…, Import SVG/PSD/Audio…, Export…, Preview                           |
| Edit      | Undo, Redo, Cut, Copy, Paste, Duplicate, Delete, Select All, Deselect                                             |
| Layer     | Blend & Effects…, Layer Time…, Follow Path…, Depth (Parallax)…, Layer Comps…                                      |
| Animation | Oynat / duraklat, kare kare ilerleme, New/Duplicate Drawing at Frame, işaretçiler, soğan kabuğu, Actions…, Poses… |
| View      | Command Palette…, Fit to Screen, açık/koyu tema, Show Performance Stats, Toggle GPU Drawing                       |
| Window    | Toggle Side Panel, Toggle Timeline, Toggle History, Toggle Library, Reset Layout                                  |
| Help      | Keyboard Shortcuts…, Show Tour, örnek projeler                                                                    |

**Document Settings…** projenin adını, genişliğini ve yüksekliğini (piksel), kare hızını ve
süresini ayarlar; projede kaç katman, şekil, nokta ve anahtar olduğunu da gösterir.

## Araç çubuğu

Araç çubuğu iki sütundur. Birbiriyle ilgili araçlar yan yana durur, gruplar arasında ince bir
çizgi vardır. Pencerenin tüm yüksekliği boyunca, zaman çizelgesinin yanından aşağı uzanır;
alçak ekranlarda (900 pikselden kısa) bütün araçlar sığsın diye düğmeleri biraz küçülür.
Aracın adını, kısayol harfini ve kısa bir ipucunu görmek için fareyle üzerinde durun.

<img src="../images/toolbar.png" alt="Araç çubuğu" width="88">

1. **Select** (V) ve **Lasso** (3); **Move** (T) ve **Rotate** (2)
2. **Add Point** (A) ve **Curve** (C); **Pencil** (P) ve **Paint Bucket** (B)
3. **Rectangle** (R) ve **Ellipse** (E); **Triangle** (Z) ve **Polygon** (Y)
4. **Transform Layer** (L) ve **Pivot** (1); **Warp Mesh** (G)
5. **Add Bone** (N) ve **Manipulate Bones** (M); **Bone Strength** (S) ve **Paint Weights**
   (W)

Her araç, kullanıldığı sayfada anlatılır: [Çizim](drawing.md), [Katmanlar](layers.md),
[Kemikler](bones.md) ve [Smart Warp](warp.md).

## Layer menüsü ve yüzen paneller

**Layer** menüsü, etkin katmanın daha az kullanılan ayarlarını yüzen panellerde açar:
**Blend & Effects…**, **Layer Time…**, **Follow Path…**, **Depth (Parallax)…** ve bütün
doküman için **Layer Comps…**. **Animation → Actions…** ve **Animation → Poses…** da
aksiyonları ve seçili kemik katmanının pozlarını aynı biçimde açar.

<img src="../images/floating-panel.png" alt="Layer menüsünden açılan Blend & Effects paneli" width="1400">

Yüzen panel siz çalışırken açık kalır: başlığından sürükleyin, × ya da Esc ile kapatın. Her
zaman etkin katmanı gösterir; başka bir katman seçip düzenlemeye devam edebilirsiniz. Paneller
koyduğunuz yeri hatırlar. Bu ayarlardan birini kullanan katmanın yanında katman listesinde
küçük bir **fx** işareti çıkar; tıklayınca o ayar açılır.

## Seçenek çubuğu

Tuvalin üstündeki çubuk etkin araca aittir. Solda aracın adını ve ayarlarını (örneğin Polygon
için **Sides**, Paint Bucket için **Close gaps**, Transform Layer için **Move**, **Scale** ve
**Angle**; bkz. [Katmanlar](layers.md#bir-katmanı-taşıma-ölçekleme-ve-döndürme)) gösterir.
Aracın nasıl kullanıldığını görmek için fareyle adının üzerinde durun. Araç etkin katmanda
çalışamıyorsa çubuk bunu turuncu renkle söyler ve neyi seçmeniz gerektiğini gösterir (örneğin bir
grubun içindeki vektör katmanlarını, her biri tek tıklamayla).

<img src="../images/options-bar.png" alt="Select aracıyla seçenek çubuğu" width="1012">

Sağdaki **Scenes** menüsü bulunduğunuz sahneyi gösterir. Başka bir sahneye geçmek ya da
sahne eklemek, yeniden adlandırmak, sıralamak ve silmek için tıklayın (bkz.
[Sahneler](animation.md#sahneler)).

## Tuval

- **Kaydırma:** farenin orta tuşuyla sürükleyin.
- **Yakınlaştırma:** fare tekerleğini çevirin; kare imlecin çevresinde yakınlaştırır.
- **Klavyeyle yakınlaştırma:** = yakınlaştırır, − uzaklaştırır (sayısal tuş takımındaki + ve −
  de); Shift+0 ya da yakınlaştırma yüzdesine tıklamak sayfayı %100 gösterir.
- **Sayfayı sığdırma:** Shift+1 (View → Fit to Screen). Yeni ya da açılan belge kendiliğinden
  sığdırılır.
- **Zaman çizelgesini boyutlandırma:** üst kenarındaki kısa çizgiyi sürükleyin. **Curves**'e
  geçince eğrilere az yer kalıyorsa zaman çizelgesi kendiliğinden uzar.
- **Görünümü döndürme:** Shift+4 ve Shift+6 sola ve sağa 15° çevirir; Shift ile farenin orta
  tuşuyla sürükleyerek de döndürebilirsiniz. Shift+5 (ya da yakınlaştırmanın yanında görünen açı)
  geri düzeltir. Döndürmek yalnızca sayfaya bakışınızı değiştirir, masadaki kâğıdı çevirmek gibi:
  çizim ve dışa aktarılan animasyon dönmez. Rectangle, Ellipse ve diğer şekil araçları yine
  sayfanın kenarlarını izler; döndürülmüş sayfada onlar da dönük çıkar.

Dokunmatik ekranda (tablet, dokunmatik dizüstü):

- **Tek parmak**, fare gibi etkin araçla çizer.
- **İki parmak:** sürükleyerek kaydırın, açıp kapatarak yakınlaştırın, çevirerek görünümü
  döndürün. Yakınlaştırırken sayfa kazara dönmesin diye döndürme biraz çevirdikten sonra başlar;
  0°, 90°, 180° ve 270°'de yerine oturur. İlk parmağın başlattığı çizim ikinci parmak değince
  iptal edilir.
- **İki parmakla dokunmak** geri alır, **üç parmakla dokunmak** yineler.
- Kalem bir kez kullanıldıktan sonra parmaklar artık çizmez: tek parmak da kaydırır; böylece
  çizerken elinizi ekrana koyabilirsiniz (bkz. [Kalemle çizim](drawing.md#kalemle-çizim)).

O anda önemli olan iletiler tuvalin üstünde görünür; örneğin bir iskeletin 0. karesindeyken
(kurulum pozu) ya da bir aksiyonu düzenlerken.

## Tablet düzeni

Tablette kare, ekranın çoğunu tuvale bırakan bir düzene geçer (**View → Toggle Tablet Layout**
her cihazda bu düzeni açar ya da kapatır):

- Tuvalin kenarındaki **şerit**, yukarıdan aşağıya şunları tutar: **etkin araç** (dokunup büyük bir
  ızgaradan başka bir araç seçin), **çizgi kalınlığı** kaydırıcısı (kalınlaştırmak için yukarı
  sürükleyin), **+** ve **−** (fırça ve silgi boyu; Pencil gibi araçlarda çizgi kalınlığı), **Undo** ve **Redo**.
- Tuvalin üstündeki **seçenek çubuğu** kalır: etkin aracın ayarları, renkler ve kalınlık. Sağ
  ucunda, **Scenes** menüsünün yanındaki **Layers** düğmesi (üst üste iki kare) katman listesini ve
  katman ayarlarını tuvalin üstünde çekmece olarak açar; kapatmak için yeniden dokunun.
- **Zaman çizelgesi** yalnızca düğmelerini ve kare cetvelini gösterir; sağ ucundaki ok katmanlar ve
  anahtarlarla tam zaman çizelgesini açar ve yeniden kapatır.
- Düğmeler ve alanlar daha büyüktür; parmakla kolayca dokunulur.
- **View → Toggle Left-Handed Layout** şeridi sağ kenara taşır.

Cihazın ana girişi dokunmatikse kare tablet düzenini kendiliğinden seçer. View menüsündeki
seçiminiz tarayıcıda hatırlanır.

## Yan panel

Yan panel, seçtiğiniz şeye uyan bölümleri gösterir. Bir bölümü daraltmak ya da açmak için
başlığına tıklayın; kare hangi bölümleri kapattığınızı hatırlar.

<img src="../images/side-panel.png" alt="Yan panel" width="299">

| Bölüm                     | Ne zaman görünür                                           |
| ------------------------- | ---------------------------------------------------------- |
| **Layers**                | Her zaman: katman listesi                                  |
| **_ad_ settings**         | Bir katman etkinken: opaklık, kılavuz, yama, maske         |
| **Dials**                 | Projede akıllı kemik varsa (bkz. [Aksiyonlar](actions.md)) |
| **Bones · _iskelet_**     | Etkin katman bir kemik katmanının içindeyse (bağlama)      |
| **Switch · _ad_**         | Etkin katman bir switch katmanıysa ya da onun içindeyse    |
| **Warp · _ad_**           | Etkin katman bir warp katmanıysa                           |
| **Bones**                 | Etkin katman bir kemik katmanıysa                          |
| **Shape**                 | Şekiller seçiliyse: dizilim sırası, dolgu kuralı, Combine  |
| **Points · _n_ selected** | Noktalar seçiliyse: Smooth, Sharpen                        |

## Zaman çizelgesi

<img src="../images/timeline-keys.png" alt="Bouncing Ball örneğinin anahtarlarıyla zaman çizelgesi" width="1012">

Alttaki zaman çizelgesi kareleri soldan sağa, katmanları yukarıdan aşağı gösterir. Soldan
sağa denetimleri:

- Oynatma düğmeleri: başa git (Home), önceki kare (,), oynat / duraklat (Space ya da Enter), sonraki kare
  (.), sona git (End) ve **Loop** (birbirini kovalayan iki ok).
- Soğan düğmesi: soğan kabuğu (Shift+O). Açıkken yanındaki **±2 ▾** düğmesi soğan kabuğu
  ayarlarını açar. Yanlarındaki iki yaprak düğmesi çizimler arasında gidip gelir.
- **Keys** / **Curves**: anahtar satırlarıyla eğri düzenleyici arasında geçiş.
- Kare göstergesi: geçerli kare / son kare ve saniye cinsinden zaman.
- **◆ Add key**, **Delete key**, **Ripple**, **Scale %** ve seçili ara değerleme türünün
  ayarları. Ara değerleme türü bir anahtara sağ tıklayarak seçilir.
- **Duration** (kare sayısı olarak süre). Kare hızı **File → Document Settings** içindedir.

Denetimlerin altında kare cetveli (kare değiştirmek için tıklayın ya da sürükleyin; satırlarda
sürüklemek ise seçim kutusu çizer),
**Markers** satırı, her ses kanalı için bir satır ve katman ağacı bulunur. Bunların hepsi
[Animasyon](animation.md) sayfasında anlatılır.

## Komut paleti

Bütün komutları adıyla aramak için **Ctrl+Space**'e basın. Birkaç harf yazın, ↑ ↓ ile gezinin,
komutu çalıştırmak için Enter'a, paleti kapatmak için Esc'ye basın.

<img src="../images/command-palette.png" alt="Komut paleti" width="584">

## Klavye kısayolları

**Help → Keyboard Shortcuts…** (Ctrl+/) bütün komutları kategorilere göre listeler. Bir
komutun kısayolunu değiştirmek için **Change**'e tıklayıp yeni tuşlara basın; kare çakışmaları
size bildirir. Tek bir kısayolu ya da hepsini varsayılana döndürebilirsiniz. Varsayılan
kısayollar [Klavye kısayolları](shortcuts.md) sayfasında listelenir.

<img src="../images/shortcuts.png" alt="Keyboard Shortcuts penceresi" width="560">

## Geçmiş

**Window → Toggle History** (Ctrl+H) yaptığınız her şeyi ve yineleyebileceğiniz her şeyi
gösterir. Bir satıra tıklayınca o adımın hemen sonrasına dönersiniz; **Start**, projenin hiç
değişmemiş halidir.

## Kütüphane

**Window → Toggle Library**, yan panelin altında içerik kütüphanesini gösterir. Kütüphane
karakterleri, sahne eşyalarını ve başka katmanları **bütün projelerinizde** kullanmak için
saklar (projelerden ayrı olarak bu tarayıcıda tutulur).

- **Add layer** etkin katmanı içindeki her şeyle kaydeder: alt katmanları, animasyonu,
  kullandığı fırçalar ve dokular, onu hareket ettiren aksiyonlar (bir karakterin akıllı
  kemikleri çalışmaya devam eder). Her öğe 0. karesinin küçük bir resmini gösterir.
- Etkin katmanın üstüne bir kopya eklemek için öğenin resmine tıklayın. Ekleme tek bir geri
  alma adımıdır.
- Yeniden adlandırmak için ada çift tıklayın; ⤓ öğeyi `.karelib` dosyası olarak dışa aktarır,
  × siler.
- **Import…** bir `.karelib` dosyasındaki öğeleri ya da bir `.kare` projesinin her üst
  katmanını ayrı öğeler olarak ekler. Kütüphanenizi başka bir bilgisayara taşımak ya da
  paylaşmak için `.karelib` dosyalarını kullanın.

Kütüphane tarayıcının deposunda durur: sitenin verilerini temizlemek onu boşaltır, bu yüzden
saklamak istediğiniz öğeleri dışa aktarın.

## Yerleşim ve tema

- Boyutunu değiştirmek için yan panelin ya da zaman çizelgesinin kenarını sürükleyin (ya da
  kenara odaklanıp ok tuşlarını kullanın).
- **Window** menüsünden gizleyin ya da gösterin. **Window → Reset Layout** varsayılan
  yerleşimi geri getirir.
- kare sisteminizin açık ya da koyu tema tercihini izler. **View → Toggle Light/Dark Theme**
  temayı değiştirir; **View → Use System Theme** yeniden sistemi izler.

## Otomatik kayıt

kare çalışmanızı sürekli tarayıcıya kaydeder; sekmeyi kapatsanız ya da tarayıcı çökse bile
hiçbir şey kaybolmaz: kare'yi bir sonraki açışınızda çalışmanız yerindedir. Bu, dosyaya
kaydetmekle aynı şey değildir; bkz. [Dosyalar ve dışa aktarma](files-and-export.md).
