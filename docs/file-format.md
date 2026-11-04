# Dosya formatı

Dosya formatı sürümü (`formatVersion`) uygulama sürümünden bağımsız bir tam sayıdır.
Her artışta bu belge güncellenir, bir migrasyon fonksiyonu ve testi eklenir.

## Sürüm geçmişi

| formatVersion | Uygulama | Değişiklik                                                                             |
| ------------- | -------- | -------------------------------------------------------------------------------------- |
| 1             | v0.6     | İlk kararlı biçim.                                                                     |
| 2             | v0.8     | Kemik katmanı (`type: "bone"`), kemik kanalları ve kemiğe bağlama.                     |
| 3             | v0.9     | Switch katmanı, `animation.switches`, ses izleri (`audio`) ve işaretçiler (`markers`). |
| 4             | v0.10    | Anahtarlara isteğe bağlı geçiş ayarları (`params`); yeni geçiş türleri.                |
| 5             | v0.11    | Kemik etki alanı (`strength`), esnek bağlama, ağırlıklar ve kemik kısıtları.           |
| 6             | v0.12    | Aksiyonlar (`actions`): kemik açısıyla sürülen poz animasyonları.                      |
| 7             | v0.13    | Fırçalı çizgiler (`style.brush`) ve içe aktarılmış fırçalar (`brushes`).               |
| 8             | v0.14    | Warp katmanı (`type: "warp"`): alt katmanları büken ızgara (Smart Warp).               |

Geçiş 1 → 2: `animation` nesnesine boş `bones: {}` eklenir; başka bir şey değişmez.
Geçiş 2 → 3: `animation` nesnesine boş `switches: {}`, dokümana boş `audio: []` ve
`markers: []` eklenir; başka bir şey değişmez.
Geçiş 3 → 4: yapı değişmez (yeni alan isteğe bağlıdır); yalnızca sürüm artar.
Geçiş 4 → 5: her kemiğe `strength: length × 0,5` eklenir (alanı olan kemiğe dokunulmaz).
Eski dosyalarda esnek bağ olmadığından görünüm değişmez.
Geçiş 5 → 6: dokümana boş `actions: []` eklenir.
Geçiş 6 → 7: dokümana boş `brushes: []` eklenir; mevcut çizgiler düz kalır.
Geçiş 7 → 8: yapı değişmez (yeni katman türü eski dosyalarda yoktur); yalnızca sürüm artar.

## formatVersion 8

v0.6 ile kesinleşen biçime v0.8'de kemikler, v0.9'da switch katmanı ve ses, v0.10'da anahtar
geçiş ayarları, v0.11'de esnek bağlama ve kemik kısıtları, v0.12'de aksiyonlar, v0.13'te fırçalar, v0.14'te warp katmanı eklendi. Tip tanımı `packages/core/src/document.ts` (`KareDocument`), doğrulama
şeması `packages/io/src/schema.ts`. Bundan sonraki her değişiklik `formatVersion`'ı artırır ve
`packages/io/src/migrate.ts` içine bir geçiş ekler.

### Dosya türleri

- **`.kare`** — zip arşivi: `project.json` (aşağıdaki JSON) ve `assets/` klasörü. Resim
  katmanlarının `src` alanı pakette `assets/<katmanId>.png` gibi bir yoldur; açılırken dosya
  içeriğine çevrilir.
- **`.json`** — aynı JSON tek dosyada; resimler `src` içinde data URL olarak.

### Doğrulama kuralları

- Şemadaki tüm alanlar zorunlu ve belirtilen türde olmalı; bilinmeyen alanlar korunur.
- Katman, şekil, kontur, nokta (warp ızgara noktaları dahil) ve kemik kimlikleri doküman
  genelinde tekildir.
- Warp ızgarasında `(cols + 1) × (rows + 1)` nokta bulunur.
- Kemiğin `parentId`'si aynı kemik katmanındaki bir kemik (veya `null`) olmalı; kemik ağacında
  döngü olamaz.
- Kanal anahtarları kare numarasına göre artan sırada ve tekildir.
- `formatVersion` bu sürümün desteklediğinden büyükse dosya açılmaz.

