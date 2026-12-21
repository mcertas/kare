# Web Tabanlı 2D Animasyon Programı — Geliştirme Yol Haritası

> Çalışma adı: **`kare`** (değiştirilebilir; mevcut ürün/marka adlarına benzemeyen bir isim seç).
> Amaç: Moho'dan esinlenen, ama onun kopyası olmayan; tarayıcıda çalışan, kurulum gerektirmeyen, daha kullanışlı bir 2D vektör/kemik animasyon programı.
> Yöntem: En basitten en zora, her sürüm kendi başına çalışır ve test edilebilir.

---

## 0. Ürün Yönü

### Neden "Moho'dan daha kullanışlı" olabilir?

Moho güçlü ama masaüstü, kapalı kaynak ve öğrenmesi zor bir program. Web tabanlı bir ürünün doğal avantajları:

| Alan | Hedef |
|---|---|
| Erişim | Link aç, çiz. Kurulum yok. |
| Paylaşım | Projeyi link ile paylaş/izlet (salt-okunur oynatıcı). |
| Arayüz | Komut paleti (`Ctrl+K`), aranabilir araçlar, bağlama duyarlı paneller. |
| Öğrenme | Etkileşimli ilk-kullanım turu, araç başına kısa ipucu. |
| Geri alma | Sınırsız undo/redo + işlem geçmişi paneli. |
| Dayanıklılık | Otomatik kayıt, çökme sonrası kurtarma, sürümlü dosya formatı. |
| Genişletilebilirlik | Araçlar, katman türleri ve interpolasyonlar eklenti mantığıyla yazılır. |

### Bilinçli olarak kapsam dışı (ilk 1.0 için)
3D katmanlar, hareket takibi, particle sistemi, çoklu kullanıcı eş zamanlı düzenleme, mobil dokunmatik arayüz. Bunlar 1.0 sonrası listesindedir.

### Hukuki notlar (avukat tavsiyesi değildir)
- Moho'nun kodunu, ikonlarını, örnek dosyalarını ve manual metnini kopyalama. Özellik fikirleri ve çalışma mantığı serbest, ifade ve varlıklar değil.
- `.moho` dosyalarını okumaya çalışma (tersine mühendislik gri alandır). Kendi formatını kullan.
- İsim ve logo özgün olsun.
- Üçüncü taraf kütüphanelerin lisanslarını (`LICENSES.md`) takip et.

---

## 1. Teknoloji Kararları

| Konu | Seçim | Gerekçe |
|---|---|---|
| Dil | **TypeScript (strict)** | Büyük kod tabanında tip güvenliği şart. |
| Derleme | **Vite** | Hızlı geliştirme döngüsü. |
| Paket yönetimi | **pnpm workspaces (monorepo)** | Çekirdek, render, arayüz ayrı paketler. |
| Çizim (başlangıç) | **Canvas2D** | Basit, yeterli. Renderer soyut arayüz arkasında olacak. |
| Çizim (sonra) | WebGL / PixiJS veya WebGPU | Performans gerekince renderer değiştirilir, çekirdek dokunulmaz. |
| Arayüz | **Preact veya React** + hafif durum yönetimi | Arayüz çekirdeğe bağımlı, çekirdek arayüze **bağımsız** olacak. |
| Test | **Vitest** (birim), **Playwright** (uçtan uca) | Çekirdek saf fonksiyonlarla test edilir. |
| Depolama | IndexedDB (otomatik kayıt), File System Access API / indirme | Çevrimdışı çalışabilir. |
| Video dışa aktarma | WebCodecs, yedek olarak ffmpeg.wasm | Tarayıcıda kodlama. |
| Ses | Web Audio API | Dalga formu ve oynatma. |
| CI | GitHub Actions | Her commit'te lint + tip kontrolü + test. |

### Önerilen repo yapısı

```
kare/
├─ packages/
│  ├─ core/          # Doküman modeli, komutlar, animasyon değerlendirme (UI'siz, saf TS)
│  ├─ geometry/      # Bezier, kesişim, nokta-eğri matematiği
│  ├─ render/        # Renderer arayüzü + Canvas2D uygulaması
│  ├─ io/            # Dosya formatı, migrasyonlar, dışa aktarma
│  ├─ tools/         # Çizim/kemik/katman araçları (eklenti mantığı)
│  └─ app/           # Web arayüzü (paneller, timeline, kısayollar)
├─ docs/
│  ├─ adr/           # Mimari karar kayıtları (ADR)
│  └─ file-format.md # Dosya formatı şeması ve sürüm geçmişi
├─ CHANGELOG.md
├─ CLAUDE.md         # Claude Code için proje kuralları (aşağıda örnek)
└─ LICENSES.md
```

---

## 2. Mimari İlkeler (Sağlam Altyapının Kalbi)

Bu bölümdeki kararlar sonradan değiştirilmesi en pahalı olanlardır. Aşama v0.1'de kurulmalı.

### 2.1 Çekirdek "headless" olsun
`core` paketi tarayıcıya, DOM'a, Canvas'a bağımlı **olmasın**. Node'da çalışıp test edilebilsin. Böylece:
- Testler hızlı ve deterministik olur.
- Sunucu tarafı render, CLI dışa aktarma ve paylaşım oynatıcısı aynı çekirdeği kullanır.

### 2.2 Doküman modeli = düz veri (JSON'a dönüşebilir)
- Her nesnenin (katman, şekil, nokta, kemik, keyframe) **kalıcı bir ID'si** var (örn. `nanoid`). Dizi indeksiyle referans verme.
- Nesneler birbirine referansla değil **ID ile** bağlanır (kemik bağlama: `boneId`).
- Sınıf yerine düz arayüzler ve saf fonksiyonlar tercih edilir.

### 2.3 Her değişiklik bir Komuttur (Command / Patch)
- Kullanıcı eylemi → `Command` → doküman değişir → geri alma bilgisi saklanır.
- Undo/redo bunun bedavasıdır; ayrıca "işlem geçmişi" paneli ve ileride çok kullanıcılı düzenleme için zemin hazırlar.
- Sürükleme gibi sürekli işlemler tek bir komuta birleştirilir (transaction).

### 2.4 Animasyon = Kanal sistemi
- Animasyonlanabilir her özellik bir **kanal**dır (`Channel<T>`): konum, açı, ölçek, saydamlık, renk, nokta konumu, kemik açısı, smart bone değeri.
- Kanal = sıralı keyframe listesi + her keyframe'de interpolasyon türü.
- **Değerlendirme saf fonksiyon:** `evaluate(document, frame) → ÇözülmüşSahne`. Renderer sadece bu sahneyi çizer. Bu ayrım hem test edilebilirliği hem de dışa aktarmayı çözer.
- Interpolasyonlar bir **kayıt defterinde** (registry): lineer, ease, step, bezier eğrisi, ileride özel olanlar eklenir.

### 2.5 Eklenti mantığı (Registry'ler)
Üç genişleme noktası baştan registry olarak tasarlanır:
- **Araçlar:** `Tool { id, onPointerDown, onPointerMove, onPointerUp, onKey, cursor, ... }`
- **Katman türleri:** vector, group, image, bone, switch, audio...
- **Interpolatörler ve efektler**

Yeni özellik eklemek = yeni modül yazıp kaydetmek, çekirdekte `if/else` zinciri büyütmek değil.

### 2.6 Renderer soyutlaması
```ts
interface Renderer {
  render(scene: ResolvedScene, viewport: Viewport): void;
  hitTest(scene: ResolvedScene, point: Point): HitResult | null;
}
```
Canvas2D ile başla; WebGL'e geçmek sadece yeni bir `Renderer` uygulamasıdır.

### 2.7 Dosya formatı baştan sürümlü
- Her dosyada `formatVersion` alanı bulunur (uygulama sürümünden **bağımsız**).
- Eski sürümü açmak için **migrasyon fonksiyonları zinciri** (`v1→v2→v3`). Her format değişikliği bir migrasyon + test gerektirir.
- Başlangıç: tek `.json`. Sonra: zip konteyner (`project.json` + `assets/`), uzantı örn. `.kare`.
- Bilinmeyen alanları silme, koru (ileri uyumluluk).

### 2.7.1 Örnek taslak dosya şeması (v1)
```json
{
  "formatVersion": 1,
  "meta": { "name": "Deneme", "fps": 24, "width": 1920, "height": 1080, "duration": 240 },
  "layers": [
    {
      "id": "lyr_a1",
      "type": "vector",
      "name": "Gövde",
      "transform": { "x": ch("ch_1"), "y": ch("ch_2"), "rotation": ch("ch_3") },
      "shapes": []
    }
  ],
  "channels": {
    "ch_1": { "keys": [ { "t": 0, "v": 0, "interp": "linear" }, { "t": 24, "v": 100, "interp": "ease" } ] }
  }
}
```
(Şema kasıtlı olarak taslaktır; v0.1'de gerçek tipler `core` içinde tanımlanır ve JSON Schema/Zod ile doğrulanır.)

### 2.8 Performans için erken kararlar
- Sahne değerlendirmesinde sadece değişen kanalları yeniden hesapla (dirty flag).
- Render'ı `requestAnimationFrame` ile sınırla, her fare hareketinde çizme.
- Ağır işleri (dışa aktarma, ses analizi) Web Worker'a taşıyabilecek şekilde saf fonksiyonlar yaz.
- OffscreenCanvas'a geçişe engel olacak global DOM bağımlılığı kullanma.

### 2.9 Kalite güvenceleri
- `strict` TypeScript, ESLint, Prettier.
- Çekirdek için **birim test**: interpolasyon, bezier, komut/undo, migrasyon.
- **Snapshot test:** belirli bir doküman + kare → beklenen `ResolvedScene` (veya görüntü).
- Her migrasyon için "eski dosya açılır ve doğru görünür" testi.
- CI'da hepsi otomatik.

---

## 3. Sürümleme Stratejisi

### 3.1 Uygulama sürümü — Semantic Versioning
- 1.0'a kadar: `0.MINOR.PATCH`. **MINOR** = yeni özellik grubu veya kırıcı değişiklik, **PATCH** = hata düzeltme.
- 1.0 ve sonrası: `MAJOR.MINOR.PATCH`. Kırıcı değişiklik (özellikle dosya formatı) yalnızca MAJOR'da.

### 3.2 Dosya formatı sürümü — ayrı bir sayaç
- `formatVersion` tam sayıdır (1, 2, 3...).
- Her artış: `docs/file-format.md` güncellenir + migrasyon yazılır + test eklenir.

### 3.3 Git akışı
- **Trunk-based:** `main` her zaman çalışır durumda. Kısa ömürlü özellik dalları (`feat/bezier-handles`).
- **Conventional Commits:** `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`
- Sürüm = etiket (`v0.5.0`) + `CHANGELOG.md` girdisi.
- Büyük kararlar için ADR: `docs/adr/0003-renderer-abstraction.md`

### 3.4 Özellik bayrakları
Yarım kalmış özellikleri (örn. smart bones) `main`'e koyup bayrakla gizle. Bayraklar: `flags.ts` içinde tek yerde.

### 3.5 Yayın kanalları (ileride)
`dev` (her commit) → `beta` (etiketli sürümler) → `stable`. Her kanalın dosya formatı uyumluluğu `file-format.md`'de yazılı olmalı.

---

## 4. Sürüm Yol Haritası

> Kutular 4 Aralık 2026'da toplu işaretlendi: v0.1–v1.0 sürümleri yayımlandı ve işleri yapıldı;
> ölçütler o gün tek tek yeniden denetlenmedi.

Zorluk: ★ (kolay) … ★★★★★ (çok zor). Her sürümde **Kabul Kriterleri** geçilmeden bir sonrakine geçme.

---

### v0.1 — Temel İskelet (★★)
**Hedef:** Boş ama sağlam bir temel.

**Kapsam**
- Monorepo, TypeScript strict, lint, test, CI
- `core`: doküman tipleri, ID üretimi, `Command` + undo/redo yığını
- Renderer arayüzü + Canvas2D ile boş sahne çizimi
- Viewport: pan (orta tuş/Space+sürükle), zoom (tekerlek), koordinat dönüşümleri
- Temel kabuk arayüz (üst bar, sol araç çubuğu, merkez tuval, sağ panel yer tutucuları)
- `CLAUDE.md` ve `docs/adr/0001-architecture.md`

**Kabul kriterleri**
- [x] `pnpm test` ve `pnpm build` CI'da yeşil
- [x] Pan/zoom akıcı, zoom imleç etrafında
- [x] Örnek bir komut (ör. "doküman adını değiştir") undo/redo ile çalışıyor (birim testli)
- [x] `core` paketi DOM'a bağımlı değil (Node'da testler çalışıyor)

