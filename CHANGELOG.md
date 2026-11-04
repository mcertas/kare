# Değişiklik Günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/), sürümleme
[Semantic Versioning](https://semver.org/lang/tr/) kurallarına uyar.

## [0.14.2] — 2026-11-04 · Sadeleşen arayüz

### Değişti

- Araç çubuğunda araç grupları arasında boşluk ve soluk bir çizgi var: seçme ve taşıma;
  nokta, eğri, kalem ve boya kovası; dikdörtgen ve elips; katman dönüştürme ve warp; kemik
  araçları.

### Kaldırıldı

- Renk bölümündeki hazır renk paleti (renkler Fill ve Stroke kutularından seçilir).
- Actions bölümündeki açıklama yazısı (New action düğmesi yerinde).
- Açılışta üst çubukta görünen "Restored your previous work" yazısı (çalışma yine geri
  yüklenir).

## [0.14.1] — 2026-11-04 · İki sütunlu araç çubuğu

### Değişti

- Soldaki araç çubuğu tek sütun yerine iki sütun. Birbiriyle ilişkili araçlar yan yana:
  Select–Move, Add Point–Curve, Pencil–Paint Bucket, Rectangle–Ellipse, Transform Layer–Warp
  Mesh, Add Bone–Manipulate Bones, Bone Strength–Paint Weights.

## [0.14.0] — 2026-11-04 · Smart Warp

### Eklendi

- **Warp katmanı** (Layers → + More ▸ **Warp**): etkin katmanı, sınırını biraz taşan 4×4
  hücreli bükülebilir bir ızgarayla sarar. Izgara noktalarını oynatınca içindeki bütün
  çizimler (iç içe gruplar ve kemik katmanları dahil) yumuşakça bükülür; büküm hücre
  sınırlarında kırılmaz, ızgaranın dışı yırtılmadan kenarı izler.
- **Warp Mesh aracı (G):** ızgara noktalarını seçer (tıkla, Shift+tıkla, kutu ile) ve
  sürükler; ok tuşları kaydırır (Shift: 10 birim), Ctrl+A tümünü seçer. Noktalar şekil
  noktaları gibi otomatik anahtar alır, zaman çizelgesinde ve eğri editöründe görünür.
- **Kadranla büküm:** aksiyon düzenlerken ızgarayı oynatmak aksiyona yazar; böylece bir kemik
  (smart bone) ızgarayı sürer. Ör. "Sağa dön" (0° → 45°) ve "Sola dön" (0° → −45°) aksiyonları
  tek kadranla sol–orta–sağ kafa dönüşü yapar.
- **Resimler de bükülür:** warp katmanının içindeki resim katmanları ızgarayla birlikte
  bükülür (editörde, oynatıcıda ve dışa aktarmada aynı).
- **Warp paneli** (warp katmanı seçiliyken): ızgaranın sütun ve satır sayısı (1–32),
  **Fit to content** (ızgarayı içindeki çizimlere oturtur) ve **Reset mesh** / **Reset
  selected** (noktaları bu karede dinlenme yerlerine döndürür). Izgarayı yeniden kurmak
  kurulum bükümünü korur ama ızgaranın anahtarlarını (aksiyonlardakiler dahil) siler; önce
  sorar.
- **Yumuşak seçim:** Warp Mesh aracında `]` yumuşak seçimi açar ve büyütür, `[` küçültür
  ya da kapatır. Açıkken seçili noktaların çevresindeki noktalar uzaklıkla azalarak gelir;
  etki alanı tuvalde daire olarak görünür.
- **Örnek proje:** Help → **Open Example: Head Turn**. Tek kadran ("Head Turn" kemiği) iki
  aksiyonla (Turn Right, Turn Left) yüzü sola ve sağa döndürür; oynatınca bir kez sağa, bir
  kez sola bakar.
- Dosya formatı 8 (geçiş 7 → 8). `core`: `WarpLayer`, `createWarpMesh`, `wrapInWarpLayer`,
  `setWarpPointPositions`, `resizeWarpMesh`, `fitWarpMesh`, `resetWarpPoints`,
  `warpField` / `warpAffine`, `layerPointIds`, `ResolvedImageLayer.mesh`; ADR 0017.
- Performans bütçesi: 500 şekil bir warp içinde, `evaluate` kare başına 8 ms (ilk ölçüm
  medyan ≈ 3,7 ms).

### Bilinen sınırlamalar

- Büküm şekillerin noktalarını taşır (Moho gibi): az noktalı bir şekil ızgaranın ortasındaki
  noktalardan az etkilenir. Ayrıntılı çizimler ve resimler düzgün bükülür.

## [0.13.1] — 2026-11-03 · Fırça ayarları penceresi

### Değişti

- Fırça yine sağ paneldeki **Brush** listesinden seçilir; Width dışındaki fırça ayarları
  (aralık, titreme, incelme, yöne hizalama, renklendirme, her karede aynı) ve önizleme artık
  yanındaki **Settings…** düğmesiyle açılan **Brush settings** penceresinde. Değişiklikler
  önizlemede görünür, **Apply** ile tek geri alma adımında uygulanır, **Cancel** ya da Esc
  vazgeçer; **Reset** fırçanın kendi ayarlarına döner. İçe aktarılan fırçanın adı ve silinmesi
  de bu pencerede.
- **Import brush image…** da bu pencerede. Settings… düz çizgideyken de açılır; o zaman
  pencerede yalnızca görüntüden fırça yapma görünür. İçe aktarılan fırça hemen seçilir ve
  ayarları pencerede açılır.

## [0.13.0] — 2026-11-03 · Fırça motoru

### Eklendi

- **Görüntüden fırça** (Color → **Import brush image…**): PNG (saydamlıklı en iyisi), WebP,
  GIF veya JPEG'den fırça yapılır; 256 pikselden büyükse oranı korunarak küçültülür. Fırça
  proje dosyasına gömülür (`.kare` paketinde `assets/` altında), başka bilgisayarda da açılır.
  Renklendirme açıkken görüntünün koyu ve opak kısmı çizgi renginde, açık ve saydam kısmı
  görünmez (Moho gibi); kapalıyken görüntü kendi renkleriyle basılır.
- **Fırça kütüphanesi:** Brush listesinde yerleşikler ve "In this project" altında içe
  aktarılan fırçalar. İçe aktarılan fırça yeniden adlandırılır ya da silinir (onu kullanan
  çizgiler düz çizgiye döner; geri alınabilir). Dokümanda olmayan fırçayı kullanan çizgi düz
  çizilir ve panelde uyarı görünür.
- **Önizleme şeridi:** seçili fırça ve ayarlar küçük bir eğri üzerinde gösterilir.
- Kare olmayan fırça görüntülerinin oranı korunur.
- `core`: `createDocumentBrush`, `addBrush`, `updateBrush`, `deleteBrush`,
  `availableBrushes`, `findBrush`; `ResolvedScene.brushes`.

### Değişti

- Chalk fırçası daha belirgin: pürüzlü kenarlı, çizgi yönünde sürtme izleri.

- **Fırçalı çizgiler:** Color bölümünde **Brush** listesinden bir fırça seçilince çizgi düz
  değil, çizgi boyunca basılan fırça damgalarıyla çizilir. Seçili şekillere ve yeni çizilen
  şekillere uygulanır; dolgu değişmez.
- **Yerleşik fırçalar:** Soft Round (yumuşak kenarlı), Pencil (grenli kalem), Ink (uçları
  sivrilen mürekkep), Chalk (pürüzlü tebeşir), Dots (noktalı).
- **Fırça ayarları:** Spacing (aralık, kalınlığın yüzdesi), Jitter (açı, boyut, saydamlık,
  dağılma), Taper (başta/sonda incelme), Follow stroke direction (yöne hizala), Tint with
  stroke color (çizgi rengiyle boya) ve Same on every frame (kapatılınca çizgi her karede
  değişir: kaynayan çizgi).
- Aynı şekil her zaman aynı fırça çizgisini verir (tohumlu rastgelelik); oynatıcı ve video
  dışa aktarma aynı görünür. Onion skin'de fırçalı çizgiler de renklendirilir.
- `core`: `brushStamps`, `registerBrush`, `listBrushes`, `strokeBrush`, `seededRandom`;
  `render`: `createBrushImages`, `shapeStamps`, `drawStamps`. ADR 0016.

### Değişti

- **Dosya formatı 7:** şekil stilinde isteğe bağlı `brush`, dokümanda `brushes`. Eski dosyalar
  açılırken boş fırça listesi eklenir.
- Yol haritası: v0.13 fırça motoru (ara sürüm); Smart Warp v0.14'e kaydı.

## [0.12.0] — 2026-11-03 · Smart bones ve aksiyonlar

### Eklendi

- **Actions paneli:** aksiyonları listeler. **New action** seçili kemiği smart bone yapan yeni
  bir aksiyon açar ve düzenlemeye girer; **Edit** / **Done** aksiyon düzenleme moduna girip
  çıkar. Seçili aksiyonun smart bone'u, açı aralığı (**From° / To°**) ve uzunluğu (**Length**)
  ayarlanır; ad çift tıklamayla değişir.
- **Dials paneli:** aksiyonları süren her kemik için bir kaydırıcı; çevirince kemiğin açısı
  geçerli kareye yazılır (otomatik anahtar) ve aksiyonlar oynar.
- Aksiyon düzenlenirken tuvalin üstünde hangi aksiyonun düzenlendiği yazar; zaman çizelgesi,
  anahtar işlemleri, eğriler ve süre alanı aksiyonun kendisiyle çalışır (süre alanı aksiyonun
  uzunluğunu değiştirir). Ses ve işaretçiler aksiyonda gösterilmez.
- `tools`: `createEditingStore` (panellerin aksiyonu ek kod olmadan düzenlemesi için).
- **Aksiyonlar (smart bones) çekirdeği:** dokümanda kısa poz animasyonları (`actions`). Bir
  kemiğin (sürücü, "kadran") açısı aksiyonun hangi karesinin uygulanacağını belirler; aksiyonun
  o karedeki değerlerinin 0. kareye göre farkı ana animasyonun üstüne eklenir (toplamalı).
  Aksiyonlar kemikleri, noktaları ve katman özelliklerini etkileyebilir; birden çok aksiyonun
  farkları toplanır. Oynatıcı ve dışa aktarma aksiyonları gösterir.
- **Aksiyon düzenleme modu** (editör): aksiyon düzenlenirken bütün araçlar aksiyonun
  kanallarına yazar; aksiyon 1. karesinden açılır, 0. karesi (dinlenme duruşu) kilitlidir,
  çıkınca ana animasyonun karesine dönülür.
- Aksiyonun katkısı araçlarla düzenlerken ana anahtarlara yazılmaz (kemik, nokta, katman).
- `core`: `addAction`, `updateAction`, `deleteAction`, `setActionDriver`, `actionView`,
  `commitActionView`, `activeActions`, `actionFrame`; `ResolvedVectorLayer.pointOffsets`.
  `tools`: `Editor.setEditingAction`, `document`, `execute`. ADR 0015.

### Değişti

- **Dosya formatı 6:** dokümanda `actions`. Eski dosyalar açılırken boş liste eklenir.
- `ResolvedLayer.transform` ve `ownOpacity` katmanın kendi (aksiyonsuz) değerleridir;
  aksiyonların katkısı `matrix` ve `opacity`'dedir.
- Kemik silinince aksiyonlardaki kanalları kalkar; sürdüğü aksiyonlar sürücüsüz kalır.

## [0.11.0] — 2026-11-03 · Gelişmiş rigging: esnek bağlama ve IK

### Eklendi

- **IK hedefi** (Bones paneli → Constraints → **IK target**): kemiğin ucu her karede hedef
  kemiğin başlangıcına uzanır; kemik ve üst kemikleri (**Bones**, varsayılan 2) bunun için
  döner. Hedef yere konunca kalça hareket ettikçe ayak yerinde kalır, diz bükülür. Kemiğin
  ucuyla hedef arasında kesik çizgi görünür. İki kemikli zincirler kesin, uzun zincirler CCD
  ile çözülür; çözüm titremez, kemikler uzamaz. **Soften full stretch** tam uzanmaya yakın
  dizin birden bükülmesini yumuşatır (zincir o zaman tam düzleşmez).
- **Açı sınırı** (**Limit angle**, Min° / Max°): kemiğin ebeveynine göre açısı aralıkta kalır;
  IK'da da uygulanır.
- **Açı takibi** (**Follow**, Ratio): kemik, seçilen kemik döndükçe onunla (Ratio negatifse
  ters yönde) döner.
- **Elle IK:** Manipulate Bones'ta **Ctrl+sürükleme** kemiğin ucunu imlece uzatır, ebeveyni de
  döner (tek undo adımı).
- Kısıtlı kemiğin panelde kendi değeri gösterilir; kısıt başka bir açı verdiğinde bu ayrıca
  yazılır. Kısıtın katkısı anahtarlara yazılmaz.
- İç içe kemik katmanları: iç iskelet dış iskeletin kemiğine bağlanır, içindeki esnek çizimler
  ikisini de izler (test edildi; ADR 0014).
- `core`: `poseBones`, `reachToward`, `boneChain`, `canTargetBone`, `clampBoneAngle`,
  `setBoneConstraints`; `ResolvedBone.ownValues`. ADR 0014.

- **Esnek bağlama (flexi-bind):** iskeletin içindeki vektör katmanı Bones bölümünde
  **Flexible (bends)** ile bağlanır; noktalar yakınlarındaki kemiklerden uzaklıklarına göre
  ağırlıklı etkilenir, eklemde şekil kırılmadan bükülür. Katmanı hangi kemiklerin bükeceği
  onay kutularıyla seçilir.
- **Kemik etki alanı** (`strength`): Bones panelinde **Strength** alanı ve **Bone Strength (S)**
  aracı. Araç kemiklerin etki alanlarını saydam kapsüller olarak gösterir; kemiğe tıklayıp
  sürükleyince alan büyür veya küçülür (tek undo adımı).
- **Ağırlık boyama** (**Paint Weights (W)**): seçili kemiğin noktalar üzerindeki etkisi
  fırçayla artırılır (Alt: azaltılır). Noktalar ağırlığa göre renklenir (mavi: hiç, kırmızı:
  tam). Kemik Ctrl+tıklamayla ya da paneldeki **Weights** listesinden seçilir; `[` / `]`
  fırça boyutu. **Reset painted weights** boyanmış ağırlıkları siler.
- Çizim katmanı etkinken de iskeletin kemiği seçilebilir; aynı iskeletteki katmanlar arasında
  geçince kemik seçili kalır.
- `core`: `flexiBindLayer`, `setPointWeights`, `clearPointWeights`, `autoWeights`,
  `blendDeforms`, `paintWeight`; `ResolvedVectorLayer.boneWeights`. ADR 0013.

### Değişti

- **Dosya formatı 5:** kemiklerde `strength` ve isteğe bağlı `constraints`, kemik katmanında
  isteğe bağlı `flexiBindings` ve `pointWeights`. Eski dosyalar açılırken kemiklere boylarının yarısı kadar alan eklenir.
- Katmanı katı bağlamak esnek bağı kaldırır (ve tersi); noktaları katı bağlamak boyanmış
  ağırlıklarını siler, boyamak katı bağlarını kaldırır.

## [0.10.0] — 2026-11-03 · Eğri editörü ve gelişmiş geçişler

### Eklendi

- **Eğri editörü** (zaman çizelgesinde **Curves**): etkin katmanın kanalları renkli hareket
  eğrileri olarak çizilir; eğriler oynatmanın kullandığı aynı hesapla örneklenir (editörde
  görülen = oynatmada görülen). Anahtarı dikey sürüklemek değerini, yatay sürüklemek karesini
  değiştirir. Bezier geçişli seçili anahtarın iki kolu sürüklenerek eğri biçimlenir. Değer
  ekseni görünen eğrilere göre ölçeklenir ve ızgarayla etiketlenir.
- **Kanal filtresi:** Curves görünümünde soldaki kanal adlarına tıklayarak eğriler gösterilir
  veya gizlenir (başka katmanların kanalları da ▸ ile açılıp eklenebilir). Noktaların konum
  kanalları X ve Y olarak iki eğridir.

- **Yeni geçiş türleri:** Bezier (CSS `cubic-bezier` gibi iki kollu eğri), Bounce (yere düşüp
  sekme), Elastic (yay gibi salınma), Back (hedefi geçip geri gelme). Zaman çizelgesindeki
  geçiş listesinde görünürler.
- **Anahtar başına geçiş ayarları:** seçili anahtarlar aynı türdeyse türün ayarları (ör. Elastic
  için Amplitude ve Period, Back için Overshoot, Bezier için kol koordinatları) zaman
  çizelgesinde düzenlenir.
- **Anahtar ölçekleme** ("Scale %"): seçili anahtarlar arasındaki süre, ilk seçili anahtara göre
  yüzde olarak uzar veya kısalır (200: iki kat yavaş, 50: iki kat hızlı).
- **Ripple** düğmesi: açıkken anahtar sürüklemek aynı kanaldaki sonraki anahtarları da kaydırır.
- `core`: `ease`, `cubicBezierEasing`, `scaleKeys`, `setKeysParams`, `moveKeys` için `ripple`;
  geçiş kaydı parametreli (`Interpolation.params`, `defaultParams`).

### Değişti

- **Dosya formatı 4:** anahtarlarda isteğe bağlı `params`. Eski dosyalar açılırken otomatik
  dönüştürülür.
- Geçiş türü değişince anahtarın eski türe ait ayarları silinir.

## [0.9.0] — 2026-11-03 · Kare kare animasyon, switch ve ses

### Eklendi

- **Ses** (File → Import Audio…): MP3, WAV, OGG vb. içe aktarılır; zaman çizelgesinde dalga
  formu olarak görünür, sürüklenerek başlangıç karesi değişir, sessize alınır veya kaldırılır.
  Oynatmada görüntü sesin saatini izler (çıkış gecikmesi düşülür; bkz. ADR 0011). Ses
  animasyondan uzunsa animasyonu uzatmak önerilir. Kare adımlarında o karenin sesi kısa çalar.
- **İşaretçiler** (Animation → Add Marker at Frame, Shift+M): zaman çizelgesinin üstünde etiketli
  bayraklar; tıkla: o kareye git, sürükle: taşı, çift tıkla: etiket, not ve kare düzenle.
  Alt+. / Alt+, sonraki/önceki işaretçiye gider.
- **El ile ağız senkronu:** switch panelindeki "Key from markers", etiketi bir ağız şeklinin
  adıyla aynı olan her işaretçiye (örn. AI, O, MBP) o şeklin anahtarını koyar.
- Ses ve işaretçiler `.kare` paketine kaydedilir (ses `assets/` altında ayrı dosya).
- **Videoda ses:** MP4 (AAC; desteklenmezse Opus) ve WebM (Opus) dışa aktarmaya bütün sesler
  karıştırılarak eklenir (başlangıç kareleri, ses düzeyleri, sessize almalar uygulanır).
  Tarayıcı ses kodlayamıyorsa video sessiz çıkar ve bu bildirilir. GIF ve PNG'de ses yoktur.
- **Oynatıcıda ses:** önizleme oynatıcısı sesi editördeki gibi senkron çalar. Tarayıcılar sesi
  kullanıcı tıklamadan başlatmadığı için otomatik oynatma sessiz başlar; oynat düğmesine
  basınca sesle sürer.
- **Ses düzeyi:** zaman çizelgesinde ses izinin adına tıklayınca açılan pencerede ad, başlangıç
  karesi, ses düzeyi (%0–100), sessize alma ve kaldırma.
- **Sesten otomatik ağız senkronu** (switch panelinde "Lip-sync from audio"): ses yüksekliğine
  göre her karede ağız şekli seçilir; sessiz kareler en alttaki (kapalı) şekil, ses yükseldikçe
  üstteki (daha açık) şekiller. Kısa titremeler bastırılır (en az 2 kare). Sesin olduğu
  karelerde switch'in anahtarları yenilenir, dışındakiler korunur. Hece tanımaz; fonem
  doğruluğu için işaretçilerle el ile senkron ("Key from markers") kullanılır.

- **Switch katmanı** (Layers → + More → Switch): alt katmanlarından her karede yalnızca biri
  görünür (ağız şekilleri, el pozları). Sağ paneldeki Switch bölümünde bir alt katmana tıklamak
  onu o kareden itibaren gösterir (anahtar kendiliğinden oluşur); çift tıklamak onu düzenlemeye
  açar. Zaman çizelgesinde "Switch" satırı.
- **Kare kare çizim:** Animation → New Drawing at Frame (Shift+N) switch'e o karede boş bir
  çizim ekler; Duplicate Drawing at Frame (Alt+Shift+N) görünen çizimin kopyasıyla başlar.
- **Onion skin** (Animation → Toggle Onion Skin, Shift+O; zaman çizelgesinde "Onion" ve ±kare):
  etkin katmanın önceki kareleri yeşil, sonraki kareleri gri ve soluk görünür. Oynatırken
  gizlenir.
- **Animation menüsü:** oynatma, kare kare ve onion skin komutları.

### Değişti

- **Zaman çizelgesi katman ağacı:** yalnızca etkin katman yerine bütün katmanlar katman
  panelindeki sırayla ve ağaç çizgileriyle listelenir. ▸/▾ ile bir katmanın kanal satırları
  (konum, açı, noktalar, kemikler, switch) ve grupların alt katmanları açılıp kapanır; kapalı
  satır altındakilerin anahtarlarını özetler. Açık satırlar tarayıcıda saklanır; etkin katman
  her zaman görünür ve vurgulanır. Satıra tıklamak katmanı seçer.
- **Dosya formatı 3:** switch katmanı, `animation.switches`, ses izleri ve işaretçiler. Eski dosyalar açılırken
  otomatik dönüştürülür.
- Katman ekleme: "+ Vector" ve diğer türler için "+ More" menüsü (Group, Bone, Switch, Image).
- Üst çubukta dosya adı ve kayıt durumu sağa, geri al/yinele düğmelerinin yanına taşındı.

## [0.8.1] — 2026-11-03

### Eklendi

- 0. kare kemiklerin kurulum duruşudur (Moho'daki gibi): burada kemik oynatmak bağlı şekilleri
     hareket ettirmez. Kemik katmanında veya altındaki bir katmandayken 0. karede tuvalin
     üstünde ve kemik panelinde bunu hatırlatan bir uyarı görünür.
- **Ağaç çizgileri:** katman ve kemik listelerinde alt öğeler üst öğelerine çizgilerle
  bağlanır (├, └).
- **Kemik listesinde sürükle-bırak:** kemik bir kemiğin üzerine (ortasına) bırakılınca onun
  çocuğu olur, üstüne/altına bırakılınca onun kardeşi olur ve sırası değişir. Kemik dinlenme
  duruşunda yerinde kalır; kendi alt kemiğine taşınamaz. `core`: `moveBone`, `canMoveBone`.

## [0.8.0] — 2026-11-03 · Kemik sistemi

### Eklendi

- **Kemiğe bağlama (katı):** iskeletin içindeki katman seçiliyken sağ paneldeki
  "Bones · <iskelet>" bölümünden katman bütün olarak bir kemiğe, seçili noktalar bir kemiğe
  bağlanır; "Bind all points to nearest bones" her noktayı en yakın kemiğe bağlar. Bağlı
  şekiller kemikle birlikte hareket eder. Kemik silinince bağları kalkar; iskelet
  kopyalanınca bağlarıyla birlikte kopyalanır.
- Bağlı noktalar dönmüş duruşta da sürüklenebilir; bırakıldıkları yerde kalırlar.
- İskeletin altındaki bir katmanla çalışırken kemikler başvuru için soluk gösterilir.
- **Kemik katmanı** (Layers → + Bone): iskeleti ve hareket ettireceği alt katmanları taşır;
  alt katmanlar grup gibi sürüklenip bırakılır.
- **Add Bone aracı (N):** sürükleyerek kemik çizilir. Seçili kemik varsa yeni kemik onun
  çocuğu olur ve seçilir; art arda çizilen kemikler zincir oluşturur. Esc ile yeni zincir.
- **Manipulate Bones aracı (M):** kemiğe tıkla: seç; sürükle: başlangıç noktası etrafında
  döndür (Shift: 15°); Alt+sürükle: boy; yuvarlak uçtan sürükle: taşı. Çocuk kemikler
  birlikte döner (ileri kinematik). Değerler geçerli kareye yazılır (otomatik anahtar).
- **Kemik paneli:** kemik ağacı, gizle/göster, çift tıklayıp yeniden adlandır; seçili kemiğin
  ebeveyni, rengi, konumu, açısı, boyu ve ölçeği. Ebeveyn değişince ve kemik silinince
  kemikler (dinlenme duruşunda) yerinde kalır.
- **Kemik animasyonu:** konum, açı, boy ve ölçek kanalları; zaman çizelgesinde her
  canlandırılmış kemik bir satır. Add key seçili kemiğe (seçim yoksa hepsine) anahtar koyar.
- **Rectangle (R) ve Ellipse (E) araçları:** sürükleyerek dikdörtgen ve elips; Shift: kare/daire,
  Alt: merkezden. Şekil geçerli renklerle oluşur ve noktaları seçili gelir.
- **Katlanabilir panel bölümleri:** Color, Layers, katman ayarları, Bones, Shape ve Points
  başlıklarına tıklayınca kapanır/açılır; durum tarayıcıda saklanır.
- `core`: `Bone`, `BoneLayer`, ileri kinematik (`solveBones`, `boneLocalMatrix`), kemik
  komutları (`addBone`, `deleteBone`, `updateBone`, `reparentBone`, `setBoneValues`).

### Değişti

- **Dosya formatı 2:** kemik katmanı ve `animation.bones`. Eski dosyalar ve tarayıcıdaki kayıt
  açılırken otomatik dönüştürülür.
- Tarayıcıdaki otomatik kayıt da dosya açar gibi doğrulanıp güncel formata geçirilir.
- Katman düğmeleri tek satırda.

## [0.7.1] — 2026-11-03

### Değişti

- Proje adı üst çubuğun ortasında; menülerden ayrı duruyor.
- Sağ panel pencerenin en altına kadar uzanıyor; zaman çizelgesi panelin bittiği yerde
  bitiyor.

## [0.7.0] — 2026-11-03

### Eklendi

- **Komut paleti (Ctrl+Space):** komutları adıyla arayıp çalıştırma; ↑/↓, Enter, Esc.
- **Değiştirilebilir kısayollar** (Help → Keyboard Shortcuts…, Ctrl+/): tüm komutlar
  kategorilere göre listelenir; yeni tuş kombinasyonu atanır, çakışma uyarılır, tek tek veya
  topluca varsayılana dönülür. Tarayıcıda saklanır.
- **Menüler:** Edit, View, Window, Help. Menüler, palet ve kısayollar tek eylem listesinden
  üretilir (ADR 0008).
- **Kopyala / kes / yapıştır / çoğalt** (Ctrl+C / X / V / D): seçili şekiller veya seçim yoksa
  etkin katman (alt katmanları ve animasyonuyla). Şekiller etkin katmana kaydırılarak, katman
  etkin katmanın üstüne yapıştırılır. Anahtarlar zaman çizelgesinde kopyalanmaya devam eder.
- **Geçmiş paneli** (Window → Toggle History, Ctrl+H): yapılan ve yinelenebilecek işlemler;
  tıklanan işlemin sonrasına dönülür.
- **Panel yerleşimi:** yan panel ve zaman çizelgesi kenarlarından sürüklenerek (veya odaktayken
  ok tuşlarıyla) boyutlandırılır, Window menüsünden gizlenir; yerleşim saklanır, Reset Layout
  varsayılana döndürür.
- **Açık tema:** varsayılan olarak işletim sisteminin tercihine uyar; View menüsünden
  değiştirilir.
- **İlk kullanım turu:** ilk açılışta arayüzü tanıtırken zıplayan top yaptırır; Help → Show
  Tour ile yeniden açılır.
- **Performans bütçesi:** 500 şekil için otomatik ölçüm testi, View → Show Performance Stats
  göstergesi ve `docs/performance.md`.
- `core`: `copyShapes`, `copyLayer`, `pasteShapes`, `pasteLayer`, `deleteShapes`.
- `tools`: `createEditor` seçeneği `shortcuts`; `selectAll`, `deleteSelection`,
  `setSelection`, `clearSelection`.

### Değişti

- Kısayolları artık uygulama yönetiyor; editör yalnızca araca özgü tuşları (ok tuşları,
  Kalem'de Esc) işliyor. Sığdır (Shift+1) bir eylem oldu.
- Ctrl+Space basılıyken tuval kaydırma moduna geçmiyor.

## [0.6.1] — 2026-10-30

### Eklendi

- **Kalem aracı (P):** serbest çizim. Fare yolu sadeleştirilir (Ramer–Douglas–Peucker, ekranda
  2,5 piksel tolerans) ve otomatik yumuşak kollu eğriye dönüşür. Başlangıca dönen çizim
  kapanır ve geçerli dolguyla boyanır. Her çizim tek undo adımı; Esc iptal eder.
- **Menü çubuğu:** Dosya menüsü (Yeni, Aç, Kaydet, Farklı kaydet, Dışa aktar, Önizle) ve
  kısayolları. Klavyeyle gezilebilir (↑/↓/←/→, Enter, Esc). Düzen, Pencere ve Yardım menüleri
  için hazır.
- **Renk seçici:** Dolgu ve Çizgi kutucuğuna tıklayınca açılır; doygunluk/parlaklık alanı, ton
  çubuğu, en altta hex kodu ve "Yok". Sürüklerken renk canlı uygulanır, bir sürükleme tek
  undo adımıdır.
- **Doküman ayarları** (Dosya → Doküman ayarları…): ad, genişlik, yükseklik, kare hızı ve süre
  düzenlenir; katman, şekil, nokta ve anahtar sayısı gösterilir. Tek undo adımıyla uygulanır.
- `geometry`: `simplifyPolyline`, `polylineLength`.

### Değişti

- **Arayüz İngilizce oldu:** menüler, paneller, araç adları ve ipuçları, undo geçmişindeki
  işlem adları, geçiş türleri, dosya açma hata iletileri, oynatıcı. Yeni dokümanın adı
  "Untitled project", ilk katman "Layer 1".
- **Katman ayarları satırlara toplandı:** Opacity, Move (X, Y), Scale (X, Y), Pivot (X, Y),
  Angle; başlık "<katman adı> settings".
- Geri al / yinele düğmeleri simge oldu.
- Sağ panel sırası: Renk en üstte, altında Katmanlar ve katman özellikleri. Dolgu ve Çizgi
  aynı satırda, hex kodu yerine renk kutucuğu; hazır renkler tek satırda 8 renk. Doküman
  bilgisi panelden kaldırıldı (Doküman ayarları penceresine taşındı).
- Editörün stil işlemi isteğe bağlı `transaction` alır.
- Sağ panel bölümleri arasında ayırıcı çizgi; katman listesi açık zeminde ve 10 satırdan sonra
  kendi içinde kayar. Katman ayarları başlığı "<katman adı> ayarları" ve listenin hemen altında,
  çizgisiz.
- Araç açıklaması panelden kaldırıldı; araç çubuğundaki simgenin ipucunda gösteriliyor.

## [0.6.0] — 2026-10-30 · Alpha 1

### Eklendi

- **Kaydet / Aç:** `.kare` paketi (zip: `project.json` + `assets/` içinde resimler) ve düz
  `.json`. Chrome/Edge'de aynı dosyanın üzerine kaydedilir (Ctrl+S), diğer tarayıcılarda
  indirilir. Ctrl+O aç, Ctrl+Shift+S farklı kaydet. Üst barda dosya adı ve kaydedilmemiş
  değişiklik işareti (•).
- **Yeni `io` paketi (DOM'suz):** dosya formatı v1 şeması (zod) ile doğrulama, kimlik
  tekilliği denetimi, sürüm geçişi (migrasyon) altyapısı, bilinmeyen alanların korunması.
  Bozuk dosyada çökmeden, nerede bozuk olduğunu söyleyen Türkçe hata.
- **Dışa aktar (Ctrl+E):** MP4 (H.264) ve WebM (VP9/VP8) — WebCodecs ile kare kare, zaman
  damgaları kare numarasından; GIF; PNG dizisi (.zip, isteğe bağlı saydam zemin); proje JSON.
  Boyut %100 / %50 / %25, ilerleme çubuğu ve iptal.
- **Salt okunur oynatıcı** (`/player.html`): editör ve React olmadan çalışır; son çalışmayı,
  `?src=` ile verilen dosyayı veya üzerine bırakılan dosyayı oynatır; iframe ile gömülebilir.
  Editördeki "Önizle" düğmesi yeni sekmede açar.
- **Yüklenebilir uygulama (PWA):** Chrome/Edge'de "Yükle" ile ayrı pencerede çalışır;
  `.kare` dosyaları uygulamaya bağlanır (çift tıklayınca kare'de açılır, simgesi kare logosu).
  Kararlı sürüm `pnpm app` ile (port 4173) çalışır ve service worker sayesinde sunucu
  kapalıyken de açılır. Geliştirme sunucusunda service worker kapalıdır.
- `render`: `mode: "output"` (yalnızca doküman alanı, kırpılmış) ve resimleri çizimden önce
  yükleyen `prepare`.
- `core`: `DocumentStore.reset` (dosya açınca geçmiş temizlenir), `updateMeta`.

### Değişti

- Dosya açılınca editör etkin katmanı ve geçerli kareyi yeni dokümana uydurur.

## [0.5.0] — 2026-10-30

### Eklendi

- **Animasyon kanalları:** katmanın konumu, açısı, ölçeği ve saydamlığı ile şekil noktalarının
  konumları anahtar karelerle canlandırılabilir.
- **Otomatik anahtar:** 0 dışındaki bir karede bir şeyi değiştirmek o karede anahtar oluşturur
  (0. kareye eski değer de anahtarlanır). Kanalı olan özellik her karede anahtara yazılır.
- **Geçiş türleri:** doğrusal, yumuşak, yavaş başla, yavaş bitir, basamak. Geçişler bir kayıt
  listesindedir (`registerInterpolation`); yenileri çekirdeğe dokunmadan eklenebilir.
- **Zaman çizelgesi paneli:** kare cetveli ve oynatma başlığı (tıkla/sürükle), oynat/durdur,
  döngü, kare ileri/geri, FPS ve süre ayarı. Etkin katmanın satırları: Tümü, canlandırılmış her
  özellik, Noktalar. Anahtar seçme (Shift ile çoklu), sürükleyerek taşıma (tek undo adımı),
  silme, kopyalama/yapıştırma (Ctrl+C / Ctrl+V), geçiş türü değiştirme, "Anahtar ekle".
- **Kısayollar:** Enter oynat/durdur, `,` / `.` önceki/sonraki kare, Home / End.
- **Katman özellikleri** geçerli karedeki değerleri gösterir ve o kareye yazar; canlandırılmış
  alanlar ◆ (bu karede anahtar) veya ◇ işaretiyle gösterilir.
- **Geçici otomatik kayıt:** çalışma tarayıcıya (IndexedDB) kaydedilir ve sayfa yenilenince
  geri yüklenir; "Yeni" düğmesi baştan başlar. Dosyaya kaydetme v0.6'da gelecek.

### Değişti

- `evaluate(doc, frame)` kareye göre değer üretir; çözülmüş katmanlar bu karedeki dönüşümü
  (`transform`) ve kendi saydamlığını (`ownOpacity`) da taşır.
- Araçlar konumları geçerli karedeki (canlandırılmış) değerlerden okur ve geçerli kareye yazar.
  `updatePoints` artık yalnızca verilen alanları değiştirir (Eğri aracı konumu yazmaz).
- Nokta ve katman silmek kanallarını da siler.

### Bilinen sınırlamalar

- Kollar ve stiller canlandırılmaz; her karede aynıdır.
- Canlandırılmış katmanın pivotu taşınamaz (önce pivotu ayarlayın, sonra canlandırın).
- 0 dışındaki karede eklenen nokta canlandırılmamış (sabit) olarak eklenir.

## [0.4.0] — 2026-10-30

### Eklendi

- **Katman türleri:** vektör, grup (iç içe olabilir) ve resim (PNG/JPG içe aktarma; dokümana
  sığacak şekilde ortalanır).
- **Katman paneli:** ekle, sil, çift tıklayarak yeniden adlandır, sürükle-bırak ile sırala ve
  gruba taşı, grubu aç/kapat, görünürlük ve kilit düğmeleri. Yeni katman etkin katmanın üstüne
  eklenir.
- **Katman özellikleri:** saydamlık kaydırıcısı (sürükleme tek undo adımı), X, Y, açı, ölçek ve
  pivot alanları, "Dönüşümü sıfırla".
- **Katman dönüştür aracı (L):** sürükle: taşı; köşe: pivot etrafında ölçekle; üstteki tutamaç:
  döndür (Shift: 15° adımlar); pivotu taşı (katmanın görüntüsü değişmez). Gruplarda alt
  katmanları birlikte dönüştürür.
- `core`: katman ağacı yardımcıları, katman dönüşüm matrisi ve dünya matrisi, katman komutları
  (`addLayer`, `deleteLayer`, `updateLayer`, `moveLayer`), sınır kutusu hesabı.
- `render`: katman dönüşümleri ve saydamlık, resim katmanları (`createImageBitmap` ile).
- Uygulama logosu: sekme simgesi (favicon), Apple dokunmatik simgesi ve üst bardaki logo.

### Değişti

- Araçlar etkin katmanın kendi koordinatında çalışır; editör olayları dünya koordinatından
  çevirir ve editör katmanını (noktalar, kollar, seçim kutusu) dünyaya geri çevirir. Tıklama
  toleransı ekranda sabit kalır.
- Gizli veya kilitli bir grubun içindeki katmanlar düzenlenemez.
- `ResolvedScene.layers` artık katman ağacını düzleştirilmiş olarak, her katmanın dünya matrisi
  ve birleşik saydamlığıyla verir. `Overlay.selectionRect` → `selectionPolygon`.
- Yeni dokümanın ve yeni katmanların pivotu doküman merkezindedir.

### Bilinen sınırlamalar

- Grup saydamlığı alt katmanlara çarpılarak uygulanır; üst üste binen alt katmanlarda gerçek
  grup saydamlığından biraz farklı görünür.
- Resimler dokümanda data URL olarak saklanır; v0.6'da proje paketine taşınacak.

## [0.3.0] — 2026-10-30

### Eklendi

- **Bezier eğriler:** her noktanın iki kolu ve modu var — köşe (bağımsız), yumuşak (aynı
  doğrultu), simetrik, otomatik (komşulardan hesaplanır).
- **Eğri aracı (C):** seçili noktaların kollarını göster ve sürükle; Alt ile kolları ayır, Alt ile
  noktadan sürükleyerek kolsuz noktadan kol çek.
- **Boya kovası (B):** içe tıkla dolgu, çizgiye tıkla (veya Shift) çizgi rengi; Alt+tıkla renk al.
- **Stil:** şekil başına dolgu, çizgi rengi, çizgi kalınlığı ve dolgu kuralı. Kapatılan şekil
  geçerli dolgu rengiyle boyanır.
- **Delikli şekiller:** bir şekil birden çok konturdan oluşabilir; "Birleştir" iç içe şekilleri
  tek şekil yapar ve dolgu kuralına göre delik açar.
- **Panel:** renk seçiciler, "yok" seçeneği, kalınlık, 16 renklik palet (tıkla: dolgu,
  Shift+tıkla: çizgi), sıralama (en öne / öne / arkaya / en arkaya), dolgu kuralı, Yumuşat ve
  Keskinleştir.
- `geometry`: kübik bezier (değer, bölme, uzunluk, en yakın nokta, düzleştirme), sarım sayısı
  ve dolgu kuralına göre içinde-mi testi.
- `core`: `splitSegment` (çizgiye nokta eklemek eğrinin şeklini korur), `updatePoints`,
  `setShapeStyle`, `reorderShapes`, `combineShapes`, otomatik kolların `evaluate` içinde
  çözülmesi, dolgu hit-testi.

### Değişti

- Şekil modeli: `Shape.points/closed` yerine `Shape.contours[]` ve `Shape.style`; noktalarda
  `mode`, `handleIn`, `handleOut`. `setShapeClosed` → `setContourClosed`.
- Seç aracı: çoklu seçimdeki bir noktaya kımıldatmadan tıklamak seçimi o noktaya indirir.
- Hit-test eğrileri ve dolguyu hesaba katar; `HitResult` artık `contourId` içerir ve `fill`
  türü eklendi.

## [0.2.0] — 2026-10-30

### Eklendi

- Vektör çizim temelleri: şekiller (sıralı noktalar, açık/kapalı), yeni dokümanda varsayılan
  "Katman 1".
- Yeni `tools` paketi: araç kaydı (registry), tarayıcıdan bağımsız editör (seçim, etkin araç,
  vurgu), araçlar:
  - **Seç (V):** tıklama, Shift ile ekle/çıkar, kutu seçim, seçimi veya çizgiyi sürükleyerek
    taşıma.
  - **Nokta ekle (A):** art arda tıklayarak çizme, önizleme çizgisi, çizgiye tıklayarak araya
    ekleme, ilk noktaya tıklayarak şekli kapatma, ekle+sürükle tek undo adımı.
  - **Taşı (T):** her yerden sürükleyerek seçimi taşıma.
- Kısayollar: Delete/Backspace (sil), Esc (seçimi kaldır / çizimi bitir), Ctrl+A (tümünü seç),
  ok tuşları (1 birim, Shift ile 10).
- `core`: vektör komutları (`addShape`, `insertPoint`, `setPointPositions`, `deletePoints`,
  `setShapeClosed`), hit-test (nokta ve çizgi, ekranda sabit tolerans), `Overlay` tipi.
- `geometry`: `Rect`, `Segment`, doğru parçasına izdüşüm.
- `render`: şekil çizimi ve editör katmanı (tutamaçlar, vurgu, önizleme, seçim kutusu).

### Değişti

- `Renderer.render` isteğe bağlı `overlay` alır; `hitTest` tolerans parametresi alır.
  `HitResult` ve `Rect` sırasıyla `core` ve `geometry` paketlerine taşındı.

## [0.1.0] — 2026-10-30

### Eklendi

- pnpm monorepo: `core`, `geometry`, `render`, `app` paketleri; TypeScript strict, ESLint,
  Prettier, Vitest, GitHub Actions CI.
- `core`: ID'li doküman modeli, `Command` arayüzü, transaction destekli undo/redo geçmişi,
  `createDocumentStore`, örnek `renameDocument` komutu, `evaluate`.
- `geometry`: `Vec2` ve `Mat2D` (çarpma, ters alma, nokta dönüşümü).
- `render`: `Renderer` arayüzü, Canvas2D renderer, viewport (pan, imleç etrafında zoom,
  sığdırma, yeniden boyutlandırma).
- `app`: üst bar (doküman adı, geri al/yinele), araç çubuğu ve sağ panel yer tutucuları, tuval
  (orta tuş veya Space+sürükle ile kaydırma, tekerlekle zoom, Shift+1 ile sığdırma).
