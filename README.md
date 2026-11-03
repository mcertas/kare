# kare

Tarayıcıda çalışan 2D vektör ve kemik animasyon programı. Geliştirme planı için
[yol haritasına](animasyon-programi-yol-haritasi.md) bakın.

## Çalıştırma

Gerekenler: Node.js 20 veya üstü ve pnpm (`npm install -g pnpm@9`).

```bash
pnpm install
pnpm dev
```

Ardından http://localhost:5173 adresini açın (geliştirme sürümü; kod değişince kendiliğinden
yenilenir).

### Uygulama olarak yüklemek

```bash
pnpm app
```

Kararlı sürümü derleyip http://localhost:4173 adresinde açar. Chrome veya Edge'de adres
çubuğundaki **Yükle** simgesine basın. Yüklenen kare kendi penceresinde açılır, `.kare`
dosyalarına çift tıklayınca o dosya kare'de açılır ve sunucu kapalıyken de çalışır.
Geliştirme sürümü (5173) ile yüklü sürüm (4173) ayrı adreslerdir; tarayıcıdaki otomatik
kayıtları da ayrıdır.

## Araçlar

| Araç            | Kısayol | Kullanım                                                                |
| --------------- | ------- | ----------------------------------------------------------------------- |
| Seç             | V       | Tıkla, Shift ile ekle/çıkar, boş alanda sürükle: kutu seçim             |
| Nokta ekle      | A       | Art arda tıkla; ilk noktaya tıkla: kapat; çizgiye tıkla: araya ekle     |
| Kalem           | P       | Sürükleyerek serbest çiz; başlangıca dönersen şekil kapanır             |
| Eğri            | C       | Seçili noktanın kolunu sürükle; Alt: kolları ayır / noktadan kol çek    |
| Dikdörtgen      | R       | Sürükle; Shift: kare; Alt: merkezden                                    |
| Elips           | E       | Sürükle; Shift: daire; Alt: merkezden                                   |
| Taşı            | T       | Herhangi bir yerden sürükle: seçimi taşı                                |
| Boya kovası     | B       | İçe tıkla: dolgu; çizgiye tıkla: çizgi rengi; Alt+tıkla: renk al        |
| Katman dönüştür | L       | Sürükle: taşı; köşe: ölçekle; üst tutamaç: döndür; artı: pivot          |
| Kemik ekle      | N       | Kemik katmanında sürükle; seçili kemiğe çocuk eklenir, Esc: yeni zincir |
| Kemik oynat     | M       | Kemiğe tıkla: seç; sürükle: döndür; Alt: boy; yuvarlak uç: taşı         |

Katmanlar sağ paneldedir: ekle (vektör, grup, kemik, resim), sürükle-bırak ile sırala veya gruba taşı,
çift tıklayarak yeniden adlandır.

Delete: seçili noktaları sil · Esc: seçimi kaldır / çizimi bitir · Ctrl+A: tümünü seç ·
Ok tuşları: 1 birim kaydır (Shift ile 10)

## Kemikler

1. Layers → **+ Bone** ile kemik katmanı ekleyin, **Kemik ekle (N)** ile kemikleri çizin.
2. Çizim katmanlarını kemik katmanının içine sürükleyin.
3. Çizim katmanını seçin; sağ paneldeki **Bones** bölümünden katmanı bir kemiğe bağlayın ya da
   **Bind all points to nearest bones** ile noktaları en yakın kemiklere bağlayın.
4. Kemik katmanını seçin, **Kemik oynat (M)** ile başka bir karede kemikleri döndürün: bağlı
   şekiller birlikte hareket eder ve anahtarlar kendiliğinden oluşur.

**Esnek bağlama (bükülen şekiller):** çizim katmanının Bones bölümünde Layer → **Flexible
(bends)** seçin; noktalar yakınlarındaki kemiklerle birlikte bükülür (dirsek gibi). Kemik
katmanında **Bone Strength (S)** ile kemiğe tıklayıp sürükleyerek etki alanını büyütün veya
küçültün. İnce ayar için çizim katmanında **Paint Weights (W)**: Ctrl+tıklamayla kemik seçin,
boyayarak noktaların o kemiği daha çok izlemesini sağlayın (Alt: daha az; kırmızı tam, mavi
hiç). `[` ve `]` fırçayı küçültüp büyütür.

**IK ve kısıtlar:** Manipulate Bones'ta **Ctrl+sürükleme** kemiğin ucunu çeker, ebeveyni de
döner. Ayağı yere sabitlemek için ayağın ucuna kök bir "hedef" kemik çizin, baldır kemiğini
seçip Bones → Constraints → **IK target** olarak onu seçin; kalça hareket edince bacak bükülür,
ayak yerinde kalır. Aynı bölümde açı sınırı (**Limit angle**) ve başka bir kemiği izleme
(**Follow**) var. Bir iskeleti başka bir iskeletin kemiğine bağlamak için kemik katmanını öteki
kemik katmanının içine sürükleyip Bones bölümünden o kemiğe bağlayın.

## Fırçalar

Color bölümündeki **Brush** listesinden bir fırça seçin (Soft Round, Pencil, Ink, Chalk, Dots);
seçili şekillerin ve yeni çizilenlerin çizgisi fırçayla basılır. Aralık, titreme, incelme gibi
ayarlar yanındaki **Settings…** düğmesiyle açılan pencerededir; önizleme sonucu gösterir. **Same on every frame**
kapatılınca çizgi her karede hafifçe değişir (kaynayan çizgi).