---

### v0.2 — Vektör Çizim Temelleri (★★)
**Hedef:** Noktalardan şekil çizebilmek.

**Kapsam**
- Araç sistemi (registry): araç seç, aktif araç, imleç, kısayol
- **Nokta Ekle** aracı: tıkla → nokta, noktalar çizgiyle bağlanır
- **Seç** aracı: nokta seçme, kutu seçim, çoklu seçim (Shift)
- **Taşı** aracı: seçili noktaları sürükle, ok tuşlarıyla ince ayar
- Nokta silme, şekli kapatma
- Hit-test (nokta ve çizgi üzerine gelme vurgusu)

**Kabul kriterleri**
- [x] 100 noktalı bir şekil çizilip düzenlenebiliyor
- [x] Her işlem tek bir undo adımıyla geri alınıyor (sürükleme tek adım)
- [x] Hit-test birim testleri var

---

### v0.3 — Bezier Eğriler ve Dolgu (★★★)
**Hedef:** Gerçek vektör çizim.

**Kapsam**
- Bezier kolları (iki kol, simetrik/bağımsız/otomatik yumuşatma)
- Eğri düzenleme aracı (kol sürükle, noktayı "yumuşat/keskinleştir")
- Kapalı şekil dolgusu (düz renk), çizgi rengi ve kalınlığı
- Boya kovası, renk seçici, renk paleti paneli
- Şekil sıralaması (öne/arkaya getir)
- Dolgu kuralı (even-odd / nonzero) ve **delikli şekiller**

**Kabul kriterleri**
- [x] Eğri düzenleme akıcı; render ile hit-test uyumlu
- [x] Geometri paketi için bezier testleri (nokta üzerinde mesafe, bölme, uzunluk)
- [x] İçinde delik olan şekil doğru boyanıyor

---

### v0.4 — Katmanlar (★★★)
**Hedef:** Çoklu katmanlı çalışma düzeni.

**Kapsam**
- Katman paneli: ekle, sil, yeniden adlandır, sürükle-bırak sıralama
- Katman türleri: **vector**, **group**, **image** (PNG/JPG içe aktar)
- Görünürlük, kilit, saydamlık
- Katman dönüşümü: taşı, döndür, ölçekle, **pivot noktası**
- İç içe gruplar (hiyerarşik dönüşüm)
- Katman Dönüştür (transform) aracı

**Kabul kriterleri**
- [x] 3 seviyeli iç içe grup doğru dönüşüyor (birim testli matris hesabı)
- [x] Kilitli/gizli katman düzenlenemiyor
- [x] Tüm katman işlemleri undo/redo'lu

---

### v0.5 — Timeline ve Keyframe (★★★★)
**Hedef:** Programı animasyon programı yapan sürüm.

**Kapsam**
- Kanal sistemi (bkz. 2.4) ve `evaluate(doc, frame)`
- Timeline paneli: kare cetveli, oynatma başlığı, FPS ve süre ayarı
- Oynat/durdur/döngü, kare ileri/geri
- Katman dönüşümü kanalları: konum, açı, ölçek, saydamlık
- **Nokta konumu kanalları** (şekil deformasyonu animasyonu)
- Keyframe: ekle, sil, sürükle, çoklu seçim, kopyala/yapıştır
- Interpolasyon: lineer, ease-in/out, step

**Kabul kriterleri**
- [x] 24 FPS'te 10 saniyelik animasyon oynatılıyor, kare atlamıyor
- [x] `evaluate` için birim testler (keyframe öncesi/sonrası/arasında değerler)
- [x] Timeline'da keyframe sürüklemek undo/redo ile uyumlu
- [x] Nokta animasyonu ile katman animasyonu birlikte çalışıyor

---

### v0.6 — Kaydet / Aç / Dışa Aktar (★★★)
**Hedef:** İşi kaybetmemek ve paylaşabilmek.

**Kapsam**
- Otomatik kayıt (IndexedDB), çökme sonrası kurtarma
- Dosyaya kaydet/aç (`.json`; sonra zip konteyner)
- **Dosya formatı v1 şeması** doğrulaması + migrasyon altyapısı (henüz migrasyon yok ama iskelet var)
- PNG dizisi dışa aktarma
- GIF/WebM dışa aktarma
- MP4 (WebCodecs veya ffmpeg.wasm)
- Salt-okunur **oynatıcı** (`core` + `render` ile, editörsüz) — gömülebilir

**Kabul kriterleri**
- [x] Kaydet → sayfayı yenile → aç: birebir aynı
- [x] Bozuk/eksik dosya açıldığında anlaşılır hata, çökme yok
- [x] Dışa aktarılan video ile editör önizlemesi aynı kare sayısında

> **Milestone — Alpha 1:** Bu noktada işe yarar bir basit animasyon editörün var. Gerçek kullanıcı (örneğin kendin ve birkaç arkadaşın) ile test etmeye başla.

---

### v0.7 — Cila ve Kullanılabilirlik (★★)
**Hedef:** Günlük kullanılabilir hâle getirmek.

**Kapsam**
- Komut paleti (`Ctrl+K`), özelleştirilebilir kısayollar
- İşlem geçmişi paneli
- Panel yerleşimi (yeniden boyutlandır, gizle, kaydet)
- Kopyala/yapıştır (şekil, katman, keyframe)
- İlk-kullanım turu, araç ipuçları
- Koyu/açık tema, erişilebilirlik (klavye ile gezinme)
- Performans profili: 500 şekil, 60 FPS hedefi

**Kabul kriterleri**
- [x] Yeni kullanıcı 5 dakikada bir top zıplatma animasyonu yapabiliyor
- [x] Performans bütçesi dokümante, ölçümü otomatik

---

### v0.8 — Kemik Sistemi: FK ve Bağlama (★★★★)
**Hedef:** Moho'nun asıl gücünün temeli.

**Kapsam**
- **Bone** katman türü
- Kemik ekle/sil/taşı, **hiyerarşi (parent/child)**
- Forward kinematics: kemik dönünce çocuklar döner
- Kemik açısı, uzunluğu, ölçeği kanalları; timeline'da kemik kanalları
- **Manuel bağlama:** vektör nokta/şekil/katmanı kemiğe ata (rijit)
- Kemik adlandırma, renk, görünürlük, "gizli kemik"

**Kabul kriterleri**
- [x] 10 kemikli zincir doğru dönüyor (matris zinciri birim testli)
- [x] Bağlı şekil kemikle birlikte hareket ediyor
- [x] Hiyerarşi değiştirme (parent değiştir) undo edilebiliyor

---

### v0.9 — Kare Kare Animasyon, Switch ve Ses (★★★)
**Hedef:** Geleneksel animasyon ve ağız senkronu.

**Kapsam**
- **Switch katmanı:** aynı yerde, kareye göre farklı çizimler (ağız şekilleri, el pozları)
- Kare kare çizim modu, **onion skin** (önceki/sonraki kareler soluk)
- Ses katmanı: içe aktar, dalga formu gösterimi, oynatmayla senkron
- Manuel lip-sync: ses üzerinde işaretleme ile switch anahtarlama
- Timeline işaretçileri (marker) ve notlar

**Kabul kriterleri**
- [x] Ses ile görüntü senkron (gecikme ölçümü ve toleransı dokümante)
- [x] Onion skin performansı kabul edilebilir

---

### v0.10 — Eğri Editörü ve Gelişmiş Interpolasyon (★★★)
**Hedef:** Hareketin hissini kontrol etmek.

**Kapsam**
- **Motion graph / eğri editörü:** keyframe arası eğriyi görsel düzenle
- Bezier interpolasyon (ease kolları), "bounce", "elastic" hazır ayarları
- Kanal bazlı filtre ve ayrı görünüm
- Keyframe zaman ölçekleme, ripple düzenleme

**Kabul kriterleri**
- [x] Eğri editörü ile ayarlanan eğri, oynatmada birebir yansıyor
- [x] Yeni interpolatör, registry'e çekirdeğe dokunmadan eklenebiliyor (mimari testi)

---

### v0.11 — Gelişmiş Rigging: Flexi-Bind ve IK (★★★★★)
**Hedef:** Esnek, doğal deformasyon.

**Kapsam**
- **Flexi-binding:** noktalar bir veya birden fazla kemikten ağırlıklı etkilenir
- Ağırlık boyama/ayarlama aracı ve görselleştirme
- **Ters kinematik (IK)** ve hedef kemikler (ayağı yere sabitleme)
- Kemik kısıtları (açı sınırı, takip)
- Kemik katmanları arası referans

**Kabul kriterleri**
- [x] Dirsek bükülmesinde şekil bozulmadan makul görünüyor (görsel snapshot testleri)
- [x] IK çözümü kararlı (aşırı uzatma, titreme yok)

---

### v0.12 — Smart Bones / Aksiyonlar (★★★★★)
**Hedef:** Tekrarlanabilir, ayarlanabilir poz sistemi (kendi tasarımınla).

