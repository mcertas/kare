# Sorun giderme

## "Something went wrong"

kare beklenmeyen bir hatayla karşılaşırsa boş bir sayfa yerine **Something went wrong** (bir
şeyler ters gitti) penceresini gösterir.

- **Copy error report** panoya kısa bir rapor kopyalar: kare sürümü, tarayıcınız, saat ve
  hatanın kendisi. Çiziminiz asla rapora girmez.
- **Continue** pencereyi kapatır ve arayüz hâlâ çalışıyorsa çalışmayı sürdürmenizi sağlar.
  Projenizi kısa süre içinde kaydedin.
- **Reload** kare'yi yeniden yükler. Otomatik kaydedilen çalışmanız geri gelir.

Hiçbir şey hiçbir yere gönderilmez. Sorunu bildirmek isterseniz raporu hata bildiriminize
kendiniz yapıştırın. kare'nin neyi sakladığını ve neyi saklamadığını
[PRIVACY.md](../../../PRIVACY.md) anlatır.

## Sık sorulan sorular

**Kemikleri oynatmak çizimime hiçbir şey yapmıyor.** Büyük olasılıkla 0. karedesiniz, yani
kurulum pozunda (Moho'daki gibi). 1. kareye ya da daha sonrasına gidin. Çizim katmanının kemik
katmanının içinde olduğunu ve **Bones · _iskelet_** bölümünde bağlı olduğunu da kontrol edin.
Bkz. [Kemikler](bones.md).

**Bir araç tuvalde hiçbir şey yapmıyor.** Çizim araçları yalnızca vektör katmanlarında çalışır;
başka türde bir katman etkinken seçenek çubuğu bunu söyler. Bir katmanın tamamını taşımak için
**Transform Layer**'ı (L) kullanın. Katmanın (ya da grubunun) gizli ya da kilitli olmadığını da
kontrol edin.

**Aksiyonumun pozu değişmiyor.** Bir aksiyonun 0. karesi dinlenme pozudur ve kilitlidir.
Düzenlerken 1. kareye ya da daha sonrasına gidin. Bkz. [Aksiyonlar ve kadranlar](actions.md).

**Üst çubuk "Couldn't save to the browser" diyor.** Otomatik kayıt başarısız oldu; örneğin
tarayıcının deposu dolu ya da engelli (bazı gizli pencereler bunu yapar). Güvende olmak için
projenizi Ctrl+S ile bir dosyaya kaydedin.

**"This file was saved with a newer version of kare".** Dosya, bu sürümün tanımadığı
özellikler kullanıyor. Daha yeni bir kare ile açın.

**Oynatıcıda ses yok.** Tarayıcılar siz tıklayana kadar ses çalmaz. Oynat düğmesine bir kez
basın.

**Bir kısayol çalışmıyor.** Değiştirilmiş olabilir. Bir kısayolu ya da hepsini
sıfırlayabileceğiniz **Help → Keyboard Shortcuts…** (Ctrl+/) penceresine bakın. Tuşlar
konumlarına göre tanınır; bu yüzden harf kısayolları her klavye düzeninde
çalışır.

**"The file is too large to open" (Dosya açılamayacak kadar büyük).** kare 512 MB'den büyük
proje dosyalarını, açılınca 1 GB'ı aşan paketleri ve 100 milyon pikselden (10 000 × 10 000) büyük
PSD dosyalarını açmaz; böylece bozuk ya da kötü niyetli bir dosya sekmeyi kilitleyemez. Gerçek
projeler bunun çok altındadır; çok uzun bir animasyonu sahnelere ya da ayrı dosyalara bölün.

**Panellerin boyutunu değiştirdikten sonra her şey bozuk görünüyor.** **Window → Reset Layout**
varsayılan yerleşimi geri getirir.

## Tarayıcı farkları

kare güncel masaüstü tarayıcılarında çalışır, ama bazı özellikler tarayıcının sunduklarına
bağlıdır:

- **Aynı dosyanın üstüne kaydetme** (Ctrl+S) ve **kare'yi uygulama olarak yükleme** Chrome ve
  Edge'de çalışır. Öteki tarayıcılar her kayıtta yeni bir dosya indirir.
- **Video dışa aktarma** (MP4, WebM) video kodlayabilen bir tarayıcı gerektirir; sizinki
  kodlayamıyorsa bu biçimler "not available in this browser" olarak işaretlenir. GIF ve PNG
  dışa aktarma her yerde çalışır.
- **Dışa aktarılan videolarda ses** de tarayıcıya bağlıdır; ses kodlayamıyorsa video sessiz
  dışa aktarılır ve kare bunu size söyler.
- **Otomatik kayıt** tarayıcıya ve kullandığınız adrese aittir. Başka bir tarayıcının ya da
  yüklenmiş uygulamanın kendine ayrı bir otomatik kaydı vardır.

Tarayıcı başına ayrıntılar için bkz. [Tarayıcı desteği](../../browser-support.md) (İngilizce).