Kendi fırçanız için **Settings…** penceresindeki **Import brush image…** ile bir PNG seçin: saydam zeminde siyah bir şekil en
iyisidir. **Tint with stroke color** açıkken koyu kısımlar çizgi renginde basılır; kapalıyken
görüntü kendi renkleriyle basılır. İçe aktarılan fırçalar proje dosyasına kaydedilir.

## Aksiyonlar ve smart bone'lar

Bir kemiği çevirince oynayan kısa pozlar (göz kırpma, kaş kaldırma) için:

1. Kemik katmanında "kadran" olarak kullanılacak bir kemik çizin ve seçin.
2. Actions → **New action**: yeni aksiyon açılır ve düzenlenmeye başlar (tuvalin üstünde yazar).
3. Aksiyonun son karesine gidip pozu verin (kemikleri döndürün, noktaları taşıyın). 0. kare
   dinlenme duruşudur, değiştirilemez.
4. **Done** ile ana animasyona dönün. **Dials** panelindeki kaydırıcıyı çevirdikçe aksiyon oynar;
   istediğiniz karelerde kaydırıcıyla anahtar oluşturun.

Aksiyonun etkisi ana animasyonun üstüne eklenir; birden çok aksiyon birlikte kullanılabilir.

## Kare kare ve switch

Layers → **+ More → Switch** ile switch katmanı ekleyin. Bir kareye gidip **Shift+N** ile o karede
yeni bir çizim açın ve çizin; sonraki karelerde tekrarlayın. **Shift+O** onion skin'i açar:
önceki kareler yeşil, sonrakiler gri görünür. Ağız şekilleri gibi hazır çizimler için
switch'in içine katmanlar sürükleyin ve sağ paneldeki Switch bölümünden hangisinin hangi karede
görüneceğini seçin.

## Ses ve ağız senkronu

1. **File → Import Audio…** ile ses dosyasını ekleyin; zaman çizelgesinde dalga formu görünür.
2. Ağız şekillerini (ör. adları "AI", "E", "O", "MBP", "rest" olan çizimler) bir switch katmanına
   koyun.
3. Sesi dinleyerek (`,` / `.` ile kare kare ilerlerken o karenin sesi duyulur) hecelerin
   başladığı karelere **Shift+M** ile işaretçi ekleyin ve etiketini ağız şeklinin adı yapın.
4. Switch katmanını seçip sağ paneldeki **Key from markers** düğmesine basın.

Hızlı yol: ağız şekillerini switch'te alttan üste kapalıdan açığa sıralayın ve **Lip-sync from
audio** ile ses yüksekliğine göre otomatik anahtarlayın. Ses düzeyi için zaman çizelgesinde ses
izinin adına tıklayın. MP4/WebM dışa aktarmada ses videoya eklenir.

## Hareketin hissi

Zaman çizelgesinde anahtarları seçip **Interpolation** listesinden geçiş türünü değiştirin:
Linear, Ease, Step, Bezier, Bounce (sekme), Elastic (yay), Back (taşıp geri gelme). Seçili
anahtarların türüne göre ayarları (ör. Elastic'in genliği) yanında çıkar. **Scale %** seçili
anahtarların arasını açar ya da kısar; **Ripple** açıkken anahtar taşımak sonrakileri de kaydırır.
**Curves** görünümü hareket eğrilerini gösterir: anahtarları sürükleyin, Bezier anahtarlarının
kollarıyla hareketin hızlanıp yavaşlamasını biçimlendirin; kanal adlarına tıklayarak hangi
eğrilerin görüneceğini seçin.

## Animasyon

Alttaki zaman çizelgesinde bir kareye gidin ve katmanı veya noktaları değiştirin; o karede
anahtar kendiliğinden oluşur. Enter: oynat/durdur · `,` / `.`: önceki/sonraki kare ·
Home / End: başa/sona. Anahtarlar sürüklenebilir; zaman çizelgesi odaktayken Delete siler,
Ctrl+C / Ctrl+V kopyalar/yapıştırır.

## Dosyalar ve dışa aktarma

- **Kaydet** (Ctrl+S) / **Farklı kaydet** (Ctrl+Shift+S) / **Aç** (Ctrl+O): `.kare` paketi
  veya `.json`. Çalışma ayrıca tarayıcıya otomatik kaydedilir.
- **Dışa aktar** (Ctrl+E): MP4, WebM, GIF, PNG dizisi.
- **Önizle**: animasyonu editörsüz oynatıcıda açar. Oynatıcı başka bir sayfaya gömülebilir:

```html
<iframe src="https://<adres>/player.html?src=animasyon.kare" width="640" height="400"></iframe>
```

## Tuval kısayolları

| Eylem    | Kısayol                               |
| -------- | ------------------------------------- |
| Kaydır   | Orta tuş veya Space + sol tuş sürükle |
| Yakınlaş | Fare tekerleği (imleç etrafında)      |
| Sığdır   | Shift+1                               |
| Geri al  | Ctrl+Z                                |
| Yinele   | Ctrl+Y veya Ctrl+Shift+Z              |

## Komutlar ve kısayollar

- **Ctrl+Space**: komut paleti; her komutu adıyla bulup çalıştırır.
- **Ctrl+/** (Help → Keyboard Shortcuts…): tüm kısayolları görür ve değiştirirsiniz.
- **Ctrl+C / X / V / D**: seçili şekilleri (seçim yoksa katmanı) kopyala, kes, yapıştır, çoğalt.
- **Ctrl+H**: geçmiş paneli. Window menüsünden paneller gizlenir; kenarlarından sürüklenerek
  boyutlandırılır. View menüsünden açık/koyu tema.

Performans bütçesi: [docs/performance.md](docs/performance.md).