**Mimari fikir**
- **Aksiyon (Action):** kısa bir poz animasyonu (örn. "dirsek bük" 0–30 kare).
- **Smart bone:** değeri (açı veya kaydırıcı) hangi aksiyon karesinin uygulanacağını belirler.
- Aksiyonlar **toplamalı (additive)** karışır; başka kemikleri, noktaları ve katman özelliklerini etkileyebilir.
- "Dial" kontrolleri: kaydırıcı olarak arayüzde gösterilir (göz kırpma, kaş ifadesi).

**Kapsam**
- Aksiyon oluşturma/düzenleme modu
- Smart bone tanımlama, değer aralığı ve aksiyon eşlemesi
- Dial/kaydırıcı paneli
- Aksiyonlar için ayrı timeline

**Kabul kriterleri**
- [x] Bir aksiyon farklı değerlerde doğru karışıyor (birim + görsel test)
- [x] Aksiyon karışımı kanal sistemiyle çakışmadan çalışıyor

---

### v0.13 — Fırça Motoru (★★★★) — ara sürüm
**Hedef:** Çizgilere el çizimi karakteri vermek. Moho'daki PNG fırçalar gibi kendi
görüntülerimizden fırça yapabilmek, ama daha esnek ve animasyonda kararlı.

**Moho'dan alınan fikirler**
- Fırça bir görüntüdür; çizgi boyunca aralıklarla tekrar tekrar basılır (damga).
- Ayarlar: fırça aralığı, çizgi yönüne hizalama, açı titremesi, "kareden kareye
  rastgeleliği azalt" (çizgi her karede titremesin).
- Çizgi rengiyle renklendirme: PNG'nin siyahı çizgi renginde tam opak, beyazı ve saydamı
  görünmez; kapalıyken PNG kendi renkleriyle basılır.
- Moho'da eksik olan ve eklenecekler: boyut/saydamlık titremesi, dağılma, uçlarda incelme,
  fırça önizlemesi ve fırçaların dosyanın içinde taşınması (başka bilgisayarda da açılsın).

**Mimari fikir**
- Damga yerleşimi çekirdekte saf bir fonksiyondur: çizgi yay uzunluğuna göre örneklenir; her
  damganın konumu, boyutu, açısı ve saydamlığı tohumlu rastgele sayılarla hesaplanır. Aynı
  şekil ve kare her zaman aynı damgaları verir; renderer yalnızca damgaları çizer.
- Fırça = görüntü (yerleşik prosedürel veya içe aktarılmış PNG) + varsayılan ayarlar. Şeklin
  stili hangi fırçayı ve hangi ayar değişikliklerini kullandığını tutar.
- İçe aktarılan fırçalar dokümana gömülür (`.kare` paketinde `assets/` altında, JSON'da data
  URL), resim katmanları gibi.

**Kapsam**
- Yerleşik fırçalar: Soft Round (yumuşak kenarlı), Pencil (grenli kurşun kalem), Ink (uçları
  sivrilen mürekkep), Chalk (pürüzlü tebeşir/pastel), Dots (noktalı).
- Fırça ayarları: aralık (çizgi kalınlığının yüzdesi), yöne hizalama, açı titremesi, boyut
  titremesi, saydamlık titremesi, dağılma, başta/sonda incelme, renklendirme, kareden kareye
  rastgeleliği azalt (kapalıyken çizgi her karede değişir: "kaynayan çizgi" efekti).
- PNG'den fırça: dosyadan içe aktar, ad ver, büyükse küçült; fırça kütüphanesi (dokümandaki
  fırçalar), sil/yeniden adlandır.
- Fırça paneli: fırça seçimi, önizleme şeridi, ayarlar; seçili şekillere ve yeni şekillere
  uygulanır.
- Oynatıcı ve video dışa aktarmada aynı görünüm; damga sayısı sınırı ve önbellek.
- Dosya formatı artışı, geçiş, test ve `docs/file-format.md`.

**Kabul kriterleri**
- [x] Aynı şekil ve kare her zaman aynı fırça çizgisini verir (birim test); "rastgeleliği
  azalt" kapalıyken kareler arasında değişir
- [x] Kendi PNG'mizden fırça yapılıp kaydedilip başka oturumda açılabiliyor; renklendirme
  açık/kapalı doğru görünüyor
- [x] Fırçalı çizgiler oynatmada performans bütçesini aşmıyor (yüzlerce damgalı sahne)

---

### v0.14 — Smart Warp / Mesh Deformasyon (★★★★★)
**Hedef:** Kafa dönüşü gibi karmaşık deformasyonlar.

**Kapsam**
- Izgara (mesh) deformasyon katmanı, kontrol noktaları
- Mesh kontrol noktalarını smart bone/dial ile bağlama
- Mesh'in alt katmanları etkilemesi

**Kabul kriterleri**
- [x] 3 pozlu (sol/orta/sağ) kafa dönüşü tek dial ile akıcı çalışıyor

---

### v1.0 — Kararlı Sürüm (★★★)
**Hedef:** Başkalarına güvenle verilebilecek ürün.

**Kapsam**
- **Dosya formatı v1 donduruldu:** eski sürümlerden tüm migrasyonlar test edilmiş
- Belgeler: kullanıcı kılavuzu, eğitim projeleri, kısayol listesi
- Performans bütçesi garanti, büyük proje testi
- Hata raporlama (isteğe bağlı), kullanım istatistiği yok veya açıkça izne bağlı
- Erişilebilirlik ve tarayıcı desteği matrisi (Chrome, Firefox, Safari, Edge)
- Lisans ve gizlilik metinleri

**Kabul kriterleri**
- [x] v0.6'dan itibaren tüm örnek dosyalar v1.0'da açılıyor
- [x] Tüm tarayıcılarda temel iş akışı uçtan uca testten geçiyor

---

### 1.x – 2.0 Rotası (Kasım 2026)
v1.1–v1.9 (Çizgi, Nokta düzenleme, Renk, Görünüm, Zamanlama, Kütüphane, Kemikler, Konuşma ve
metin, Sahne düzeni) tamamlandı. Sonraki rota, Moho'yu temel alıp Toon Boom Harmony ve Adobe
Animate'ten seçilmiş fikirlerle (birebir klon olmadan) hazırlandı. 1.x'te dosya formatı 8 kalır
(ADR 0018): yalnızca isteğe bağlı alanlar. Yeni katman türü gerektirenler 2.0'da toplanır.

**Bilinçli olarak alınmayanlar:** node compositing (katman efektleri ve karışım modları
yeterli), MOV çıktısı (tarayıcı kodlayamaz; MP4/WebM var), AI ile rig ve ara kare üretimi.

#### v1.10 — Kamera ve Derinlik (★★★★)
- Sahne kamerası: kaydırma, yakınlaştırma, döndürme; anahtarlanır, eğri düzenleyicide görünür.
  Editör, oynatıcı ve dışa aktarma kameranın gördüğünü gösterir. Camera aracı.
- Katman derinliği (parallax): kamera hareket edince uzaktaki katman daha az kayar; kameraya
  sabit katman (ör. altyazı) da mümkün.
- **Kabul:** kamera yakınlaştırıp kayarken arka plan ön plandan yavaş kayan bir sahne; videoda
  editördeki gibi görünüyor.

#### v1.11 — Hareket Yolu (★★★)
- Seçili katmanın / kemiğin yörüngesi tuvalde kare noktalarıyla; noktayı sürüklemek o karedeki
  anahtarı değiştirir; noktaların sıklığı yavaşlama/hızlanmayı gösterir.

#### v1.12 — İçe Aktarma (★★★★)
- SVG → vektör şekiller (yol, dolgu, çizgi, gradyan).
- PSD → katmanlar ve gruplarıyla (MIT lisanslı kütüphane; `LICENSES.md`).

#### v1.13 — Çıktı ve Yayın (★★★)
- Kare aralığı (başlangıç/bitiş), her layer comp'u ayrı dışa aktarma (render kuyruğu).
- Tek dosyalık HTML (gömülü oynatıcı) ve temel Lottie çıktısı.

#### v1.14 — Çizim İş Akışı (★★★★)
- Boşlukları kapatan boya kovası, yalnızca editörde görünen taslak (guide) katmanı.
- Araştırma: farklı nokta sayılı iki çizim arasında şekil dönüşümü (shape tween).

#### v2.0 — Format 9 (★★★★★)
- Raster çizim katmanı (eskiz, kare kare boyama), bağlı semboller (bir kez düzenle, her yerde
  değişsin), bir projede birden çok sahne/shot. Format 9 + geçiş + örnek dosya.

#### Sonrası (araştırma)
- Eklenti API'si, gerçek zamanlı ortak çalışma, WebGPU renderer, mobil arayüz, bulut.

### 2.x Rotası: Tablet, Kalem ve Kurulabilir Uygulama (Kasım 2026)
Hedef: kare tablette kullanılabilsin, kalemle çizim hissi iyileşsin, kurulabilir
bir uygulama olsun. Karar (kullanıcıyla konuşuldu): tarayıcı temeli korunur; yerel uygulama
Tauri kabuğuyla gelir, ölçüm gösterirse sıcak noktalar Rust/WebAssembly'ye taşınır. Tam bir
Rust yeniden yazımı ancak tarayıcının aşamadığı bir sınıra çarpılırsa düşünülür. Sıra önemli:
mobil cihazlar zayıf olduğu için önce çizim ekran kartına geçer; paketleme en sona kalır.

#### v2.8 — WebGPU Çizici (★★★★★)
- 1. bölüm: dolgu, çizgi, gradyan, doku, resim, bükülen resim, fırça damgaları (ADR 0051).
- 2. bölüm: efektler (gölge, blur, hareket bulanıklığı), karışım modları, grup saydamlığı,
  maske, yama, metin, not, onion skin. Böylece Safari'de de blur ve gölge.

#### v2.9 — Kalem (★★★★)
- Ara noktalar (getCoalescedEvents) ve tahmin (getPredictedEvents) ile pürüzsüz, gecikmesiz çizgi.
- Eğim ve döndürme → fırça açısı/kalınlığı; basınç eğrisi ayarı.
- Avuç içi reddi (kalem varken dokunma yok sayılır), silgi ucu → Erase, kalem düğmesi.

#### v2.10 — Dokunmatik ve Tablet Arayüzü (★★★★★) — yapıldı
- İki parmakla kaydır/yakınlaştır; iki parmak dokunuş geri al, üç parmak yinele.
- Büyük dokunma hedefleri, tablette katlanabilir paneller (ADR 0052).

Kullanıcı kararı (24 Kasım 2026): kurulum (PWA/Tauri) en sona ertelendi. Aradaki sürümler:

#### v2.11 — Tablet Deneyimini Tamamlama (★★★★) — yapıldı
- İki parmakla tuvali döndürme (görünümde döndürme; çiziciler ve araçlar döndürülmüş görünüme).
- Telefon görünümü kullanıcı kararıyla (24 Kasım 2026) çıkarıldı: kare bilgisayar ve tablet
  içindir.