```json
{
  "formatVersion": 8,
  "id": "doc_x8k2m1q9z0ab",
  "meta": { "name": "Adsız", "fps": 24, "width": 1920, "height": 1080, "duration": 240 },
  "animation": {
    "layers": {
      "lyr_3fj9a0c1b2de": {
        "x": {
          "keys": [
            { "frame": 0, "value": 0, "interpolation": "ease" },
            { "frame": 24, "value": 600, "interpolation": "linear" }
          ]
        }
      }
    },
    "points": {},
    "switches": {},
    "bones": {}
  },
  "layers": [
    {
      "id": "lyr_3fj9a0c1b2de",
      "type": "vector",
      "name": "Katman 1",
      "visible": true,
      "locked": false,
      "opacity": 1,
      "transform": {
        "x": 0,
        "y": 0,
        "rotation": 0,
        "scaleX": 1,
        "scaleY": 1,
        "pivotX": 960,
        "pivotY": 540
      },
      "shapes": [
        {
          "id": "shp_q1w2e3r4t5y6",
          "style": {
            "fill": "#ffc83d",
            "stroke": "#16171b",
            "strokeWidth": 4,
            "fillRule": "evenodd"
          },
          "contours": [
            {
              "id": "ctr_a1",
              "closed": true,
              "points": [
                {
                  "id": "pt_a1",
                  "x": 0,
                  "y": 0,
                  "mode": "corner",
                  "handleIn": { "x": 0, "y": 0 },
                  "handleOut": { "x": 0, "y": 0 }
                },
                {
                  "id": "pt_a2",
                  "x": 100,
                  "y": 0,
                  "mode": "smooth",
                  "handleIn": { "x": -20, "y": -30 },
                  "handleOut": { "x": 40, "y": 60 }
                },
                {
                  "id": "pt_a3",
                  "x": 50,
                  "y": 80,
                  "mode": "auto",
                  "handleIn": { "x": 0, "y": 0 },
                  "handleOut": { "x": 0, "y": 0 }
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

- `animation` (dokümanın en üst düzeyinde):
  `{ "layers": { "<katmanId>": { "x": Kanal, "rotation": Kanal, ... } }, "points": { "<noktaId>": Kanal }, "bones": { ... } }`.
  Kanal: `{ "keys": [{ "frame": 0, "value": 0, "interpolation": "linear" }, ...] }` — anahtarlar
  kareye göre sıralı ve tekil. Katman özellikleri: `x`, `y`, `rotation`, `scaleX`, `scaleY`,
  `opacity` (sayı). Nokta kanalının değeri `{ "x": .., "y": .. }`. Geçiş türleri: `linear`,
  `ease`, `ease-in`, `ease-out`, `step`, `bezier`, `bounce`, `elastic`, `back`; bilinmeyen tür
  doğrusal sayılır. Anahtarda isteğe bağlı `params` (sayı dizisi) o anahtardan sonrakine
  geçişin ayarlarıdır; yoksa türün varsayılanları kullanılır: `bezier` için CSS
  `cubic-bezier` gibi `[x1, y1, x2, y2]` (varsayılan `[0.42, 0, 0.58, 1]`), `elastic` için
  `[genlik, periyot]` (`[1, 0.3]`), `back` için `[taşma]` (`[1.70158]`). Kanalı olan özellik
  değerini kanaldan alır, katmandaki/noktadaki değer yok sayılır.
- `layers`: alttan üste çizim sırası. `shapes`: aynı katmanda alttan üste.
- Her katmanda `opacity` (0–1) ve `transform` bulunur:
  `{ "x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 1, "pivotX": 960, "pivotY": 540 }`.
  `rotation` derecedir; pivot katmanın kendi koordinatındadır. Dönüşüm sırası: pivot etrafında
  ölçek, pivot etrafında döndürme, sonra (x, y) kadar taşıma.
- Katman türleri: `vector` (`shapes`), `group` (`children`: alt katmanlar, alttan üste),
  `image` (`src`: data URL, `width`, `height`; resim katman koordinatında (0,0)–(width,height)
  alanını kaplar), `bone` (`bones`: iskelet, `children`: alt katmanlar, grup gibi), `switch` ve `warp`
  (aşağıda).
- Warp katmanı: `{ "type": "warp", "children": [...], "mesh": { "x", "y", "width",
"height", "cols", "rows", "points": [{ "id", "x", "y" }, ...] } }`. Alt katmanlar grup gibi
  taşınır ve ızgarayla bükülür. Dinlenme ızgarası `x, y, width, height` dikdörtgenini (warp
  katmanının koordinatında) `cols × rows` (1–32) eşit hücreye böler; `points` köşelerin
  kayıtlı konumlarıdır, satır satır (soldan sağa, yukarıdan aşağı). Izgara noktaları şekil
  noktaları gibi `animation.points` kanallarıyla ve aksiyonlarla canlandırılır. Her alt
  vektör katmandaki nokta, kemik dönüşümünden sonra, köşelerin dinlenmeden farkının
  Catmull-Rom bikübik ara değeri kadar taşınır (ızgara dışındaki köşeler kenardan doğrusal
  uzatılır; ızgara dışındaki nokta en yakın kenarın farkını alır). Kollar bükümün o noktadaki
  türeviyle döner. İç içe warp katmanlarında önce içteki uygulanır. Resim katmanları da
  bükülür: resmin alanı uzun kenarda 24 hücrelik bir ızgaraya bölünür, köşeleri aynı bükümle
  taşınır ve her hücre iki üçgen olarak çizilir.
- `audio`: ses izleri, `{ "id", "name", "src", "startFrame", "volume", "muted" }`. `src` JSON'da
  data URL, `.kare` paketinde `assets/<sesId>.<uzantı>` (mp3, wav, ogg, m4a, aac, weba, flac).
  `startFrame` sesin başladığı kare (≥ 0), `volume` 0–1. Ses çizilmez; oynatmayla çalınır.
- `markers`: zaman çizelgesi işaretçileri, `{ "id", "frame", "label", "note" }`. Sıra önemsizdir.
- Switch katmanı: `{ "type": "switch", "children": [...], "current": "<katmanId>" | null }`. Her
  karede alt katmanlarından yalnızca biri görünür: `animation.switches[<switchId>]` kanalı
  varsa o karedeki değer (alt katman kimliği), yoksa `current`, o da yoksa veya alt katman artık
  yoksa dizideki son (en üstteki) alt katman. Switch kanalı değerleri karışmaz: bir anahtar bir
  sonrakine kadar geçerlidir (anahtarlara `"step"` yazılır).
- Kemik: `{ "id", "name", "parentId", "x", "y", "angle", "length", "scale", "color", "hidden",
"strength" }`.
  Kök kemiğin `x`, `y`'si katman koordinatında, `angle`'ı katmana göredir; çocuk kemikte ise
  ebeveyn kemiğin koordinatındadır (x ekseni ebeveyn boyunca, ebeveynin başlangıcından).
  `angle` derece; kemik başlangıcından `length` boyunca uzanır; `scale` kemiği ve çocuklarını
  orantılı ölçekler. Kemiğin katmandaki matrisi: ebeveyninin matrisi × taşı(x, y) ×
  döndür(angle) × ölçekle(scale). `color` `#rrggbb`; `hidden` kemik editörde gizlenir.
  `strength` (≥ 0, canlandırılmaz) esnek bağlamadaki etki alanının yarıçapıdır, kemik
  biriminde (boy gibi ölçekten önce); 0 olan kemik esnek bağlı noktaları etkilemez.
  İsteğe bağlı `constraints` (canlandırılmaz): `minAngle` / `maxAngle` (derece, ebeveyne göre
  açı sınırı), `follow: { "boneId", "ratio" }` (açıya, izlenen kemiğin kendi açısının dinlenme
  açısından farkı × `ratio` eklenir), `target: { "boneId", "chain", "softness"? }` (IK: kemik
  ve `chain − 1` üst kemiği, kemiğin ucu hedef kemiğin başlangıcına uzanacak şekilde döner;
  `softness` 0–0,5, zincir boyunun bu oranlık son bölümünde uç hedefe yumuşakça yaklaşır).
  Sıra: takip, sınır, IK (dizideki sırayla). Hedef zincirdeki bir kemik ya da zincirin üst
  ucunun alt kemiği olamaz; geçersiz veya var olmayan kemiğe başvuran kısıt yok sayılır.
  Kanallar kemiğin kendi değerlerini verir; kısıtlar dinlenme duruşunu değiştirmez.
- `animation.bones`: `{ "<kemikId>": { "x": Kanal, "y", "angle", "length", "scale" } }`.
  Kayıtlı değerler dinlenme duruşudur.
- Kemik katmanında isteğe bağlı `layerBindings` (`{ "<katmanId>": "<kemikId>" }`) ve
  `pointBindings` (`{ "<noktaId>": "<kemikId>" }`): katı bağlama. Bağlı katman veya nokta,
  kemiğin dinlenme duruşundan o kareye dönüşümüyle (`kemik(kare) × kemik(dinlenme)⁻¹`, kemik
  katmanı koordinatında) taşınır. Kemik veya hedef artık yoksa bağ yok sayılır. Bir katman
  en yakın üst kemik katmanına bağlanır.
- Kemik katmanında isteğe bağlı `flexiBindings` (`{ "<vektörKatmanId>": ["<kemikId>", ...] |
null }`, liste boş olamaz, `null` tüm kemikler) esnek bağlamadır, ve `pointWeights`
  (`{ "<noktaId>": { "<kemikId>": 0–1 } }`) boyanmış ağırlıklardır. Noktanın dönüşümü
  ağırlıklı toplamdır: `Σ wᵢ·Dᵢ + (1 − Σ wᵢ)·I` (toplam 1'i aşarsa ağırlıklar 1'e
  bölünür; eksik pay noktayı yerinde tutar). Öncelik: `pointBindings` > `pointWeights` >
  `flexiBindings`. Esnek bağlı katmanda boyanmamış noktanın ağırlıkları dinlenme duruşunda
  (0. karedeki katman dönüşümleri ve kayıtlı nokta konumlarıyla) hesaplanır: kemik parçasına
  uzaklık `d`, yarıçap `r = strength × kemiğin dinlenme ölçeği` için `1 / (1 + (d/r)⁸)`;
  sonra toplamı 1 olacak şekilde bölünür ve %0,1'den küçükler atılır.
- `actions`: aksiyonlar, `{ "id", "name", "duration", "animation", "driver" }`. `animation`
  ana animasyonla aynı yapıdadır (`switches` kullanılmaz); kareler 0..`duration`. `driver`
  `{ "boneId", "from", "to" }` ya da `null` (etkisiz): kemiğin kendi açısı (ana kanallardan,
  aksiyon ve kısıtlar uygulanmadan) `from`'dan `to`'ya giderken aksiyon 0'dan `duration`
  karesine doğrusal ilerler, aralık dışında uçta kalır. Aksiyonun etkisi kanallarının o
  karedeki değerinin 0. kareye göre farkıdır; kemik değerlerine (kısıtlardan önce), nokta
  konumlarına (kemik dönüşümünden önce) ve katman özelliklerine eklenir, aksiyonların
  farkları toplanır. Kemik kendi sürdüğü aksiyondan etkilenmez. Aksiyon kimlikleri de
  doküman genelinde tekildir.
- Şekil stilinde isteğe bağlı `brush: { "id", "settings" }`: çizgi düz değil fırçayla
  basılır. `id` kayıttaki fırçanın kimliği (yerleşikler `builtin:soft-round`,
  `builtin:pencil`, `builtin:ink`, `builtin:chalk`, `builtin:dots`); bilinmeyen fırça düz
  çizgi olarak çizilir. `settings`: `spacing` (damgalar arası, çizgi kalınlığının yüzdesi),
  `align` (yöne hizala), `angleJitter` (derece), `sizeJitter`, `opacityJitter` (0–1),
  `scatter` (kalınlığın katı), `taperStart`, `taperEnd` (0–0,5, açık çizgi uzunluğunun oranı),
  `tint` (çizgi rengiyle renklendir), `stable` (`true`: her kare aynı; `false`: rastgelelik
  her karede değişir). Damgaların rastgele değerleri şeklin kimliğinden türeyen tohumla
  üretilir.
- `brushes`: içe aktarılmış fırçalar, `{ "id", "name", "src", "width", "height",
"defaults" }`. `src` JSON'da data URL, `.kare` paketinde `assets/<fırçaId>.png`; `width` ve
  `height` piksel; `defaults` fırça seçilince şekle kopyalanan ayarlar (`settings` ile aynı
  alanlar). Renklendirmede pikselin opaklığı, saydamlığı × (1 − parlaklık) olur: siyah opak,
  beyaz görünmez. Fırça kimlikleri de doküman genelinde tekildir.
- Noktalar katmanın kendi koordinatındadır.
- Kollar (`handleIn`, `handleOut`) noktaya göre bağıldır; sıfır vektör kol yok demektir. İki
  komşu kol da sıfırsa parça düz çizgidir, değilse kübik bezierdir.
- `mode`: `corner` (kollar bağımsız), `smooth` (aynı doğrultu), `symmetric` (ayna), `auto`
  (kollar komşulardan hesaplanır; kayıtlı kollar yok sayılır).
- Kapalı konturda son nokta ilk noktaya bağlanır. Yalnızca kapalı konturlar doldurulur; bir
  şeklin tüm kapalı konturları birlikte, `fillRule`'a göre doldurulur (iç kontur delik olabilir).
- Renkler `#rrggbb`; `fill` veya `stroke` için `null` "yok" demektir.
