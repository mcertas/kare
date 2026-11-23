# Aksiyonlar ve kadranlar

**Aksiyon**, bir kemiği döndürerek oynatılan kısa bir poz animasyonudur; göz kırpma, gülümseme
ya da kafa çevirme gibi. O kemik aksiyonun **akıllı kemiğidir** (smart bone), onu döndüren
kaydırıcı da bir **kadrandır** (dial). Bu, Moho'daki akıllı kemiklerle aynı fikirdir.

Kullanımını görmek için **Help → Open Example: Head Turn**'ü açın: tek bir kadran, yani "Head
Turn" kemiği, iki aksiyonu yönetir (0°'den 45°'ye **Turn Right** ve 0°'den −45°'ye **Turn
Left**); böylece tek bir kaydırıcı yüzü sola, ortaya ve sağa çevirir.

## Bir aksiyon nasıl oynar

- Akıllı kemiğin açısı aksiyonun bir karesini seçer. Kemiği **From°** açısından **To°** açısına
  döndürmek aksiyonu 0. karesinden son karesine kadar oynatır.
- Bir aksiyonun 0. karesi dinlenme pozudur ve değiştirilemez. Aksiyon, seçilen kareyle 0. kare
  arasındaki farkı ana animasyonun üstüne ekler.
- Bir aksiyon kemikleri, şekil noktalarını, katman özelliklerini ve warp ızgarası noktalarını
  değiştirebilir. Birkaç aksiyon aynı anda çalışabilir; değişiklikleri toplanır.
- Oynatıcı ve dışa aktarılan videolar da aksiyonları oynatır.

## Aksiyon yapma

1. Bir kemik katmanında kadran olarak kullanılacak bir kemik çizin. Onu aradan uzak tutun ve
   hiçbir çizimi ona bağlamayın; böylece onu döndürmek kendi başına bir şey oynatmaz.
2. O kemiği **Manipulate Bones** (M) ile seçin.
3. **Animation → Actions…**'ı açın ve **New action**'a tıklayın. Seçili kemik onun akıllı
   kemiği olur ve düzenleme hemen başlar. Tuvalin üstü hangi aksiyonu düzenlediğinizi söyler.
   (Hiçbir kemik seçili değilse sonradan **Smart bone** altında birini seçin.)
4. Şimdi aksiyonun 1. karesindesiniz. Son karesine gidin (Actions panelindeki **Length** ile
   belirlenir) ve pozu yapın: kemikleri döndürün, noktaları taşıyın, warp ızgarasını oynatın.
   Anahtarlar ana animasyona değil, aksiyona yazılır.
5. İsterseniz başka karelere ara anahtarlar ekleyin. Siz düzenlerken zaman çizelgesi, eğri
   düzenleyici ve **Duration** alanı aksiyon üzerinde çalışır (Duration aksiyonun uzunluğunu
   değiştirir). Ses ve işaretçiler gösterilmez.
6. Ana animasyona dönmek için Actions panelinde **Done**'a tıklayın.

## Kadranı kullanma

Projede akıllı kemikler varsa her biri için bir kaydırıcıyla bir **Dials** bölümü görünür.
Bölüm kemiğin geçerli açısını gösterir.

<img src="../images/actions.png" alt="Head Turn örneği: Actions paneli ve kadran" width="1400">

1. Ana zaman çizelgesinde pozun olması gereken kareye gidin.
2. Kadranın kaydırıcısını sürükleyin. Kemiğin açısı bu kareye yazılır (kendiliğinden oluşan
   bir anahtar) ve aksiyon oynar.
3. Pozu zaman içinde canlandırmak için başka karelerde tekrarlayın.

Kaydırıcıyı sürüklemek, akıllı kemiği tuvalde **Manipulate Bones** ile döndürmekle aynıdır.

## Aksiyon ayarları

Ayarlarını görmek için listede bir aksiyona tıklayın:

- **Smart bone**: açısı aksiyonu oynatan kemik (ya da **None**).
- **Angle** **From°** / **To°**: aksiyonu baştan sona oynatan açı aralığı. Yeni bir aksiyon
  kemiğin geçerli açısından başlar ve 90°'yi kapsar.
- **Length** (**Frames**): aksiyonun son karesi.

Yeniden adlandırmak için aksiyonun adına çift tıklayın. **Edit** / **Done** düzenlemeye girer ve
çıkar, × aksiyonu siler.

## Zaman çizelgesinde aksiyonlar

Bir aksiyon akıllı kemik olmadan doğrudan zaman çizelgesinden de oynatılabilir: bir el
sallama, göz kırpma ya da adımı bir kez yapın ve nerede gerekiyorsa oraya koyun. Aksiyonu
listede seçin (düzenlerken değil), başlaması gereken kareye gidin ve tıklayın:

- **Insert clip**: aksiyon zaman çizelgesinin **Clips** satırında bir klip olur (başından sonuna
  yeşil bir çubuk). Akıllı kemik aksiyonu gibi klip de aksiyonun değişikliğini animasyonun
  üstüne ekler. Bağlı kalır: aksiyonu sonradan düzenlerseniz onun her klibi değişir. Seçmek ve
  başına gitmek için bir klibe tıklayın; taşımak için sürükleyin. Bir klip seçiliyken zaman
  çizelgesi **Repeat** (art arda kaç kez oynadığı), **Speed %** ve **Remove clip**'i gösterir
  (ya da Delete'e basın). Kesintisiz bir döngü için aksiyonu ilk pozunda bitirin.
- **Insert copy**: aksiyonun anahtarları geçerli karede animasyona kopyalanır. Tek tek
  düzenleyebileceğiniz normal anahtarlar olurlar; aksiyon değişince değişmezler.

Klipler oynatıcıda ve dışa aktarımlarda oynar. Bir aksiyonu silmek kliplerini de siler.

## İpuçları

- İki yöne giden bir poz için (sola ve sağa bakma), Head Turn örneğindeki gibi aynı akıllı
  kemikte zıt aralıklı iki aksiyon yapın.
- Düzenlerken bir poz görünmüyorsa 0. karede olmadığınızı kontrol edin: bir aksiyonun 0.
  karesi her zaman dinlenme pozudur.