#### v2.12 — Katman Sırası ve Kostümler (★★★★) — yapıldı
- Çizim sırası anahtarları: katmanların ön/arka sırası karede değişebilsin (kol gövdenin önüne geçer).
- Kostümler (skins): aynı iskelete farklı çizim takımları (ön/arka yüz, farklı kıyafet).

#### v2.13 — Fizik ve İkincil Hareket (★★★★★) — yapıldı
- Kemiklerde takip hareketi (kütle-yay): saç, kuyruk, kulak kendiliğinden sallansın; pişirilebilir.

#### v2.14 — Oyun Motoru Çıktısı (★★★★) — yapıldı
- Sprite sheet (+ JSON), klip geçişleri ve olaylar (adım sesi, efekt tetikleme işaretleri).
- Resimlerde ağırlık boyama (bükülen resimde kemik etkisini fırçayla ayarlama).

#### v2.15 — Spine Tarzı Kemik Kısıtları (★★★★) — yapıldı
- 1. bölüm: IK bükülme yönü ve esneme, dönüşüm kısıtı (açı/konum/ölçek kopyalama), kısıtları
  anahtarlara pişirme.
- 2. bölüm: yol kısıtı (kemik zinciri bir vektör yolu boyunca, konumu canlandırılabilir).

#### v2.16 — Kullanılabilirlik (★★★★)
- Sanatçı gözüyle gözden geçirmenin bulguları (v2.15.3 ciddi sorunları düzeltti).
- 1. bölüm: seçenek çubuğu (çakışma, zıplama, kesik uyarılar), renk seçici (Esc, damlalık,
  son renkler), klavyeyle yakınlaştırma, yeni belgeyi sığdırma, eğri alanı, katman adları,
  koyu tema.
- 2. bölüm: iskelete konan çizimi bağlama önerisi, tuvalde yazı, Layer menüsü, yumuşak
  varsayılan ara değerleme; ikinci sınama turunun bulguları (Warp Mesh uyarısı, warp
  noktalarında Smooth/Sharpen, switch çizim adları, bildirim ve yüzen panel yeri).

#### v2.17 — Örnek projeler (★★★)
- Yeni başlayanlar için eksik örnekler: kare kare çizim (Candle Flame); sonra istenirse dudak
  eşleme, kostüm, fizik.

#### v2.18 — Dudak eşleme örneği (★★★)
- Talking Head: Preston Blair ağız seti, metinden anahtarlanmış switch.

#### v2.19 — Kostüm örneği (★★★)
- Dress Up: üç kostüm, Shirt ve Hat switch'leri.

#### v2.20 — Fizik örneği (★★★)
- Cat Tail: üç kemikli fizikli kuyruk; yalnızca iskelet katmanı anahtarlı.

#### v2.21 — Kurulabilir Uygulama (★★★★) — en son
- 1. bölüm: Tauri kabuğu (`src-tauri/`) ve GitHub Actions'ta Windows, macOS, Linux kurulum
  dosyaları (imzasız; yalnızca GitHub Releases'ta). Sonra: yerel dosya diyalogları (macOS ve
  Linux'ta kaydetme), imzalama, mobil.
- Tarayıcı kurulumu (PWA): çevrimdışı çalışma, dosya açma — zaten var (pnpm app, Install).
- Tauri ile Windows/macOS/Linux kurulum dosyaları; yerel dosya erişimi.
- Tauri ile Android ve iOS (iOS derlemesi için Mac ve Apple geliştirici hesabı gerekir).

#### v2.23 — Türkçe arayüz, kare kare paketi ve animatör istekleri (yayımlandı 3 Aralık 2026)
- Aşağıdaki bekleyen isteklerden 2–3 Aralık'ta yapılanlar ("Yapıldı" notları) bu sürümde
  toplandı: Türkçe arayüz, zaman çizelgesi anahtarları, Liquify, soğan kabuğu, ışık masası,
  resim dizisi, masaüstü hataları, anahtarlanabilir görünürlük, renk efektleri, hız grafiği,
  pozlama tablosu, kemik fiziğinde konum ve ölçek. v2.22 numarası kullanılmadı.

#### v2.24 — Parçacıklar, otomatik renklendirme ve raster boya kovası (yayımlandı 4 Aralık 2026)
- 3–4 Aralık'ta yapılanlar bu sürümde toplandı: parçacık katmanı (format 10) ve devamı (sıklık
  canlandırma, ateş/duman, şekil yayıcı, WebGPU çizimi), renk efektleri WebGPU'da, otomatik
  renklendirme ve hizalama, raster boya kovası, dosya boyut sınırları ve vitest 4, masaüstünde
  sistemin dosya pencereleri, ölçümler ve yarım kalanlar, WebGPU karşılaştırma testinin düzeltmesi.

