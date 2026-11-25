# kare kullanım kılavuzu

kare, tarayıcıda çalışan 2B vektör ve kemik animasyon programıdır. Noktalar ve eğrilerle
çizer, karakterleri kemiklerle iskeletlendirir (rig), zaman çizelgesindeki anahtar karelerle
canlandırırsınız. Moho'yu biliyorsanız pek çok şey tanıdık gelecek: kare bilerek Moho gibi
davranır (kemikler için 0. kare kurulum pozudur, akıllı kemikler aksiyonları yönetir, Smart
Warp çizimleri bir ızgarayla büker).

<img src="../images/overview.png" alt="Waving Arm örneği açıkken kare penceresi" width="1400">

> Program arayüzü İngilizcedir. Bu kılavuzda menü, düğme ve araç adları ekranda göründüğü
> gibi **kalın** ve İngilizce yazılır; örneğin **File → Save** (Dosya → Kaydet).

## kare'yi başlatma

[Node.js](https://nodejs.org) 20 ya da üstünü (LTS sürümü) bir kez kurun. Sonra kare klasörünü
açın; Windows'ta **baslat.bat**, macOS'ta **baslat.command** dosyasına çift tıklayın (macOS'ta
ilk seferde: sağ tıklayıp **Open**'ı seçin). İlk başlatma birkaç dakika sürer; sonra kare
tarayıcıda açılır. Çalışırken onunla birlikte açılan küçük pencereyi açık bırakın: o pencere
kapanınca kare de kapanır.

## Sayfalar

- [Arayüz](interface.md) — üst çubuk, menüler, araç çubuğu, yan panel, zaman çizelgesi, komut
  paleti, otomatik kayıt
- [Çizim](drawing.md) — çizim araçları, noktalar ve eğriler, dolgu ve çizgi, fırçalar
- [Katmanlar](layers.md) — vektör, grup, görüntü, kemik, switch ve warp katmanları; taşıma,
  gizleme ve kilitleme
- [Animasyon](animation.md) — kareler, anahtarlar, ara değerleme, eğri düzenleyici, soğan
  kabuğu, işaretçiler
- [Kemikler](bones.md) — iskeletler, katı ve esnek bağlama, ağırlıklar, kısıtlar ve IK
- [Aksiyonlar ve kadranlar](actions.md) — akıllı bir kemiğin yönettiği kısa pozlar
- [Smart Warp](warp.md) — çizimleri ve görüntüleri ızgarayla bükmek, kafa çevirme
- [Switch katmanları ve ses](switch-and-audio.md) — kare kare çizim, ağız şekilleri, dudak
  senkronu
- [Dosyalar ve dışa aktarma](files-and-export.md) — kaydetme, otomatik kayıt, video, GIF ve
  PNG'ye aktarma, oynatıcı, kare'yi uygulama olarak yükleme
- [Sorun giderme](troubleshooting.md) — hata raporu, gizlilik, tarayıcı farkları

Kılavuzun tamamı ekran görüntüleriyle tek bir yazdırılabilir PDF olarak da var:
[kare-kullanim-kilavuzu.pdf](../../kare-kullanim-kilavuzu.pdf).

Bütün klavye kısayolları [Klavye kısayolları](shortcuts.md) sayfasında. Kısayolları **Help →
Keyboard Shortcuts…** (Ctrl+/) penceresinden değiştirebilirsiniz.

## Örnek projeler

**Help** menüsü, oynatıp inceleyebileceğiniz hazır projeleri açar:

- **Open Example: Bouncing Ball** — ezilip uzayarak (squash and stretch) zıplayan bir top;
  anahtarlar ana zaman çizelgesinde. Anahtarlara, ara değerlemeye ve **Curves** görünümüne
  ilk bakış için iyi bir başlangıç.
- **Open Example: Candle Flame** — kare kare çizilmiş, titreyen bir mum alevi: 12 çizimli bir
  switch katmanı, iki karede bir yeni çizim. Çizimlerin birbirini nasıl izlediğini görmek için
  soğan kabuğunu açın.
- **Open Example: Waving Arm** — üç kemikten oluşan, el sallayan bir kol. Çizim kemiklere
  esnek bağlı olduğu için dirsekte yumuşakça bükülür.
- **Open Example: Head Turn** — tek bir kadran, iki aksiyon ve bir warp ızgarasıyla yüzü sağa
  sola çevirir.
- **Open Example: Talking Head** — bir cümle söyleyen yüz: Mouth switch katmanında Preston
  Blair setinin 10 ağız şekli var, anahtarları **From text…** ile metinden üretilmiş.
- **Open Example: Dress Up** — üç kostümlü (skin) bir karakter: Character katmanını seçip
  **Skins** bölümünde bir kostüme tıklayınca gömlek ve şapka değişir.
- **Open Example: Cat Tail** — bir kedi koşup durur, kuyruğu kendiliğinden sallanır: üç kuyruk
  kemiğinde **Physics** açık, yalnızca iskelet katmanının anahtarları var.
- **Open Example: Camera Pan** — kamera bir manzaranın üzerinde kayar ve yakınlaşır; uzak
  tepeler ağaçlardan ve çimenden daha az hareket eder (paralaks), başlık ekranda sabit kalır.

Bir örneği açmak geçerli projenin yerini alır (kaydedilmemiş değişiklik varsa kare önce
sorar).

## 5 dakikada ilk animasyonunuz

kare'yi ilk açtığınızda kısa bir tur zıplayan bir topu adım adım gösterir. Aşağıda aynı fikir
bir kontrol listesi olarak var. Turu istediğiniz zaman **Help → Show Tour** ile yeniden
açabilirsiniz.

<img src="../images/tour.png" alt="Karşılama turu" width="1400">

1. Alttaki zaman çizelgesinde **Duration** (süre) değerini `25` yapın (0'dan 24'e kadar
   kareler; varsayılan 24 FPS'de yaklaşık bir saniye).
2. Araç çubuğunda **Ellipse** aracını (E) seçin. Shift'e basılı tutarak sayfanın üst
   kısmında sürükleyin ve bir daire çizin.
3. Tuvalin üstündeki seçenek çubuğunda **Fill** kutusuna tıklayıp bir renk seçin.
4. **Transform Layer** aracını (L) seçin. Bu araç topun bulunduğu katmanın tamamını taşır.
5. Zaman çizelgesi cetvelinde 12. kareye tıklayın, sonra topu aşağı sürükleyin. 12. karede
   kendiliğinden bir anahtar oluşur (0. kare başlangıç konumunu korur).
6. 0. karedeki anahtara tıklayıp seçin, Ctrl+C'ye basın, 24. kareye gidip Ctrl+V'ye basın. Top
      artık başladığı yerde biter.
7. Oynatmak için Space'e (ya da Enter'a) basın. Sürekli dönsün diye **Loop** düğmesini (birbirini kovalayan
   iki ok) açın.
8. Daha ağır hissettirmek için 0. karedeki anahtarı seçip **Interpolation** listesinden
   **Ease in**'i, 12. karedeki anahtarı seçip **Ease out**'u seçin. Top artık düşerken
   hızlanır, yükselirken yavaşlar.
9. Ctrl+S ile kaydedin ya da Ctrl+E ile video veya GIF olarak dışa aktarın.

Sonraki adımlar: anahtarlar ve eğriler için [Animasyon](animation.md), ardından bir karakteri
iskeletlendirmek için [Kemikler](bones.md) sayfasını okuyun.