#### v2.25 — Kendini güncelleyen masaüstü, raster renklendirme, video içe aktarma (yayımlandı 4 Aralık 2026)
- 4 Aralık'ta yapılanlar bu sürümde toplandı: raster otomatik renklendirme ve Alt+tık renk alma,
  dönen/büyüyen parçaların eşlenmesi, video içe aktarma, masaüstünde tek pencere ve kendiliğinden
  güncelleme (kurulum dosyaları imzasız), çizim parçacıklar ve canlı şekil yayıcı, kod sağlığı
  (büyük dosyalar bölündü, arayüz testleri, CI'da Firefox).

#### v2.26 — Fırça motoru, renk paleti, perspektif, ayrıntılı kılavuz (yayımlandı 8 Aralık 2026)
- 7–8 Aralık'ta yapılanlar bu sürümde toplandı: beta/kararlı yayın kanalları, fırça motoru
  (doku, ikili fırça, ıslak boya, Smudge), Photoshop .abr ve Procreate fırça içe aktarma, fırça
  kütüphanesi, renk paleti, UI/UX inceleme listesi, perspektif kılavuzu, Moho gibi Scale Bone
  aracı; Türkçe arayüz şimdilik kaldırıldı, kılavuz Adobe yardımı gibi konu sayfalarına bölündü.

#### v2.27 — Yeni ikonlar, Moho gibi esnetme, 0. kare kurulum karesi (yayımlandı 16 Aralık 2026)
- 8–16 Aralık'ta yapılanlar: tarayıcı sürümü GitHub Pages'te ve README vitrini, kullanıcının
  tasarladığı yeni ikon seti, Ctrl+tık ile çoklu anahtar seçimi, Translate Bone aracı ve bağımsız
  pin, IK hedefinde Squash when closer, Reset stretch, 0. karenin oynatma ve dışa aktarma dışında
  kalması (Duration = son kare).

#### v2.28 — Sağ tık menüleri, Scale aracı, tek Warp aracı (yayımlandı 21 Aralık 2026)
- 16–17 Aralık'ta yapılanlar: programın her yerinde sağ tık menüleri ve yeni menü komutları,
  kullanım incelemesinin 16 maddesi, katman listesinde çoklu seçim, File → Import/Export alt
  menüleri, Simplify gücü ve Scale aracı, Add Point ile yumuşak köşe, seçenek çubuğunda yalnız
  aracın ayarları, Blob/Erase canlı kalınlık, Separate pieces, pürüzsüz Paint Brush, resmin
  üstüne çizilen warp ağı (Draw Mesh ve Warp Mesh tek Warp aracı), tek Shapes düğmesi; Smudge
  ve Liquify kaldırıldı.

### Bekleyen istekler (sürümü henüz belirlenmedi)

Kullanıcının biriktirdiği istekler (26 Kasım 2026). Kullanıcı "başlayalım" deyince birlikte
gözden geçirilip sürümlere bölünecek; o zamana kadar başlanmaz. Yeni maddeler buraya eklenir.

**Zaman çizelgesi**
- Birden fazla anahtarı (keyframe) seçim aracıyla, sürükleyerek kutu içine alıp seçebilmek.
- Yalnızca katman satırlarının kare numaralı alanında fareyle tıklayıp sürükleyince kareler
  arasında gezinebilmek (anahtar seçimiyle karışmasın).
  **Yapıldı (2 Aralık 2026, `feat/timeline-keys`):** kutu seçimi, cetvelde gezinme, sağ tık
  menüsü (ara değerleme, kopyala, yapıştır, sil), üstteki Interpolation listesi kaldırıldı.
  Kopyalama/yapıştırma klavyeyle zaten vardı; menüyle görünür oldu.
- Anahtarları kopyalayıp yapıştırabilmek.
- Anahtar seçilip üstüne sağ tıklanınca ara değerleme (interpolation) türleri bir menüde
  çıksın; üstteki Interpolation açılır listesine gerek kalmasın.

**Çizim**
- Liquify aracı: birden fazla noktayı ya da bir şekli fırçayla itip çekerek biçimlendirmek.
- Şeklin kenarındaki noktalar şekil seçilmedikçe görünmesin; katman seçildikten sonra şekle
  tıklanınca noktaları görünsün.
  **Yapıldı (2 Aralık 2026, `feat/drawing-tools`):** Liquify (7; Push, Twirl, Pinch, Alt ters)
  ve noktalar yalnızca seçili ve üzerine gelinen şekilde (View → Show All Points eskisi gibi).
  Liquify var olan noktaları taşır; az noktalı şekilde nokta ekleme (alt bölme) ileride.

**Animatör gözüyle kullanım incelemesi (16 Aralık 2026; `feat/context-menus` dalında yapıldı, ADR 0085–0086)**
Boş projeden kol çizme, kemik, canlandırma ve kare kare çizim denendi (1366 px genişlikte pencere).
- İlk paket (her gün hissedilen, düşük riskli): (1) zaman çizelgesi oynatma kafasını izlemiyor
  (oynatmada ve End'de kafa görünümün dışında kalıyor); (2) zaman çizelgesi yakınlaşmıyor
  (`FRAME_WIDTH` sabit 12): Ctrl+tekerlek ve "hepsini sığdır"; (3) pencere 800 px'den kısaysa
  kemik araçları araç çubuğunun altında gizli (650 px'de 8, 720 px'de 4 araç) ve kaydırma işareti
  yok; (6) kemik araçlarının uyarısı olmayan "+ Bone" düğmesini söylüyor (`OptionsBar.tsx`):
  çalışan "Add bone layer" düğmesi; (7) iskeletin içindeki çizim etkinken Manipulate Bones
  "kemik katmanı ekle" diyor: iskelete geçsin; (8) sarı uyarı yazıları açık temada okunmuyor
  (kontrast 1,55; en az 4,5 olmalı).
- İkinci paket: (4) çizime tıklayınca katmanı seçilmiyor; (5) çizim iskeletin dışındaysa kemikler
  dönüyor, uyarı yok: kemik katmanı eklerken "içine al ve bağla"; (9) az noktalı çizim esnek
  bağlanınca dirsekten bükülmüyor: söyle ve nokta eklemeyi öner; (10) Shift+N düz katmanda
  sessizce çalışmıyor: kare kare katmana çevirmeyi öner; (11) sağ tık menüleri (aşağıda).
- Sonra: (12) komut paletinde eş anlamlılar (bind, ik, lip sync, tween, smooth); (13) kemik
  ayarlarında Constraints ayrı, katlanabilir bölüm; (14) çoklu katman seçimi; (15) kare aralığını
  döngüde oynatma; (16) çizimi yatay/dikey çevirme.

**Sağ tık menüleri (kullanıcı isteği, 16 Aralık 2026; `feat/context-menus` dalında yapıldı, ADR 0083–0084)**
Yapılmayanlar: sesi kafada bölme (seste başlangıç kaydırması yok: dosya biçimi değişmeli), metni
şekle çevirme (yazı tipinin dış çizgileri gerekir), alt kemikleri birlikte seçme (çoklu kemik
seçimi yok), yalnız bir sahneyi dışa aktarma, sembol çoğaltma, Go to frame penceresi; Curves
zaten değerlere kendisi sığar (Fit curves gereksiz), "Auto handles" yok (Flatten var).
Bugün yalnızca zaman çizelgesinde var (anahtar ve boş satır). `ContextMenu` bileşeni hazır;
tuvalde farenin sağ tuşu boşta. [yeni]: komutu henüz yok; ötekiler var olan komutlara bağlanır.
Kurallar: sağ tık önce altındaki öğeyi seçer (zaten seçiliyse seçimi korur); kısayollar menüde
yazar; en sık işler üstte, silme en altta; uygun olmayan satır gizlenir. Menü tuşu ve Shift+F10
da açar; tablette uzun basma. Kalemin yan düğmesi tuvali kaydırır, öyle kalır.
- Tuval, şekil: Cut, Copy, Paste, Duplicate; Order (To front, Forward, Backward, To back); Flip
  horizontal / vertical [yeni]; Copy style / Paste style [yeni]; Combine (cut holes); Particles
  from shapes; Bind to bone (iskeletin içindeyse); Select layer (imlecin altındakiler) [yeni];
  Delete.
- Tuval, nokta ve kenar: Smooth, Sharpen, Weld; Add point here; Hide edge, Delete edge; Close /
  Open shape; Bind to bone, Unbind; Delete point.
- Tuval, boş yer: Paste; Select all; Select layer [yeni]; Add bone layer; Fit to screen, Actual
  size; Grid, Onion skin, Motion path; Import image; Document settings.
- Tuval, kemik: Add key; Reset bone [yeni], Reset stretch; Copy pose / Paste pose / Paste
  mirrored [yeni], Save pose; Set as IK target for (seçili kemik) [yeni], Remove IK target; Pin
  bone; Hide bone; Select children [yeni]; Rename; Delete bone.
- Tuval, öteki katmanlar: metin (Edit text; Convert to shapes [yeni]), raster (New / Duplicate /
  Clear drawing [temizle yeni]), warp (Fit to content, Reset points), kamera (Add key, Reset
  camera), perspektif (1/2/3 points, Remove), hareket yolu noktası (Go to frame, Interpolation,
  Delete key).
- Katman listesi: Rename, Duplicate, Copy, Paste; Group, Ungroup [yeni]; Put in bone layer [yeni]
  (bağlama seçeneğiyle), Bind to; Show/Hide, Lock, Show only this [yeni]; Raise, Lower; Blend &
  effects, Layer time, Follow path, Depth; Guide; Convert to symbol, Convert to frame-by-frame
  [yeni]; Add to library; Delete. Listenin boş yeri: bütün yeni katman türleri, Paste, Expand /
  Collapse all [yeni].
- Kemik listesi: tuvaldeki kemik menüsü, artı Change parent ve Color.
- Switch ve raster çizimleri: Show from this frame, Edit; New, Duplicate; Hold for 1/2/3 frames
  [yeni]; Auto-color from previous; Rename; Delete.
- Zaman çizelgesi, anahtar (var: Interpolation, Copy, Paste, Delete): Cut [yeni], Duplicate to
  current frame [yeni], Reverse keys [yeni], Select all on this row / to the right [yeni], Easing
  settings, Go to frame.
- Zaman çizelgesi, boş satır (var: yeni anahtarların ara değerlemesi, Paste): Add key here, New
  drawing here, Add marker here, Insert / Remove frames [yeni].
- Cetvel: Add marker; Set duration here; Loop from here / to here / Clear loop range [yeni]; Zoom
  to fit [yeni]; Go to frame [yeni].
- Katman adı (zaman çizelgesi): katman listesindeki menü, artı Select all its keys [yeni].
- İşaretçi: Edit, Go to, Delete. Klip: Go to start, Repeat / Speed, Duplicate [yeni], Edit action,
  Delete. Ses: Mute, Volume, Split at playhead [yeni], Move start here, Lip-sync from audio, Remove.
- Curves: Interpolation, Flatten / Auto handles [yeni], Copy, Paste, Delete; boş yer: Fit curves
  [yeni], Speed graph.
- Araç çubuğu: How to use (kılavuz sayfası) [yeni], Change shortcut. Aynı satırdaki araçlar.
- Sahneler: Rename, Duplicate, Move, Export this scene [yeni], Delete. Semboller: Insert, Edit,
  Detach, Rename, Delete. Aksiyonlar, pozlar, katman takımları, kostümler, kitaplık, fırçalar,
  palet renkleri: Apply / Insert, Rename, Duplicate [bazıları yeni], Delete.
- Sayı alanı: Reset to default [yeni], Add / Remove key, Copy value, Paste value [yeni]. Yazı
  alanlarında tarayıcının kendi menüsü kalır.

**Animatör araştırmasından (Moho kullanıcılarının istekleri, 26 Kasım 2026)**
Kullanıcı 3D dışa aktarma dışındakilerin hepsini onayladı; zamanla eklenecek.
- Anahtarlanabilir görünürlük: katmanı ya da kemiği belli karede gizleyip göstermek (Moho'da
  var).
  **Yapıldı (3 Aralık 2026, `feat/keyed-visibility`):** göz düğmesi 0. kare dışında anahtar
  yazar (Alt+tık her karede); kemik listesinde göz: kemiğe bağlı katmanlar ve bütün noktaları
  ona bağlı şekiller gizlenir (ADR 0064).
- Renk efektleri: ton, doygunluk, parlaklık, renklendirme, ışıma (glow); şimdilik yalnızca
  gölge, bulanıklık ve hareket bulanıklığı var.
  **Yapıldı (3 Aralık 2026, `feat/color-effects`):** beşi de canlandırılabilir katman kanalı
  (ADR 0065). WebGPU çizici renk efektli sahnede Canvas2D'ye düşüyor; WebGPU desteği ileride.
- Parçacıklar: yağmur, kar, toz, kıvılcım (Moho'da parçacık katmanı var); ateş, duman gibi
  organik efektlere ilk adım.
  **Yapıldı (3 Aralık 2026, `feat/particles`):** parçacık katmanı (format 10, ADR 0066); dört
  hazır ayar, nokta/çizgi/kare; durumsuz benzetim. Sonra: sıklığı canlandırmak, WebGPU çizimi,
  bir şekli yayıcı yapmak, parçacık olarak çizim kullanmak.
- Pozlama tablosu (X-sheet) görünümü; PDF olarak yazdırılabilir.
  **Yapıldı (3 Aralık 2026, `feat/xsheet`):** Animation → Exposure Sheet…; switch ve raster
  katmanlarında çizim adı ve tutma çizgisi, öteki katmanlarda anahtarlar, Action (işaretçiler)
  ve Sound sütunları; satıra tıklayınca kareye gider; Print… yalnızca tabloyu basar.
- Kemik fiziğini dönmenin yanında konum ve ölçeğe genişletmek (Moho 14 Bone Dynamics gibi).
  **Yapıldı (3 Aralık 2026, `feat/bone-physics`):** Physics altında Swing (kapatılabilir),
  Position (pin kemiklerde de) ve Scale; her birinin sertliği ve sönümü; Bake hepsini yazar.
- Birleşik anahtar satırı: bir grubun ya da iskeletin içindeki bütün anahtarları tek satırda
  görüp birlikte taşımak (kare'nin bunu ne kadar yaptığı başlarken kontrol edilmeli).
  **Zaten vardı (3 Aralık 2026'da kontrol edildi):** zaman çizelgesinde kapalı grup ya da
  iskelet satırı içindeki bütün katman ve kemiklerin anahtarlarını özetler; oradaki anahtarı
  sürüklemek, kopyalamak, silmek o karedeki hepsini birlikte etkiler.
- Curves görünümünde hız grafiği.
  **Yapıldı (3 Aralık 2026, `feat/speed-graph`):** Curves'te Speed düğmesi; kare başına
  değişim, kesikli sıfır çizgisi; anahtarlar seçilir, sürüklenmez.

**Kare kare paketi (kullanıcı özellikle önemsiyor, 26 Kasım 2026)**
Moho'nun en çok eleştirilen yanı serbest çizim ve kare kare animasyon (Lost Marble forumu:
"Moho Pro 13.5 FBF Test + Thoughts", "Freehand and lag"; Joel Mayer'in temizleme videosu).
Sıra önemli: önce ölçüm.
1. Ölçüm: kare'nin kalemini Moho'nun bilinen üç sorununa karşı sistemli denemek (çizgi
   ucunda kıvrılma, dağınık birleşimler, kopuk noktalar) ve uzun bir kare kare işte hızı
   ölçmek; sorun çıkarsa önce onları düzeltmek.
   **Yapıldı (2 Aralık 2026), bulgular:**
   - İyi: uç kıvrılması yok, kopuk nokta yok, nokta sayısı az (100 pikselde 2–3), el
     titremesi ve seyrek (hızlı) örnekler sorunsuz; çıkan eğri yumuşak yollarda elin yolundan
     en fazla 1–3 piksel sapıyor.
   - **Sorun 1 — keskin köşeler yuvarlanıyor:** V ve Z gibi köşeli çizimlerde eğri köşeden
     25–30 piksel taşıyor ya da köşeyi kesiyor (200 piksellik çizgide). Nedeni: kalem bütün
     noktaları otomatik kollu (`auto`) yapıyor; köşe noktası da yumuşak oluyor. Çözüm: dönüş
     açısı büyük noktaları köşe (`corner`) yapmak. Moho'daki "dağınık birleşim" şikâyetinin
     kare'deki karşılığı bu.
   - Kalem kalkarken çizilen küçük kanca olduğu gibi kalıyor (doğru, ama istenirse uçlarda
     küçük kancalar ayıklanabilir).
   - **Sorun 2 — uzun kare kare işte yavaşlık:** 240 çizim (10 sn) × 30 çizgi: sahne
     hesaplaması kare başına 45 ms (24 fps için tüm bütçe 41 ms; çizim de eklenince oynatma
     takılır), soğan kabuğu ±5 ile kare başına yaklaşık 0,5 sn. Süre çizim sayısıyla doğru
     orantılı (24 çizimde 4,4 ms): switch'in gizli çizimleri de her karede hesaplanıyor.
     Çözüm: görünmeyen switch çizimlerinin şekillerini hesaplamamak. Moho'daki "kare kare
     yavaşlıyor" şikâyetinin aynısı.
   - Küçük: otomatik kayıt her değişiklikte belgenin tamamını yazıyor (bu örnekte JSON olarak
     78 MB, .kare olarak 7,8 MB); çok büyük işlerde takılma yapabilir, ölçülmeli. Çizgi ekleme
     (0,3 ms) ve açma (0,3–0,5 sn) sorunsuz. Tuval çizimi (render) bu turda ölçülmedi.
   **Düzeltildi (2 Aralık 2026, `feat/fbf-fixes`):** kalem sert dönüşleri köşe noktası yapıyor
   (V/Z sapması 25–30 pikselden 0'a); kıpırdamayan çizimler önbellekte (240 çizimde kare başına
   45 ms → yaklaşık 1 ms, soğan kabuğu ±5 ile 0,5 sn → 8 ms).
2. Soğan kabuğunu güçlendirmek: ana hatlar modu, ayarlanabilir renk ve saydamlık, karelere ya
   da çizimlere göre gösterme, hangi katmanların gösterileceğini seçme (şimdi renk ve saydamlık
   sabit, en fazla 5 kare).
   **Yapıldı (2 Aralık 2026, `feat/onion-skin`):** ±N ▾ menüsünde çizimlere göre sayma
   (switch ve raster), Active/All katmanlar, ana hatlar, renkler, saydamlık. Ayrıca hata:
   hayaletler sahnenin en altına çizildiği için opak arka plan onları örtüyordu; artık etkin
   katmanın hemen altına çiziliyor.
3. Çizimler arasında hızlı geçiş (ışık masası, Toon Boom'daki gibi): bir tuşla önceki/sonraki
   çizime bakıp geri dönmek.
   **Yapıldı (2 Aralık 2026, `feat/light-table`):** Shift+, / Shift+. ve zaman çizelgesinde iki
   düğme; kısa basış gider, 300 ms'den uzun basılı tutunca bırakınca geri döner (switch ve
   raster).
4. Kaba çizimi resim dizisi olarak içe aktarmak; kare zamanlaması sonradan değiştirilebilir.
   **Yapıldı (2 Aralık 2026, `feat/image-sequence`):** File → Import Image Sequence…; sayıya göre
   sıralama, tek raster katmanı (çizim başına bir resim, switch anahtarlarıyla), başlangıç
   karesi, her resmin süresi, kılavuz seçeneği; farklı boyutlar ilk resme sığdırılır.
5. Daha sonra, büyük iş: boyayı bir çizimden sonrakine taşıyan otomatik renklendirme (TVPaint
   CTG, CACANi gibi).
   **Yapıldı (3 Aralık 2026, `feat/auto-color`):** Animation menüsünde önceki çizimden ve
   sonraki bütün çizimlere; örnek noktalarla oylama, boya kovasının boşluk kapatması, bütün
   alanlar tek ızgarada (1920 genişlikte 12 alanlı çizim yaklaşık 0,2 sn). Büyük hareketlerde
   hizalama da yapıldı (`feat/auto-color-align`): iki çizimin çizgilerini en çok örtüştüren kayma
   kaba ve ince aramayla bulunur. Kalan: dönme ve ölçek; raster çizimler (önce raster boya kovası
   gerekiyor, kare'de yok).

**Otomatik renklendirmenin devamı (kullanıcı ekledi, 4 Aralık 2026)**
- Raster boya kovası: raster katmanda çizgilerle kapalı bir alanı tıklayarak boyamak. Raster
  çizimlerde otomatik renklendirmenin ön koşulu.
  **Yapıldı (4 Aralık 2026, `feat/raster-fill`):** Paint Bucket raster katmanda da çalışıyor;
  tıklanan renge benzemeyen pikseller duvar, Close gaps payıyla boşluk kapatma, dolgu çizginin
  2 piksel altına girer (yumuşak kenarda dikiş kalmaz), renkli alan yeniden boyanır, çizgi
  dışı arka planı doldurur. Kalan: raster çizimlerde otomatik renklendirme; Alt+tık ile
  pikselden renk alma.
  **Raster otomatik renklendirme yapıldı (4 Aralık 2026, `feat/raster-auto-color`):** aynı iki
  menü komutu raster katmanda; kağıt en yaygın renk, mürekkep kağıda bitişik ince piksellerin
  baskın renkleri, alanlar boşluk payıyla, oylar hizalanarak; tam HD çizim ~0,25 sn.
  **Alt+tık ile pikselden renk alma yapıldı (4 Aralık 2026, `feat/raster-pick`).**
- Dönme ve ölçek: iki çizim arasında dönen ya da büyüyüp küçülen kısımlar için daha akıllı
  eşleme (şimdiki hizalama yalnızca kaydırmayı buluyor).
  **Yapıldı (4 Aralık 2026, `feat/auto-color-shapes`):** örtüşme zayıfsa (alanın yarısından
  azı) alan, ikinci dereceden momentlerle (alan, merkez, yayılma, uzunluk; dönme ve ölçekten
  bağımsız) önceki çizimin en benzer boyalı alanıyla eşlenir; belirsizse eski kural. Vektör ve
  raster. Resmin kenarına değen arka plan biçimle eşlenmez.

**Parçacıklar ve efektlerin devamı (kullanıcı ekledi, 4 Aralık 2026)**
- Parçacık sıklığını canlandırmak (ör. yağmuru yavaşça dindirmek).
  **Yapıldı (4 Aralık 2026, `feat/particle-rate`):** `rate` katman kanalı (format değişmedi);
  doğumlar sıklığın toplamını izler, kanal başına önbellek; paneldeki Rate anahtar yazar,
  zaman çizelgesinde Particle rate satırı.
- Parçacıkları WebGPU çizicide çizmek.
  **Yapıldı (4 Aralık 2026, `feat/webgpu-effects`):** parçacık başına örnekli dörtgen, biçim
  piksel başına uzaklıkla; ölçüm sahnesi `particles`, Canvas2D'den fark %0,001.
- Bir şekli parçacık yayıcısı yapmak.
  **Çizimi parçacık olarak kullanmak da yapıldı (4 Aralık 2026, `feat/particle-sprites`):**
  Shape → Drawing; `sprite` alanı (layerId, spin/heading), canlı bağ, kaynak katmanın bu karedeki
  şekilleri; iki çizicide de (WebGPU farkı 0,18). Eski sürümler kare çizer.
  **Yapıldı (4 Aralık 2026, `feat/shape-emitter`):** Layer → Particles from Selected Shapes;
  şekiller çokgen olarak kopyalanır (`emitterShape`, format değişmedi), içinde ya da kenarında
  doğar; yeni katman kaynağın dönüşümünü alır.
  **Canlı bağ yapıldı (4 Aralık 2026, `feat/live-emitter`):** `emitterShape.source` (katman ve
  şekil kimlikleri); her karede bağlı şekiller bu karedeki halleriyle, iki katmanın kayıtlı
  dönüşümleri arasında çevrilerek yeniden kurulur (değişmedikçe önbellekte); kaynak yoksa kopya.
- Ateş ve duman hazır ayarları.
  **Yapıldı (4 Aralık 2026, `feat/fire-smoke`):** iki hazır ayar; yumuşaklık için katmana
  bulanıklık (ateşe ışıma) ekler, başka hazır ayar seçilince değiştirilmemişse kalkar. Format
  değişmedi.
- Renk efektlerini WebGPU çizicide çizmek (şimdi renk efektli sahnede Canvas2D'ye düşüyor).
  **Yapıldı (4 Aralık 2026, `feat/webgpu-effects`):** renk geçişi (renklendirme, ton,
  doygunluk, parlaklık) bulanıklıktan önce, ışıma birleştirmede; ölçüm sahnesi `colorFx`, fark
  %0,21. Not: `large` sahnesi bu değişiklikten önce de %1,06 (e2e eşiği %1) farklı çıkıyor.

**Fırça motoru ve fırça içe aktarma (kullanıcı ekledi, 7 Aralık 2026)**
Photoshop ve Procreate fırçalarını içe aktarabilmek; önce kare'nin fırçaları onların
özelliklerini taşıyabilsin. Sıra (kullanıcı onayladı):
1. Raster fırçası kare fırçalarını kullansın (uç görüntüsü, aralık, titremeler).
   **Yapıldı (7 Aralık 2026, `feat/raster-brush-tips`):** `polylineStamps` (vektörle aynı damga
   hesabı), önizleme de fırçayla; silgi yuvarlak kaldı.
2. Fırça dokusu (grain): vektör ve raster; kağıda sabit ya da çizgiyle kayan, ölçek, yoğunluk.
   **Yapıldı (7 Aralık 2026, `feat/brush-grain`, ADR 0071):** isteğe bağlı `grain` alanı (format
   10 kaldı); yerleşik Paper/Canvas/Noise/Rough ya da resim; kâğıt ve damga kipi. WebGPU'da
   dokulu sahne Canvas2D'ye düşüyordu; **7 Aralık 2026'da (`feat/brush-gaps`) WebGPU da çiziyor**
   (çizgi Canvas2D ile önbellekli görüntüye basılır, doku olarak çizilir).
3. İkili fırça (dual brush): ikinci uç ana çizgiyi oyar; vektör ve raster.
   **Yapıldı (7 Aralık 2026, `feat/dual-brush`, ADR 0072):** isteğe bağlı `dual` alanı (format 10
   kaldı); kesişim ve oyma; doku ile birlikte; WebGPU da çiziyor (`feat/brush-gaps`).
4. Islak boya / renk karışımı: yalnızca raster (vektörde her karede yeniden çizildiği için
   kıpırdar); ayrıca parmakla yayma (Smudge) aracı.
   **Yapıldı (7 Aralık 2026, `feat/wet-paint`, ADR 0073):** isteğe bağlı `wet` alanı (karışım, su,
   tükenme); Smudge (8) ve Strength%. Karışım bırakınca hesaplanır, önizleme fırça renginde.
5. Photoshop `.abr` içe aktarma (uçlar, ayarlar, doku ve ikili fırça).
   **Yapıldı (7 Aralık 2026, `feat/abr-import`, ADR 0074):** ag-psd'nin `readAbr`'ı; uç açı/
   yuvarlaklık/çevirme görüntüye işlenir, kıl ve aşınan uçlar yaklaşık; doku Grain'e (desen
   doküman dokusu), ikili fırça, karıştırıcıda ıslak boya; seçme penceresi. ag-psd test
   dosyalarıyla denendi (simple, tilt depoda).
6. Procreate `.brush` / `.brushset` içe aktarma.
   **Yapıldı (7 Aralık 2026, `feat/procreate-import`, ADR 0075):** kendi ikili plist /
   NSKeyedArchiver okuyucusu, zip fflate; Shape.png (beyaz boya), Grain.png → Grain; Jay
   Versluis'in CC0 fırçalarıyla denendi (Plain Stitch depoda).
7. İnternetten ücretsiz fırçalarla deneme (her dosya için kullanıcıya ad, kaynak, boyut sorulur).
   **Büyük ölçüde yapıldı (7 Aralık 2026):** ag-psd'nin 4 .abr örneği (MIT) ve Jay Versluis'in 5
   Procreate fırçası (CC0) kullanıcı onayıyla indirildi ve denendi. Yeni sürüm Procreate
   .brushset örneği yok (kullanıcının dosyasıyla denenmeli).
9. Küçük eksikler (kullanıcı istedi, 7 Aralık 2026, `feat/brush-gaps`): Raster Silgi fırçayla siler;
   ıslak boya ve Smudge canlı önizleme, doku ve ikili fırçayla; doku parlaklık/karşıtlık ve
   Photoshop doku kipleri; Procreate birleşik fırça iki fırça; WebGPU doku ve ikili fırça.
8. Fırça kütüphanesi (kullanıcı istedi): kare ile gelen telifsiz fırçalar.
   **Yapıldı (7 Aralık 2026, `feat/brush-library`):** 10 CC0 fırça (Catherine'in Cat's Basics'inden
   5, Kenney Particle/Splat'ten 5), public/brush-library + library.json; Fırçalar penceresinde
   tıklayınca projeye eklenir. Procreate içe aktarma yeni setlerle düzeltildi.
2. adımda format artmadı (eski sürümler yok sayıyor); 3–4 için de önce bu yol denenecek.

**Animatör önerileri (7 Aralık 2026)**
- Renk paleti (renk modelleri, takımlar). **Yapıldı (7 Aralık 2026, `feat/color-palette`, ADR 0076).**
- Ara poz yardımcısı (breakdown kaydırıcısı), simetri kılavuzu, storyboard / animatik modu,
  kare kare otomatik ara çizim: önerildi, başlatılmadı.
- Perspektif kılavuzu: **Yapıldı (8 Aralık 2026, `feat/perspective`, ADR 0077).** Perspective
  aracı (9), 1/2/3 nokta, Kalem/Boya Fırçası/Raster Silgi çizgileri kılavuza yapışır.
- İnceleme (drawover, yorum): **yapılmayacak (8 Aralık 2026, kullanıcı kararı).** Moho'daki gibi
  notlar ayrı bir katmana çizilir; katman dışa aktarmada gizlenir.

**UI/UX inceleme listesi (7 Aralık 2026; kullanıcı istedi; hepsi yapıldı ya da incelendi, 8 Aralık 2026)**
Bu oturumda eklenen özellikler (fırça motoru, içe aktarma, kütüphane, ıslak boya, Smudge, palet,
beta kanalı) bir animatörün gözüyle. Öncelik: Y yüksek, O orta, D düşük.
- Y: Raster araçlarında (Boya Fırçası, Silgi, Smudge) boyut yalnızca [ ] ile değişiyor, hiçbir
  yerde görünmüyor; seçenek çubuğundaki "Genişlik" vektör kalınlığı ve raster'da etkisiz.
  Raster araçlarında "Boyut" alanı göster, "Genişlik"i gizle. **Yapıldı (7 Aralık 2026, `feat/ui-review`).** Her aracın kendi boyu; tercih olarak saklanır.
- Y: Fırça penceresi modal ve Uygula/İptal istiyor; kare'nin geri kalanında alanlar yazarken
  anında uygulanıyor (canlı alanlar kuralı). Fırça ayarlarını yüzen, canlı bir panele taşı (tek
  geri alma adımı); tuvalde sonucu görerek ayarla. **Yapıldı (7 Aralık 2026, `feat/ui-review`).** Yüzen Fırçalar paneli.
- Y: Açıklamaların çoğu yalnızca fare üstüne gelince çıkan ipucu (title); tablette ve kalemle
  görünmüyor (doku kipleri, ikili fırça, ıslak boya, palet takımları). Kısa satır içi açıklama ya
  da "?" bilgi düğmesi. **Yapıldı (7 Aralık 2026, `feat/ui-review`).** "?" düğmesi (InfoTip): fırça ayarları ve renk takımları.
- Y: Fırçalar penceresi yalnızca küçük ⚙ simgesiyle açılıyor; kütüphane ve içe aktarma onun
  içinde gizli. Pencere menüsünde "Fırçalar…" komutu (komut paletinde de bulunur) ve görünür bir
  "Fırçalar" düğmesi. **Yapıldı (7 Aralık 2026, `feat/ui-review`).**
- O: Aç/Kapat menü komutları (Beta güncellemeleri, kendiliğinden güncelleme denetimi, soğan
  kabuğu…) durumlarını göstermiyor; onay işareti göster. **Yapıldı (7 Aralık 2026, `feat/ui-review`).** Dil seçimi de.
- O: Silgi ve Smudge, Boya Fırçası'nın fırçasını paylaşıyor; Silgide başka fırça isteyen sürpriz
  yaşar. Her raster aracı kendi fırçasını hatırlasın (ya da açık bir "Boya Fırçasıyla aynı"). **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).** Fırçalar panelinde "Same brush as Paint Brush" kutusu.
- O: Palet panelindeki renk kutusu işletim sisteminin renk seçicisi (input type=color);
  kare'nin kendi seçicisinden (son renkler, damlalık, hex) farklı. kare'nin seçicisini kullan. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).** Seçici satırın altında açılır.
- O: Palet takımının ad kutusu, takım seçimiyle "Yeni takım" arasında; neyi düzenlediği belirsiz.
  Takımlar için ayrı satırlar ya da "Yeniden adlandır" düğmesi. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).** Rename düğmesi.
- O: Seçili şeklin hangi palet rengine bağlı olduğu panelde vurgulanmıyor; seçicideki küçük
  nokta tek işaret. Bağlı satırı panelde işaretle; seçicide bağlı örneğin adını yaz. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).**
- O: Fırça kütüphanesinde yalnızca uç simgeleri var, ad ve çizgi önizlemesi yok (Sparkle, Cloud
  ne çizer?). Simgenin altında ad ve küçük çizgi önizlemesi; projede zaten varsa işaret. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).** Proje fırçaları da kart.
- O: "Yüklenen fırçalar" ikili fırçaların yardımcı uçlarıyla ("X (dual tip)") ve birleşik
  fırçaların parçalarıyla kalabalıklaşıyor. Yardımcı uçları gizle ya da grupla; çok fırçada arama. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).** "Second tips" grubu; 12 fırçadan sonra arama.
- O: Fırça ve doku dosyaları uygulamanın üstüne sürükle-bırak ile içe aktarılamıyor; menüde de
  yok (yalnızca Fırçalar penceresinde). Dosya menüsünde "Fırça İçe Aktar…" ve sürükle-bırak. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).** Başka dosya bırakılınca sayfa artık terk edilmiyor.
- O: Düğme etiketi "(.abr, .brushset)" diyor, .brush da açılıyor; etiket eksik. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).**
- D: Islak boya ve dokulu fırçalar için hazır ayarlar yok (Kuru fırça, Sulu boya, Kâğıtta kara
  kalem); kullanıcı her şeyi baştan ayarlıyor. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).** Beş hazır ayar.
- D: Palet örnekleri seçicide yalnızca renk; renk körlüğünde ad önemli. Örnek adlarını göster. **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).**
- D: Seçenek çubuğu Kalem ve Boya Fırçası'nda kalabalık (basınç, yatıklık, yumuşatma, iki renk,
  genişlik, fırça düğmeleri); dar ekranda ve tablette taşıyor. Grupla ya da katlanabilir yap. **İncelendi (8 Aralık 2026):** taşmıyor, satırlara kırılıyor (768 px'de 4 satır). Grupları bir arada tutmak Sahne düğmesiyle çakıştı; geri alındı. Katlanabilir çubuk ileride.
- D: Uzun ıslak boya vuruşlarında önizleme her harekette bütün izi yeniden basıyor; büyük
  fırçada gecikebilir (ölç; gerekirse yalnızca son kısmı yeniden bas). **Yapıldı (8 Aralık 2026, `feat/ui-review-2`).** Ölçüldü: 600 damgalık Smudge izi her harekette ~400 ms; şimdi yalnızca yeni damgalar (~10 ms), pikseller aynı. İncelme, kâğıt dokusu ve ikili fırçada hâlâ bütün iz.

- Üst çubuktaki geri al / yinele düğmeleri sağ uçta fark edilmiyor: menülerin hemen sağına,
  Help'ten sonraya taşınsın (kullanıcı ekran görüntüsüyle istedi, 26 Kasım 2026).
  **Yapıldı (3 Aralık 2026, `fix/desktop-bugs`).**

**Hatalar**
- File → Preview çalışmıyor (kullanıcı bildirdi, 26 Kasım 2026). Büyük olasılıkla masaüstü
  uygulamasında: Preview oynatıcıyı `window.open(..., "_blank", "noopener")` ile yeni pencerede
  açıyor ve Tauri kabuğu bunu açmıyor (ADR 0060'ta "denenmedi" diye not edilmişti). Önce
  tarayıcıda da bozuk mu bakılmalı.
  **Düzeltildi (3 Aralık 2026, `fix/desktop-bugs`):** tarayıcıda çalışıyordu; masaüstünde
  oynatıcı yeni bir Tauri penceresinde açılıyor (ADR 0063). 2.25.1 kurulumunda Windows'ta denendi, çalışıyor (7 Aralık 2026).
- Kaydedilmemiş değişiklik varken pencere kapatılınca uyarı çıkmıyor, program kapanıyor
  (kullanıcı bildirdi, 26 Kasım 2026; büyük olasılıkla masaüstü uygulaması). Tarayıcıdaki
  `beforeunload` uyarısı Tauri penceresinde çıkmıyor; kabuğun pencere kapatma olayı
  (`CloseRequested`) yakalanıp kare'nin kendi "kaydedilmemiş değişiklik" penceresi sorulmalı.
  Otomatik kayıt çalışmayı saklıyor olmalı; yeniden açınca geri gelip gelmediği denenmeli.
  **Düzeltildi (3 Aralık 2026, `fix/desktop-bugs`):** masaüstünde Kaydet / Kaydetme / İptal
  sorusu; kapanmadan önce taslak otomatik kayda yazılıyor. Tarayıcıda soru yok (otomatik kayıt
  geri getiriyor). 2.25.1 kurulumunda Windows'ta denendi, çalışıyor (7 Aralık 2026).

**Güvenlik incelemesinden kalanlar (2.21.1)**
- vitest'i 4.x'e yükseltmek (açıklar yalnızca geliştirme araçlarında).
- Dosya açarken boyut sınırı (aşırı büyük zip ya da PSD sekmeyi çökertmesin).
  **İkisi de yapıldı (3 Aralık 2026, `fix/file-limits`):** vitest 4.1.12; dosya 512 MB, açılmış
  paket 1 GB / 20 000 dosya, PSD 100 milyon piksel. ESLint uyarıları da kapandı (3 Aralık 2026,
  `chore/eslint-audit`): typescript-eslint 8.74 (minimatch 11), cross-spawn 7.1.2; pnpm audit temiz.

**Liste dışında kalanlar (2 Aralık 2026 taraması, kullanıcı hepsini ekledi)**

_Dil_
- Türkçe arayüz: arayüz tamamen İngilizce; yerel diller çeviri olarak eklenecek (CLAUDE.md).
  Çeviri altyapısı ve Türkçe metinler.

_Masaüstü uygulaması_
- macOS ve Linux'ta .kare açma/kaydetme hiç denenmedi; gerekirse sistemin dosya pencereleri
  (Tauri dialog/fs eklentisi).
  **Yapıldı (3 Aralık 2026, `feat/desktop-files`):** masaüstünde her sistemde yerel pencereler
  (açma, kaydetme, dışa aktarma, kütüphane); yalnızca seçilen dosyalar okunup yazılır (ADR 0067).
  2.25.1 kurulumunda Windows'ta denendi, çalışıyor (7 Aralık 2026).
- Tek pencere: uygulama açıkken başka bir dosyaya çift tıklayınca ikinci pencere açılıyor
  (single-instance).
  **Yapıldı (4 Aralık 2026, `feat/desktop-single-window`):** tauri-plugin-single-instance;
  ikinci açılışın dosyası launch-file olayıyla açık pencereye, pencere öne gelir. 2.25.1 kurulumunda Windows'ta denendi, çalışıyor (7 Aralık 2026).
- Otomatik güncelleme: yeni sürüm çıkınca haber versin/indirsin.
  **Haber verme yapıldı (4 Aralık 2026, `feat/desktop-single-window`, ADR 0068):** günde bir
  GitHub API'sine sürüm sorgusu, bildirimde İndir düğmesi (opener, yalnızca sürüm sayfaları),
  Help menüsünden şimdi denetle / kapat; CSP'de tek dış adres api.github.com.
  **Kendiliğinden indirip kurma yapıldı (4 Aralık 2026, `feat/auto-update`, ADR 0069):**
  kullanıcı kararı: güncelleme kendisi kurulsun, kurulum dosyaları imzalanmasın. Tauri updater +
  process; latest.json sürüm sayfasında; güncelleme imza anahtarı GitHub gizli değeri
  TAURI_SIGNING_PRIVATE_KEY (kullanıcı ekler; anahtar dosyası kullanıcının bilgisayarında).
  deb/rpm'de sürüm sayfası bildirimi.
- Kurulum dosyalarını imzalama (ücretli sertifika ve Apple hesabı; kullanıcı kararı).
  **Karar (4 Aralık 2026): imzalanmayacak.**
- Mobil (Android, iOS) — ertelendi.

_Ölçülmemiş ya da yarım kalanlar_
- Uzun kare kare işte tuval çizimi (render) hızını ölçmek.
- Otomatik kayıt çok büyük belgelerde takılma yapıyor mu ölçmek.
- Soğan kabuğunun arka plan düzeltmesini WebGPU çizicide denemek.
- Liquify: fırçanın altına kendiliğinden nokta ekleme (az noktalı şekiller yumuşak bükülsün).
- Kalem: kalem kalkarken oluşan küçük uç kancalarını ayıklama (isteğe bağlı).
  **Beşi de yapıldı (3 Aralık 2026, `feat/measurements`):** çizim 240×30 kare kare işte iki
  çizicide de 60 fps (render 0,3–1,6 ms); otomatik kayıt resimli 70 MB belgede 84 ms kilitliyordu,
  büyük dosyalar ayrı saklanınca 23 ms; WebGPU soğan kabuğu arka planın üstünde, Canvas2D ile
  aynı (%0,06 piksel fark); Liquify seyrek kenarlara nokta ekliyor; kalem uç kancalarını
  kesiyor. Ayrıntılar docs/performance.md.

_Eksik özellikler_
- Video içe aktarma (MP4 → kareler); şimdilik önce resim dizisine çevirmek gerekiyor.
  **Yapıldı (4 Aralık 2026, `feat/video-import`):** File → Import Video…; tarayıcının <video>
  öğesiyle belgenin kare hızında sarılarak kareler JPEG olarak okunur, importRasterSequence ile
  tek raster katmanı; aralık, birerli–dörderli, yarı boyut, kılavuz; en çok 1000 kare; süresi
  yazılmamış WebM (ekran kaydı) için süre ileri sarılarak bulunur.
- Yayın kanalları: deneme (beta) ve kararlı sürüm ayrımı (bölüm 3.5'te planlanmıştı).
  **Yapıldı (7 Aralık 2026, `feat/release-channels`, ADR 0070):** beta etiketi `vX.Y.Z-N`, GitHub
  pre-release; Help → Toggle Beta Updates; beta kanalında sürüm etiketi kabukta denetlenip o
  sürümün latest.json'ı kullanılır. Ayrıca src-tauri değişince GitHub'da `cargo check`.

_Kod sağlığı_
- 1000 satırı geçen dosyaları bölmek (webgpu/renderer.ts, scene.ts, editor.ts,
  BonePanel.tsx, App.tsx).
  **Yapıldı (4 Aralık 2026, `chore/code-health`):** davranış değişmeden bölündü; scene 609, webgpu/renderer 637,
  editor 996, App 962, BonePanel 867, Timeline 980, canvas2d 869 satır. document.ts (tipler) ve trPanels.ts
  (sözlük) bilerek bölünmedi.
- Arayüz bileşenlerine test eklemek.
  **Yapıldı (4 Aralık 2026):** happy-dom + Testing Library; NumberField, video içe aktarma penceresi, parçacık paneli.
- Uçtan uca testleri Firefox'ta da çalıştırmak (`pnpm test:e2e:all`).
  **Yapıldı (4 Aralık 2026, `chore/code-health`):** yerelde açılmadığı için CI'da (Linux, e2e-firefox işi).
- Yol haritasının ilk sürümlerindeki işaretsiz kontrol kutularını temizlemek (işler yapıldı).
  **Yapıldı (4 Aralık 2026, `chore/code-health`):** 45 kutu işaretlendi, bölüm başlarına not.

---

### 1.0 Sonrası (ana fikirler)
- Fizik (kütle-yay, takip hareketi), kamera araçları
- Eklenti API'si (dışarıdan araç/katman türü yükleme)
- Gerçek zamanlı işbirliği (komut modeli buna uygun, CRDT/OT araştırması)
- SVG/PSD içe aktarma, Lottie dışa aktarma
- WebGPU renderer, mobil/tablet arayüzü
- Bulut proje saklama ve paylaşım

---

## 5. Claude ile Çalışma Yöntemi

### 5.1 `CLAUDE.md` örneği (repo köküne koy)

```markdown
# Proje Kuralları (kare)

- Dil: TypeScript strict. `any` yasak; gerekirse `unknown` + doğrulama.
- `packages/core` DOM/Canvas/React'e bağımlı OLAMAZ.
- Doküman modeli düz veridir; nesnelere ID ile referans ver.
- Her kullanıcı eylemi bir Command'dır ve undo/redo desteklemelidir.
- Animasyon değerleri `evaluate(doc, frame)` saf fonksiyonundan gelir.
- Yeni araç/katman/interpolatör = registry'ye kayıt, çekirdekte if/else değil.
- Dosya formatı değişirse: formatVersion artır + migrasyon + test + docs/file-format.md.
- Her PR: test + CHANGELOG girdisi. Conventional Commits kullan.
- Mimari karar değişirse docs/adr'ye yeni kayıt ekle.
- Üçüncü taraf kod/varlık kopyalama; lisans kontrolü yap.
```

### 5.2 Her sürüm için akış
1. **Planla:** Claude'dan o sürümün veri modeli değişikliklerini ve dosya listesini yazılı olarak çıkarmasını iste. Sen onaylamadan kod yazdırma.
2. **Küçük adımlarla ilerle:** "Nokta Ekle aracı" gibi tek bir özellik iste.
3. **Önce test:** Çekirdek mantık (bezier, interpolasyon, migrasyon) için testleri birlikte yazdır.
4. **Tarayıcıda dene:** Her adımın sonunda elle test et, hatada konsol çıktısını yapıştır.
5. **Sürüm bitince:** `CHANGELOG.md`, etiket, `file-format.md` güncelle.
6. **Refactor penceresi:** Her 2–3 sürümde bir "yeni özellik yok, kod temizliği" turu yap.

### 5.3 İlk istem (v0.1 için örnek)

> "TypeScript strict, pnpm workspaces, Vite kullanan bir monorepo kuralım. Paketler: `core`, `geometry`, `render`, `io`, `tools`, `app`. `core`'da önce sadece şunlar olsun: doküman tipleri (ID'li), `Command` arayüzü ve undo/redo yöneticisi, Vitest ile testleri. `core` DOM'a bağımlı olmasın. Önce klasör yapısını, paket bağımlılıklarını ve yazacağın tipleri açıkla; ben onaylayınca kodu yaz."

### 5.4 Dikkat edilecek tuzaklar
- "Hepsini bir seferde yaz" isteklerinden kaçın; dağınık kod üretilir.
- Claude farklı oturumlarda farklı isimlendirme kullanabilir; `CLAUDE.md` ve ADR'ler tutarlılığı korur.
- Yapay zekanın ürettiği kodu **sen anlamadan** birleştirme. Özellikle matematik (matris, bezier) için test şart.
- Her sürüm sonunda çalışan bir sürümü etiketle; bozulursa geri dönebilirsin.

---

## 6. Riskler ve Önlemler

| Risk | Önlem |
|---|---|
| Kapsam şişmesi | Sürüm kabul kriterleri; 1.0 dışı özellikler listesi |
| Mimari bozulma | ADR'ler, `CLAUDE.md`, düzenli refactor turları |
| Dosya formatı kırılması | Ayrı `formatVersion`, migrasyon testleri |
| Performans | Erken profil, renderer soyutlaması, dirty flag |
| Telif/marka | Özgün isim, varlık ve kod; lisans takibi |
| Motivasyon kaybı | Alpha 1 (v0.6) ile erken kullanılabilir ürün |

---

## 7. Hızlı Başlangıç Kontrol Listesi

> Proje kuruldu ve v0.1.0 etiketlendi (Kasım 2026); kutular sonradan işaretlendi.

- [x] Proje adı ve repo
- [x] `CLAUDE.md` ve `docs/adr/0001-architecture.md`
- [x] Monorepo + CI (v0.1)
- [x] `core`: doküman tipleri + Command/undo
- [x] Canvas2D renderer + pan/zoom
- [x] İlk etiket: `v0.1.0`
