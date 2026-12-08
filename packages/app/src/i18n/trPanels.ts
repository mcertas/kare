import type { Catalog } from "./index";

/** Türkçe: paneller, diyaloglar, zaman çizelgesi, tur ve iletiler (v2.23, 2. bölüm). */
export const trPanels: Catalog = {
  // ── Genel ───────────────────────────────────────────────────────────────
  OK: "Tamam",
  Cancel: "İptal",
  Continue: "Devam",
  Apply: "Uygula",
  Add: "Ekle",
  Remove: "Kaldır",
  Insert: "Ekle",
  Import: "İçe aktar",
  "Import…": "İçe aktar…",
  Export: "Dışa aktar",
  Update: "Güncelle",
  Set: "Ayarla",
  Name: "Ad",
  Label: "Etiket",
  Show: "Göster",
  Hide: "Gizle",
  Lock: "Kilitle",
  Unlock: "Kilidi aç",
  Expand: "Genişlet",
  Collapse: "Daralt",
  Next: "İleri",
  Back: "Geri",
  Play: "Oynat",
  Pause: "Duraklat",
  Stop: "Durdur",
  Auto: "Otomatik",
  All: "Tümü",
  Active: "Etkin",
  None: "Yok",
  none: "yok",
  Copied: "Kopyalandı",
  Reload: "Yeniden yükle",
  "Something went wrong": "Bir şeyler ters gitti",
  "No {name}": "{name} yok",
  "Add {name}": "{name} ekle",
  "Close {name}": "{name} kapat",
  "Delete {name}": "{name} sil",
  "Update {name}": "{name} güncelle",
  "Export {name}": "{name} dışa aktar",
  "Remove {name}": "{name} kaldır",
  "Use {color}": "{color} kullan",
  "{name} color": "{name} rengi",
  "Double-click to rename": "Yeniden adlandırmak için çift tıkla",
  "Unsaved changes": "Kaydedilmemiş değişiklikler",
  "Drawing canvas": "Çizim tuvali",
  "Tablet controls": "Tablet denetimleri",
  "Command palette": "Komut paleti",
  "No matching commands": "Eşleşen komut yok",
  px: "px",
  fr: "kr",
  "{n} fr": "{n} kr",
  frames: "kare",
  "{n} frames": "{n} kare",
  "{n} scenes": "{n} sahne",
  "{n} shape": "{n} şekil",
  "{n} shapes": "{n} şekil",
  "{n} bone": "{n} kemik",
  "{n} bones": "{n} kemik",
  "{n} instance": "{n} örnek",
  "{n} instances": "{n} örnek",
  "{n} picture": "{n} resim",
  "{n} pictures": "{n} resim",
  "{n} picture bends": "{n} resim bükülür",
  "{n} pictures bend": "{n} resim bükülür",
  "{n} switch layer": "{n} switch katmanı",
  "{n} switch layers": "{n} switch katmanı",
  "{n} masked group": "{n} maskeli grup",
  "{n} masked groups": "{n} maskeli grup",
  "{n} merged group": "{n} birleştirilmiş grup",
  "{n} merged groups": "{n} birleştirilmiş grup",
  "{n} left out with [ignore]": "{n} tanesi [ignore] ile dışarıda bırakıldı",
  "{n} hidden left out": "{n} gizli katman dışarıda bırakıldı",
  "{n} picture updated": "{n} resim güncellendi",
  "{n} pictures updated": "{n} resim güncellendi",
  "added: {names}": "eklenen: {names}",
  "no longer in the file (kept): {names}": "artık dosyada yok (korundu): {names}",

  // ── Kopyala / kes ───────────────────────────────────────────────────────
  "Copied {n} shape.": "{n} şekil kopyalandı.",
  "Copied {n} shapes.": "{n} şekil kopyalandı.",
  'Copied layer "{name}".': '"{name}" katmanı kopyalandı.',
  "Cut {n} shape.": "{n} şekil kesildi.",
  "Cut {n} shapes.": "{n} şekil kesildi.",
  'Cut layer "{name}".': '"{name}" katmanı kesildi.',

  // ── Katmanlar paneli ────────────────────────────────────────────────────
  Layers: "Katmanlar",
  "Vector layer": "Vektör katmanı",
  "Layer group": "Katman grubu",
  "Image layer": "Resim katmanı",
  "Raster layer": "Raster katman",
  "Symbol layer": "Sembol katmanı",
  "Bone layer": "Kemik katmanı",
  "Warp layer": "Bükme katmanı",
  "Text layer": "Metin katmanı",
  "Note layer (not exported)": "Not katmanı (dışa aktarılmaz)",
  "Guide layer": "Kılavuz katman",
  "Guide layer (editor only, not exported)":
    "Kılavuz katman (yalnızca düzenleyicide, dışa aktarılmaz)",
  "Guide layer: shows only while editing. Double-click to rename":
    "Kılavuz katman: yalnızca düzenlerken görünür. Yeniden adlandırmak için çift tıkla",
  "Couldn't open the image. Choose a PNG or JPG file.":
    "Resim açılamadı. PNG ya da JPG dosyası seç.",
  "Expand group": "Grubu genişlet",
  "Collapse group": "Grubu daralt",
  "Uses {names}. Click to open {panel}.": "{names} kullanılıyor. {panel} açmak için tıkla.",
  "Layer settings in use: {names}": "Kullanılan katman ayarları: {names}",
  "New vector layer": "Yeni vektör katmanı",
  "New group": "Yeni grup",
  "New group: drag layers into it": "Yeni grup: katmanları içine sürükle",
  "Duplicate layer": "Katmanı çoğalt",
  "Duplicate the active layer": "Etkin katmanı çoğalt",
  "Delete layer": "Katmanı sil",
  "Delete the active layer": "Etkin katmanı sil",
  "Move up": "Yukarı taşı",
  "Move down": "Aşağı taşı",
  "More layer types": "Diğer katman türleri",
  "More layer types: bone, switch, warp, raster, guide, note, image":
    "Diğer katman türleri: kemik, switch, bükme, raster, kılavuz, not, resim",
  "Skeleton: draw bones with Add Bone (N), then drag layers into it":
    "İskelet: Kemik Ekle (N) ile kemik çiz, sonra katmanları içine sürükle",
  "Shows one of its layers at a time: mouth shapes, poses, frame-by-frame drawings":
    "Katmanlarından bir seferde birini gösterir: ağız biçimleri, pozlar, kare kare çizimler",
  Warp: "Bükme",
  "Select a layer first: Warp wraps the active layer in a bendable mesh":
    "Önce bir katman seç: Bükme, etkin katmanı bükülebilir bir ağa sarar",
  "Wraps the active layer in a bendable mesh; drag its points with Warp Mesh (G)":
    "Etkin katmanı bükülebilir bir ağa sarar; noktalarını Bükme Ağı (G) ile sürükle",
  "Paint pixels with Paint Brush (5) and Raster Eraser (6); one drawing per frame for frame-by-frame animation":
    "Boya Fırçası (5) ve Raster Silgi (6) ile piksel boya; kare kare animasyon için her karede bir çizim",
  "For sketches and reference drawings: shows faded while editing, never in exports":
    "Eskizler ve referans çizimler için: düzenlerken soluk görünür, dışa aktarımda hiç görünmez",
  Note: "Not",
  "A sticky note for yourself or your team; shows only while editing, never in exports":
    "Kendin ya da ekibin için yapışkan not; yalnızca düzenlerken görünür, dışa aktarımda hiç görünmez",
  "Image…": "Resim…",
  "Import a PNG or JPG": "PNG ya da JPG içe aktar",
  "Import image…": "Resim içe aktar…",

  // ── Katman ayarları ─────────────────────────────────────────────────────
  Opacity: "Opaklık",
  "Opacity%": "Opaklık%",
  "Mask with bottom layer": "Alttaki katmanla maskele",
  "The bottom layer of this group decides where the other layers show: only the parts inside its filled shapes are visible (e.g. a pupil inside the eye).":
    "Bu grubun en alttaki katmanı diğer katmanların nerede görüneceğini belirler: yalnızca onun dolu şekillerinin içinde kalan kısımlar görünür (ör. gözün içindeki göz bebeği).",
  "Show mask": "Maskeyi göster",
  "Also draw the mask layer itself (normally it is hidden).":
    "Maske katmanının kendisini de çiz (normalde gizlidir).",
  "Animated layer order": "Canlandırılmış katman sırası",
  "Lets the layers inside change their front-to-back order over time (e.g. an arm moves in front of the body). While on, moving a layer inside this one on a frame other than 0 sets a layer order key instead of changing the order for the whole animation.":
    "İçindeki katmanların önden arkaya sırası zamanla değişebilir (ör. kol gövdenin önüne geçer). Açıkken 0 dışındaki bir karede içerideki bir katmanı taşımak, bütün animasyonun sırasını değiştirmek yerine bir katman sırası anahtarı koyar.",
  "Patch layer": "Yama katmanı",
  "A patch layer is not drawn itself. Inside its shapes, the fills of the layers below it in the same group are drawn again without their lines, hiding the seam where two parts meet (like Moho's patch layer).":
    "Yama katmanının kendisi çizilmez. Şekillerinin içinde, aynı gruptaki alttaki katmanların dolguları çizgisiz yeniden çizilir; böylece iki parçanın birleştiği dikiş gizlenir (Moho'nun patch katmanı gibi).",
  "Guide (editor only)": "Kılavuz (yalnızca düzenleyicide)",
  "A guide layer is for sketches and reference drawings: it shows faded while you edit, but never in the player, exports or onion skins. On a group, everything inside becomes a guide.":
    "Kılavuz katman eskizler ve referans çizimler içindir: düzenlerken soluk görünür, oynatıcıda, dışa aktarımda ve soğan kabuğunda hiç görünmez. Bir grupta içindeki her şey kılavuz olur.",
  "Reset position, angle and scale at this frame (pivot is kept)":
    "Bu karede konumu, açıyı ve ölçeği sıfırla (pivot korunur)",
  "Move the pivot (the point the layer turns and scales around) to the middle of its drawing; the layer stays where it is":
    "Pivotu (katmanın çevresinde döndüğü ve ölçeklendiği nokta) çiziminin ortasına taşı; katman yerinde kalır",
  "The pivot of an animated layer can't be moved; set it before animating":
    "Animasyonlu bir katmanın pivotu taşınamaz; animasyondan önce ayarla",
  "Key the active layer's values at this frame": "Etkin katmanın değerlerini bu karede anahtarla",
  "◆ Add key": "◆ Anahtar ekle",
  Scale: "Ölçek",
  "Scale %": "Ölçek %",
  Angle: "Açı",
  "Angle °": "Açı °",
  "Angle°": "Açı°",
  Width: "Genişlik",
  Height: "Yükseklik",

  // Floating paneller
  "Follow Path": "Yolu İzle",
  "Layer Time": "Katman Zamanı",
  "Depth (Parallax)": "Derinlik (Paralaks)",
  "Blend & Effects": "Karışım ve Efektler",
  "Layer Comps": "Katman Düzenleri",
  Actions: "Eylemler",
  Poses: "Pozlar",
  "Layer comps belong to the main animation. Click Done in Actions first.":
    "Katman düzenleri ana animasyona aittir. Önce Eylemler'de Tamam'a tıkla.",
  "Actions belong to the main document. Click Done to leave the symbol first.":
    "Eylemler ana belgeye aittir. Önce sembolden çıkmak için Tamam'a tıkla.",
  "Select a bone layer to save and apply its poses.":
    "Pozlarını kaydetmek ve uygulamak için bir kemik katmanı seç.",
  "Select a layer.": "Bir katman seç.",
  "Layer actions": "Katman işlemleri",
  "{name} settings": "{name} ayarları",
  "{name} dial": "{name} kadranı",
  "Brush preview": "Fırça önizlemesi",

  // Karışım ve efektler
  Blend: "Karışım",
  "Blend mode": "Karışım modu",
  "How this layer mixes with the layers below it":
    "Bu katmanın alttaki katmanlarla nasıl karıştığı",
  Normal: "Normal",
  Multiply: "Çarp",
  Screen: "Ekran",
  Overlay: "Kaplama",
  Darken: "Koyulaştır",
  Lighten: "Açıklaştır",
  Effects: "Efektler",
  Shadow: "Gölge",
  "A soft drop shadow behind the layer": "Katmanın arkasında yumuşak bir gölge",
  Blur: "Bulanıklık",
  Hue: "Renk tonu",
  "Motion blur": "Hareket bulanıklığı",
  "Draws the layer at its earlier frames behind it, fading out: a trail for fast moves":
    "Katmanı önceki karelerdeki hâlleriyle, solarak arkasına çizer: hızlı hareketler için iz",
  Count: "Sayı",
  Every: "Her",

  // Katman zamanı, derinlik, yol
  Time: "Zaman",
  "Starts this layer's animation (and its children's) this many frames later. Negative: earlier.":
    "Bu katmanın (ve alt katmanlarının) animasyonunu bu kadar kare sonra başlatır. Negatif: önce.",
  Speed: "Hız",
  "Speed %": "Hız %",
  "Plays this layer's animation faster or slower: 50% is half speed, 200% twice as fast.":
    "Bu katmanın animasyonunu daha hızlı ya da yavaş oynatır: %50 yarı hız, %200 iki kat hızlı.",
  Depth: "Derinlik",
  Parallax: "Paralaks",
  "How much the camera moves this layer (and its children): 100% moves with the camera, 50% half as much (far background), 0% stays fixed on the screen (titles), more than 100% moves more (close foreground).":
    "Kameranın bu katmanı (ve alt katmanlarını) ne kadar taşıdığı: %100 kamerayla birlikte, %50 yarısı kadar (uzak arka plan), %0 ekranda sabit (başlıklar), %100'den fazlası daha çok (yakın ön plan).",
  "Only matters when the camera moves (Camera tool, 4). 0% keeps the layer fixed on the screen.":
    "Yalnızca kamera hareket ederken önemlidir (Kamera aracı, 4). %0 katmanı ekranda sabit tutar.",
  Path: "Yol",
  "(missing path)": "(yol eksik)",
  "The center of the layer's drawing travels along this shape's line. Move X / Y shift the layer off the path.":
    "Katman çiziminin merkezi bu şeklin çizgisi boyunca ilerler. X / Y kaydırması katmanı yoldan uzaklaştırır.",
  Progress: "İlerleme",
  "How far along the path: 0% is the first point, 100% the end. Animate it with keys; on a closed path, 150% is one and a half laps.":
    "Yolda ne kadar ilerlendiği: %0 ilk nokta, %100 son. Anahtarlarla canlandır; kapalı yolda %150 bir buçuk tur demektir.",
  "Orient along path": "Yönü yola göre çevir",
  "Turn the layer to face the direction of the path": "Katmanı yolun yönüne bakacak şekilde döndür",
  "Move X": "X kaydırma",
  "Draw the path as a shape on a vector layer first.":
    "Önce yolu bir vektör katmanında şekil olarak çiz.",
  "Draw the path as a shape on another vector layer first.":
    "Önce yolu başka bir vektör katmanında şekil olarak çiz.",

  // Katman düzenleri, eylemler, pozlar
  "Layer comps": "Katman düzenleri",
  "Save visible layers as comp": "Görünür katmanları düzen olarak kaydet",
  "Save which layers are visible now under a name. Layers added later are hidden in the comp.":
    "Şu anda hangi katmanların görünür olduğunu bir adla kaydet. Sonradan eklenen katmanlar düzende gizli olur.",
  "Click to show only this comp's layers": "Yalnızca bu düzenin katmanlarını göstermek için tıkla",
  "Update: save the layers visible now into this comp":
    "Güncelle: şu anda görünür katmanları bu düzene kaydet",
  "Delete comp (the layers stay)": "Düzeni sil (katmanlar kalır)",
  "New action": "Yeni eylem",
  "Make a new action; the selected bone becomes its smart bone":
    "Yeni bir eylem oluştur; seçili kemik onun akıllı kemiği olur",
  "Delete action": "Eylemi sil",
  "missing bone": "eksik kemik",
  "no smart bone": "akıllı kemik yok",
  "Stop editing and go back to the main animation": "Düzenlemeyi bırak ve ana animasyona dön",
  "Edit this action: changes go into the action": "Bu eylemi düzenle: değişiklikler eyleme gider",
  "Smart bone": "Akıllı kemik",
  "The bone whose angle plays this action": "Açısı bu eylemi oynatan kemik",
  "Turning the smart bone from the first angle to the second plays the action from its frame 0 to its last frame":
    "Akıllı kemiği ilk açıdan ikinciye döndürmek eylemi 0. karesinden son karesine kadar oynatır",
  "From°": "Başlangıç°",
  "To°": "Bitiş°",
  "Length (frames)": "Uzunluk (kare)",
  "Last frame of the action": "Eylemin son karesi",
  "Insert clip": "Klip ekle",
  "Place this action on the timeline at the current frame as a clip. The clip plays the action on top of the animation and follows later changes to the action.":
    "Bu eylemi geçerli karede zaman çizelgesine klip olarak yerleştir. Klip eylemi animasyonun üzerine oynatır ve eylemdeki sonraki değişiklikleri izler.",
  "Insert copy": "Kopya ekle",
  "Copy the action's keys into the animation at the current frame. The copied keys are normal keys and don't change when the action changes.":
    "Eylemin anahtarlarını geçerli karede animasyona kopyala. Kopyalanan anahtarlar normal anahtarlardır, eylem değişince değişmez.",
  Clip: "Klip",
  Repeat: "Tekrar",
  "Remove clip": "Klibi kaldır",
  "Remove this clip from the timeline (Delete)": "Bu klibi zaman çizelgesinden kaldır (Delete)",
  "Action clips: actions placed on the timeline (Actions → Insert clip)":
    "Eylem klipleri: zaman çizelgesine yerleştirilen eylemler (Eylemler → Klip ekle)",
  "{name}: frames {start}–{end}{extra}. Drag to move, Delete removes it.":
    "{name}: kareler {start}–{end}{extra}. Taşımak için sürükle, Delete kaldırır.",
  Dials: "Kadranlar",
  "Turns {name}: {effects}": "{name} kemiğini döndürür: {effects}",
  "plays {name}": "{name} oynar",
  "switches {name}": "{name} değişir",
  "Save the bones' pose at this frame under a name; click it later to apply it on any frame":
    "Kemiklerin bu karedeki pozunu bir adla kaydet; sonra herhangi bir karede uygulamak için tıkla",
  "Click to apply this pose at the current frame (a key is made)":
    "Bu pozu geçerli karede uygulamak için tıkla (anahtar oluşur)",
  "Delete pose": "Pozu sil",

  // ── Kemikler ────────────────────────────────────────────────────────────
  Bone: "Kemik",
  Bones: "Kemikler",
  "Bones · {name}": "Kemikler · {name}",
  "Pick the Add Bone tool (N) and drag on the canvas to draw bones. Then drag layers into this bone layer.":
    "Kemik Ekle aracını (N) seç ve tuvalde sürükleyerek kemik çiz. Sonra katmanları bu kemik katmanının içine sürükle.",
  "Delete bone": "Kemiği sil",
  "Delete the selected bone; its children stay where they are (Delete)":
    "Seçili kemiği sil; alt kemikleri yerlerinde kalır (Delete)",
  "Show bone": "Kemiği göster",
  "Hide bone": "Kemiği gizle",
  Parent: "Üst",
  "Parent bone": "Üst kemik",
  "None (root)": "Yok (kök)",
  "On frame 0 this sets the setup parent. On later frames the parent changes from this frame on (the bone stays where it is), e.g. a hand picking up a ball.":
    "0. karede kurulum üstünü belirler. Sonraki karelerde üst kemik bu kareden itibaren değişir (kemik yerinde kalır), ör. topu alan bir el.",
  "Bone color": "Kemik rengi",
  Length: "Uzunluk",
  Strength: "Etki",
  "How far the bone reaches on flexi-bound shapes (not animated). The Bone Strength tool (S) shows and changes it on the canvas.":
    "Kemiğin esnek bağlı şekillerde ne kadar uzağa etki ettiği (canlandırılmaz). Kemik Etkisi aracı (S) bunu tuvalde gösterir ve değiştirir.",
  "Bone set": "Kemik kümesi",
  "Bone set (Vitruvian bones): give bones of one view (e.g. Front, Side) the same set name; only the active set works. Empty: the bone always works.":
    "Kemik kümesi (Vitruvian kemikler): bir görünüşün kemiklerine (ör. Front, Side) aynı küme adını ver; yalnızca etkin küme çalışır. Boş: kemik her zaman çalışır.",
  "Active bone set": "Etkin kemik kümesi",
  "Active set": "Etkin küme",
  "All sets": "Bütün kümeler",
  "Bone sets (like Moho's Vitruvian bones): only the bones of the active set show and move the drawing. Changing it on a frame after 0 makes a key. Switch layers inside this bone layer with children named like the sets follow along.":
    "Kemik kümeleri (Moho'nun Vitruvian kemikleri gibi): yalnızca etkin kümenin kemikleri görünür ve çizimi hareket ettirir. 0'dan sonraki bir karede değiştirmek anahtar oluşturur. Bu kemik katmanının içinde, alt katmanları kümeler gibi adlandırılmış switch katmanları da eşlik eder.",
  Delay: "Gecikme",
  "Follow-through: the bone follows its parents' motion this many frames late, like hair, a tail or ears. Amount is how strong the lag is.":
    "Takip: kemik üst kemiklerinin hareketini bu kadar kare geriden izler; saç, kuyruk ya da kulaklar gibi. Miktar gecikmenin ne kadar güçlü olduğudur.",
  Amount: "Miktar",
  "Pin bone": "İğne kemik",
  "A pin bone has no length: it holds the points around it and moves them on its own (eyebrows, cheeks). Alt+click with Add Bone adds one.":
    "İğne kemiğin uzunluğu yoktur: çevresindeki noktaları tutar ve onları kendi başına hareket ettirir (kaşlar, yanaklar). Kemik Ekle ile Alt+tık bir tane ekler.",
  "Squash & stretch": "Ezme ve uzatma",
  "When the bone is longer or shorter than in the setup pose, the drawing bound to it stretches or squashes along the bone. Drag the handle at the bone's tip with Manipulate Bones (M) on a frame after 0.":
    "Kemik kurulum pozundakinden uzun ya da kısa olunca ona bağlı çizim kemik boyunca uzar ya da ezilir. 0'dan sonraki bir karede Kemikleri Oynat (M) ile kemiğin ucundaki tutamağı sürükle.",
  Softness: "Yumuşaklık",
  "How much the drawing gets thinner when stretched (and fatter when squashed): 100% keeps its area, 0% only stretches":
    "Çizimin uzayınca ne kadar inceldiği (ezilince kalınlaştığı): %100 alanını korur, %0 yalnızca uzar",
  "To stretch, drag the round handle at the bone's tip with Manipulate Bones (M) on a frame after 0.":
    "Uzatmak için 0'dan sonraki bir karede Kemikleri Oynat (M) ile kemiğin ucundaki yuvarlak tutamağı sürükle.",
  Constraints: "Kısıtlar",
  "Limit angle": "Açıyı sınırla",
  "Keep the bone's angle (relative to its parent) between Min and Max":
    "Kemiğin (üstüne göre) açısını Min ile Max arasında tut",
  "Min°": "Min°",
  "Max°": "Maks°",
  Follow: "İzle",
  "Follow bone": "Kemiği izle",
  "Follow: this bone turns along when the chosen bone turns (Ratio 1 = the same amount, -1 = the opposite way)":
    "İzle: seçilen kemik dönünce bu kemik de döner (Oran 1 = aynı miktar, -1 = ters yön)",
  Ratio: "Oran",
  "IK target": "IK hedefi",
  "IK target bone": "IK hedef kemiği",
  "IK target: every frame, this bone and its parents turn so its tip reaches the target bone (e.g. a foot stays on the ground). Put the target bone at the tip.":
    "IK hedefi: her karede bu kemik ve üstleri, ucu hedef kemiğe değecek şekilde döner (ör. ayak yerde kalır). Hedef kemiği uca koy.",
  "How many bones turn to reach the target, counting this one":
    "Hedefe ulaşmak için bu kemik dahil kaç kemiğin döndüğü",
  "IK bend direction": "IK bükülme yönü",
  "Which way the joint (knee, elbow) bends. Auto keeps the way it bends now.":
    "Eklemin (diz, dirsek) hangi yöne büküldüğü. Otomatik şu anki yönü korur.",
  "Clockwise ↻": "Saat yönünde ↻",
  "Counterclockwise ↺": "Saat yönünün tersine ↺",
  Bend: "Bükülme",
  "Stretch to reach": "Ulaşmak için uza",
  "When the target is farther than the chain can reach, the bones grow longer so the tip still touches it":
    "Hedef zincirin ulaşabileceğinden uzaktaysa, uç yine de değsin diye kemikler uzar",
  "Soften full stretch": "Tam gerilmeyi yumuşat",
  "Near full stretch the tip eases toward the target instead of snapping straight; the limb then never gets fully straight":
    "Tam gerilmeye yaklaşınca uç birden düzleşmek yerine hedefe yavaşça yaklaşır; uzuv hiçbir zaman tamamen düz olmaz",
  Physics: "Fizik",
  "Physics: the bone's tip swings behind the motion like a weight on a spring (hair, a tail, ears). It starts at rest on frame 0.":
    "Fizik: kemiğin ucu, yaya bağlı bir ağırlık gibi hareketin ardından sallanır (saç, kuyruk, kulaklar). 0. karede durgun başlar.",
  Stiffness: "Sertlik",
  "How hard the spring pulls the tip back where the animation wants it: low values swing loosely and lag more":
    "Yayın ucu animasyonun istediği yere ne kadar güçlü geri çektiği: düşük değerler gevşek sallanır ve daha çok geride kalır",
  Damping: "Sönümleme",
  "How fast the swinging dies down: 0 keeps swinging for a long time":
    "Sallanmanın ne kadar çabuk söndüğü: 0 uzun süre sallanır",
  Gravity: "Yerçekimi",
  "Pulls the tip down (negative: up), like a heavy ponytail":
    "Ucu aşağı çeker (negatif: yukarı), ağır bir at kuyruğu gibi",
  "Write the swing as an angle key on every frame of this bone and turn its physics off, so you can adjust it by hand":
    "Sallanmayı bu kemiğin her karesine açı anahtarı olarak yaz ve fiziği kapat; böylece elle ayarlayabilirsin",
  "Bake physics to keys": "Fiziği anahtara dönüştür",
  "Long animations take a moment to simulate when the bone changes.":
    "Uzun animasyonlarda kemik değişince benzetim biraz zaman alır.",
  "Copy transform from bone": "Kemikten dönüşüm kopyala",
  "Copy transform: this bone takes the angle, place and size of the chosen bone (a sword in a hand, two characters holding hands). It keeps its distance from it as it is now.":
    "Dönüşüm kopyala: bu kemik seçilen kemiğin açısını, yerini ve boyutunu alır (eldeki kılıç, el ele tutuşan iki karakter). Ondan şu anki uzaklığını korur.",
  "Copy from": "Kaynak",
  "How much of the target's angle the bone takes (0: none, 100: all)":
    "Kemiğin hedefin açısından ne kadar aldığı (0: hiç, 100: tamamı)",
  "How much of the target's position the bone takes": "Kemiğin hedefin konumundan ne kadar aldığı",
  "How much of the target's size the bone takes": "Kemiğin hedefin boyutundan ne kadar aldığı",
  Offset: "Uzaklık",
  "Offset from the target, in the target bone's own direction":
    "Hedeften uzaklık, hedef kemiğin kendi yönünde",
  "Keep setup offset": "Kurulum uzaklığını koru",
  "Keep the distance and angle the bone has from the target in the setup pose":
    "Kemiğin kurulum pozunda hedeften olan uzaklığını ve açısını koru",
  "Snap to target": "Hedefe yapış",
  "Put the bone right on the target bone (no offset)":
    "Kemiği tam hedef kemiğin üzerine koy (uzaklıksız)",
  "Bone path": "Kemik yolu",
  "Follow path: this bone and its parents line up along the line of a shape, the top one first (a snake, a rope, a tail). Draw the path on a vector layer.":
    "Yolu izle: bu kemik ve üstleri, en üstteki önde olmak üzere bir şeklin çizgisi boyunca dizilir (yılan, ip, kuyruk). Yolu bir vektör katmanına çiz.",
  "How many bones line up on the path, counting this one":
    "Bu kemik dahil yolda kaç kemiğin dizildiği",
  "Where the chain starts on the path, as a share of its length. Animate it to move the chain along the path; on a closed path it goes round.":
    "Zincirin yolda başladığı yer, uzunluğunun payı olarak. Zinciri yol boyunca taşımak için canlandır; kapalı yolda tur atar.",
  "How much the bones turn to follow the direction of the path (0: they only move)":
    "Kemiklerin yolun yönünü izlemek için ne kadar döndüğü (0: yalnızca taşınırlar)",
  "Bake constraints to keys": "Kısıtları anahtara dönüştür",
  "Write what the constraints do as keys on every frame, then remove all constraints of this bone layer (for game export and other programs)":
    "Kısıtların yaptığını her kareye anahtar olarak yaz, sonra bu kemik katmanının bütün kısıtlarını kaldır (oyun çıktısı ve başka programlar için)",
  "Frame 0 is the setup pose: bones moved here change where shapes are bound, so bound shapes stay put. Go to frame 1 or later to animate.":
    "0. kare kurulum pozudur: burada taşınan kemikler şekillerin bağlandığı yeri değiştirir, bu yüzden bağlı şekiller yerinde kalır. Canlandırmak için 1. ya da sonraki bir kareye git.",
  "Frame 0 · Setup pose: moving bones here does not move bound shapes. Go to frame 1 or later to animate.":
    "Kare 0 · Kurulum pozu: burada kemikleri taşımak bağlı şekilleri taşımaz. Canlandırmak için 1. ya da sonraki bir kareye git.",
  'Editing action "{name}" · Frame 0 is the rest pose and can\'t be changed. Go to frame 1 or later.':
    '"{name}" eylemi düzenleniyor · 0. kare durgun pozdur ve değiştirilemez. 1. ya da sonraki bir kareye git.',
  'Editing action "{name}" · Changes go into the action. Click Done in Actions to go back.':
    "\"{name}\" eylemi düzenleniyor · Değişiklikler eyleme gider. Dönmek için Eylemler'de Tamam'a tıkla.",
  'Editing symbol "{name}" · Changes appear in every instance. Click Done in Symbol to go back.':
    "\"{name}\" sembolü düzenleniyor · Değişiklikler her örnekte görünür. Dönmek için Sembol'de Tamam'a tıkla.",

  // Bağlama ve ağırlıklar
  Bind: "Bağla",
  Unbind: "Bağı çöz",
  "Not bound": "Bağlı değil",
  "Select points": "Nokta seç",
  "Pick a bone": "Bir kemik seç",
  "The bone to bind to (or Ctrl+click a bone on the canvas)":
    "Bağlanacak kemik (ya da tuvalde bir kemiğe Ctrl+tıkla)",
  "Bind the selected points to the bone: they move with it (their place in the setup pose, frame 0, is kept)":
    "Seçili noktaları kemiğe bağla: onunla birlikte hareket ederler (kurulum pozundaki, 0. karedeki yerleri korunur)",
  "Remove the bone binding of the selected points": "Seçili noktaların kemik bağını kaldır",
  "{name} has no bones yet. Select it and draw bones with the Add Bone tool (N).":
    "{name} katmanında henüz kemik yok. Onu seç ve Kemik Ekle aracıyla (N) kemik çiz.",
  "{name} is not bound to the bones yet, so it stays put when they move. Bind it:":
    "{name} henüz kemiklere bağlı değil, bu yüzden kemikler hareket edince yerinde kalır. Bağla:",
  "Bend with bones": "Kemiklerle bük",
  "Each point follows the nearby bones, so the drawing bends with the skeleton":
    "Her nokta yakındaki kemikleri izler, böylece çizim iskeletle birlikte bükülür",
  "Bound to one bone: the whole layer moves with it. Flexible: each point follows the nearby bones, so the shape bends.":
    "Tek kemiğe bağlı: bütün katman onunla hareket eder. Esnek: her nokta yakındaki kemikleri izler, böylece şekil bükülür.",
  "Flexible (bends)": "Esnek (bükülür)",
  "Bones that bend this layer": "Bu katmanı büken kemikler",
  "Points to nearest bones": "Noktaları en yakın kemiklere",
  "Bind all points to nearest bones": "Bütün noktaları en yakın kemiklere bağla",
  "Bind every point to the nearest bone (in the rest pose)":
    "Her noktayı en yakın kemiğe bağla (durgun pozda)",
  "To bind some points to a bone, select them with Lasso (3), pick the bone, and click Bind in the options bar above the canvas.":
    "Bazı noktaları bir kemiğe bağlamak için onları Kement (3) ile seç, kemiği seç ve tuvalin üstündeki seçenek çubuğunda Bağla'ya tıkla.",
  "{bound} of {total} points bound": "{total} noktadan {bound} tanesi bağlı",
  ", {n} with painted weights": ", {n} tanesinde boyanmış ağırlık",
  " — the layer is bound too, so they move twice":
    " — katman da bağlı, bu yüzden iki kez hareket ederler",
  Weights: "Ağırlıklar",
  "Pick a bone to paint": "Boyanacak kemiği seç",
  "The bone whose weights the Paint Weights tool (W) shows and paints":
    "Ağırlık Boya aracının (W) ağırlıklarını gösterip boyadığı kemik",
  "The bone whose weights the Paint Weights tool (W) shows and paints on this image's grid":
    "Ağırlık Boya aracının (W) bu resmin ızgarasında ağırlıklarını gösterip boyadığı kemik",
  "Reset painted weights": "Boyanmış ağırlıkları sıfırla",
  "Reset weights of selected points": "Seçili noktaların ağırlıklarını sıfırla",
  "Remove painted weights (of the selected points, or of all points if none are selected). Flexible layers go back to automatic weights.":
    "Boyanmış ağırlıkları kaldır (seçili noktaların ya da seçim yoksa bütün noktaların). Esnek katmanlar otomatik ağırlıklara döner.",
  "Remove the weights painted on this image; it goes back to automatic weights":
    "Bu resme boyanmış ağırlıkları kaldır; otomatik ağırlıklara döner",

  // ── Switch, kostüm, dudak senkronu ──────────────────────────────────────
  Switch: "Switch",
  "Switch · {name}": "Switch · {name}",
  "Switch layers": "Switch katmanları",
  "Add drawings with New drawing below, or drag layers into this switch layer. One of them is shown at a time.":
    "Aşağıdaki Yeni çizim ile çizim ekle ya da katmanları bu switch katmanının içine sürükle. Bir seferde biri gösterilir.",
  "Show this layer from the current frame on": "Bu katmanı geçerli kareden itibaren göster",
  "Show this layer in the skin {name}": "Bu katmanı {name} kostümünde göster",
  "This switch follows its bone; turn the bone (or its dial) to change layers":
    "Bu switch kemiğini izler; katman değiştirmek için kemiği (ya da kadranını) döndür",
  "Driven by a bone: turn it to change layers. Double-click: edit that drawing.":
    "Bir kemikle yönetiliyor: katman değiştirmek için onu döndür. Çift tık: o çizimi düzenle.",
  "Click: show from this frame. Double-click: edit that drawing.":
    "Tık: bu kareden itibaren göster. Çift tık: o çizimi düzenle.",
  "Controlled by the skin {skin} of {layer}: clicking a layer changes the skin, and this switch's keys are not used.":
    "{layer} katmanının {skin} kostümü tarafından yönetiliyor: bir katmana tıklamak kostümü değiştirir ve bu switch'in anahtarları kullanılmaz.",
  "Let this switch follow its own keys again in every skin":
    "Bu switch her kostümde yeniden kendi anahtarlarını izlesin",
  "Remove from skins": "Kostümlerden çıkar",
  "Let the skins of {name} choose this switch's drawing (each skin starts with the one shown now)":
    "Bu switch'in çizimini {name} kostümleri seçsin (her kostüm şu anda gösterilenle başlar)",
  "Add to skins": "Kostümlere ekle",
  "Switch driven by bone": "Kemikle yönetilen switch",
  "Driven by": "Yöneten",
  "None (keys)": "Yok (anahtarlar)",
  "Let a bone choose the layer: turning it from the first angle to the second goes through the layers from top to bottom (it also gets a dial)":
    "Katmanı bir kemik seçsin: onu ilk açıdan ikinciye döndürmek katmanları yukarıdan aşağı dolaşır (bir de kadranı olur)",
  "The bone angle range that goes through all the layers":
    "Bütün katmanları dolaşan kemik açısı aralığı",
  "Start an empty drawing on this frame (frame-by-frame animation)":
    "Bu karede boş bir çizim başlat (kare kare animasyon)",
  "Start a copy of the visible drawing on this frame, to change it a little":
    "Biraz değiştirmek için bu karede görünen çizimin bir kopyasını başlat",
  "Audio for lip-sync": "Dudak senkronu için ses",
  "Lip-sync from audio uses loudness: put the closed mouth at the bottom and more open shapes above it.":
    "Sesten dudak senkronu ses yüksekliğini kullanır: kapalı ağzı en alta, daha açık biçimleri üstüne koy.",
  "Automatic lip-sync by loudness: quiet = the bottom layer (closed mouth), louder = layers further up (more open). Replaces this switch's keys while the audio plays.":
    "Ses yüksekliğine göre otomatik dudak senkronu: sessiz = en alttaki katman (kapalı ağız), daha yüksek = daha üstteki katmanlar (daha açık). Ses çalarken bu switch'in anahtarlarının yerini alır.",
  "Lip-sync with {name}": "{name} ile dudak senkronu",
  "Lip-sync from this frame": "Bu kareden dudak senkronu",
  "From text…": "Metinden…",
  "Phoneme lip-sync: type what is said (English); the words are spread over the spoken part of the audio and turned into mouth shapes":
    "Fonem dudak senkronu: söyleneni yaz (İngilizce); kelimeler sesin konuşulan kısmına yayılır ve ağız biçimlerine dönüşür",
  "Spoken text": "Söylenen metin",
  "Type the words that are said, e.g. Hello, how are you?":
    "Söylenen kelimeleri yaz, ör. Hello, how are you?",
  "Import file…": "Dosya içe aktar…",
  "Import timed mouth shapes made with Papagayo or Moho (.dat) or Rhubarb Lip Sync (.tsv, .json); they start where the audio starts":
    "Papagayo ya da Moho (.dat) veya Rhubarb Lip Sync (.tsv, .json) ile yapılmış zamanlı ağız biçimlerini içe aktar; sesin başladığı yerden başlarlar",
  "Key from markers": "İşaretçilerden anahtarla",
  "Lip-sync: at each marker whose label matches a layer name here (e.g. AI, O, MBP), show that layer":
    "Dudak senkronu: etiketi buradaki bir katman adıyla eşleşen her işaretçide (ör. AI, O, MBP) o katmanı göster",
  "No mouth layer matches. Name the layers AI, E, O, U, etc, FV, L, MBP, WQ and rest.":
    "Eşleşen ağız katmanı yok. Katmanları AI, E, O, U, etc, FV, L, MBP, WQ ve rest olarak adlandır.",
  "Keyed {n} mouth changes from {source}.": "{source} kaynağından {n} ağız değişimi anahtarlandı.",
  "No layer for {names}: similar mouths were used.":
    "{names} için katman yok: benzer ağızlar kullanıldı.",
  "the text": "metin",
  "the text and {name}": "metin ve {name}",
  "Couldn't read {file}: not a Moho, Papagayo or Rhubarb lip-sync file.":
    "{file} okunamadı: Moho, Papagayo ya da Rhubarb dudak senkronu dosyası değil.",
  "The audio is silent.": "Ses sessiz.",
  "Keyed {n} marker.": "{n} işaretçi anahtarlandı.",
  "Keyed {n} markers.": "{n} işaretçi anahtarlandı.",
  "No marker label matches a layer name in this switch.":
    "Hiçbir işaretçi etiketi bu switch'teki bir katman adıyla eşleşmiyor.",
  Skins: "Kostümler",
  "Skins · {name}": "Kostümler · {name}",
  "Skin name": "Kostüm adı",
  "A skin picks which drawing each switch layer inside {name} shows (another outfit, the back of the head). Add switch layers with the drawings to choose from first.":
    "Kostüm, {name} içindeki her switch katmanının hangi çizimi göstereceğini seçer (başka bir kıyafet, başın arkası). Önce seçilecek çizimleri içeren switch katmanları ekle.",
  "Make a skin from the drawings the switch layers show now; it controls all of them":
    "Switch katmanlarının şu anda gösterdiği çizimlerden bir kostüm oluştur; hepsini yönetir",
  "Make another skin, starting from the drawings shown now":
    "Şu anda gösterilen çizimlerden başlayarak başka bir kostüm oluştur",
  "A skin remembers which drawing each of the {n} switch layer inside shows. Make one, then another, and pick drawings in the Switch section: each skin keeps its own.":
    "Kostüm, içerideki {n} switch katmanının her birinin hangi çizimi gösterdiğini hatırlar. Bir tane, sonra bir tane daha oluştur ve Switch bölümünde çizimleri seç: her kostüm kendininkini saklar.",
  "A skin remembers which drawing each of the {n} switch layers inside shows. Make one, then another, and pick drawings in the Switch section: each skin keeps its own.":
    "Kostüm, içerideki {n} switch katmanının her birinin hangi çizimi gösterdiğini hatırlar. Bir tane, sonra bir tane daha oluştur ve Switch bölümünde çizimleri seç: her kostüm kendininkini saklar.",
  "Wearing {name}. Picking a drawing in a switch it controls ({n} of {total}) changes the skin, not the keys.":
    "{name} giyiliyor. Yönettiği bir switch'te ({total} switch'ten {n} tanesi) çizim seçmek anahtarları değil kostümü değiştirir.",
  "No skin: the switch layers follow their own keys.":
    "Kostüm yok: switch katmanları kendi anahtarlarını izler.",
  "No skin: every switch layer follows its own keys":
    "Kostüm yok: her switch katmanı kendi anahtarlarını izler",
  "Wear this skin. Double-click to rename": "Bu kostümü giy. Yeniden adlandırmak için çift tıkla",
  'Delete the skin "{name}"? Its drawing choices are lost.':
    '"{name}" kostümü silinsin mi? Çizim seçimleri kaybolur.',
  "Delete skin {name}": "{name} kostümünü sil",
  "Delete this skin": "Bu kostümü sil",
  "As worn now": "Şu an giyildiği gibi",

  // ── Semboller ───────────────────────────────────────────────────────────
  Symbol: "Sembol",
  Symbols: "Semboller",
  "Editing “{name}”. Changes appear in all {n} instance.":
    "“{name}” düzenleniyor. Değişiklikler {n} örneğin hepsinde görünür.",
  "Editing “{name}”. Changes appear in all {n} instances.":
    "“{name}” düzenleniyor. Değişiklikler {n} örneğin hepsinde görünür.",
  'Go back to editing "{name}"': '"{name}" düzenlemeye dön',
  "Go back to the main animation": "Ana animasyona dön",
  'Done (back to "{name}")': 'Tamam ("{name}" sembolüne dön)',
  "Back to main animation": "Ana animasyona dön",
  "Leave every symbol and go back to the main animation":
    "Bütün sembollerden çık ve ana animasyona dön",
  'Instance of "{name}" ({n} frames). Move, turn, scale, fade and time it like any layer; edit the symbol to change every instance.':
    '"{name}" örneği ({n} kare). Her katman gibi taşı, döndür, ölçekle, soldur ve zamanla; bütün örnekleri değiştirmek için sembolü düzenle.',
  "This symbol is missing from the project.": "Bu sembol projede yok.",
  "Edit symbol": "Sembolü düzenle",
  "Edit the symbol (all instances change)": "Sembolü düzenle (bütün örnekler değişir)",
  "Detach from symbol": "Sembolden ayır",
  "Turn this instance into ordinary layers (a copy of the symbol's layers). The symbol and its other instances don't change.":
    "Bu örneği sıradan katmanlara dönüştür (sembolün katmanlarının bir kopyası). Sembol ve diğer örnekleri değişmez.",
  Loop: "Döngü",
  "Start the symbol again when it reaches its end": "Sembol sonuna gelince yeniden başlat",
  'Delete the symbol "{name}"?': '"{name}" sembolü silinsin mi?',
  'Delete the symbol "{name}" and its {n} instance?': '"{name}" sembolü ve {n} örneği silinsin mi?',
  'Delete the symbol "{name}" and its {n} instances?':
    '"{name}" sembolü ve {n} örneği silinsin mi?',
  "Delete symbol": "Sembolü sil",
  "Delete the symbol and its instances": "Sembolü ve örneklerini sil",
  'Add an instance of this symbol inside "{name}"': 'Bu sembolün bir örneğini "{name}" içine ekle',
  "Add an instance of this symbol": "Bu sembolün bir örneğini ekle",
  "A symbol can't contain itself or a symbol that contains it":
    "Bir sembol kendisini ya da kendisini içeren bir sembolü içeremez",
  "Convert to a symbol anyway?": "Yine de sembole dönüştürülsün mü?",
  Convert: "Dönüştür",

  // ── Kütüphane ───────────────────────────────────────────────────────────
  Library: "Kütüphane",
  "Library items": "Kütüphane öğeleri",
  "Save the active layer with everything inside it, its animation, brushes, textures and the actions that move it. The library is shared by all your projects in this browser.":
    "Etkin katmanı içindeki her şeyle, animasyonuyla, fırçalarıyla, dokularıyla ve onu hareket ettiren eylemlerle kaydet. Kütüphane bu tarayıcıdaki bütün projelerinde ortaktır.",
  "Add items from a .karelib file (or the layers of a .kare project)":
    "Bir .karelib dosyasından (ya da bir .kare projesinin katmanlarından) öğe ekle",
  "Empty. Select a layer (a character, a prop) and click Add layer to reuse it in any project.":
    "Boş. Bir katman (karakter, aksesuar) seç ve herhangi bir projede yeniden kullanmak için Katman ekle'ye tıkla.",
  "Couldn't open the library in this browser.": "Kütüphane bu tarayıcıda açılamadı.",
  'Added "{name}" to the library.': '"{name}" kütüphaneye eklendi.',
  "Couldn't save to the library.": "Kütüphaneye kaydedilemedi.",
  'Remove "{name}" from the library? This can\'t be undone.':
    '"{name}" kütüphaneden kaldırılsın mı? Bu geri alınamaz.',
  "Couldn't read {file}: {error}": "{file} okunamadı: {error}",
  "Added {n} items to the library.": "Kütüphaneye {n} öğe eklendi.",
  'Insert "{name}" into this project': '"{name}" öğesini bu projeye ekle',
  "Export as a .karelib file": ".karelib dosyası olarak dışa aktar",
  "Remove from the library": "Kütüphaneden kaldır",

  // ── Şekil, stil, dolgu, fırça ───────────────────────────────────────────
  Shape: "Şekil",
  Style: "Stil",
  Fill: "Dolgu",
  Stroke: "Çizgi",
  Color: "Renk",
  Colors: "Renkler",
  "Fill color": "Dolgu rengi",
  "Line color": "Çizgi rengi",
  "Line start": "Çizgi başı",
  "Line end": "Çizgi sonu",
  "Colors of new shapes": "Yeni şekillerin renkleri",
  "Colors of the {n} selected shape": "Seçili {n} şeklin renkleri",
  "Colors of the {n} selected shapes": "Seçili {n} şeklin renkleri",
  "Line width of new shapes (and of selected shapes)":
    "Yeni şekillerin (ve seçili şekillerin) çizgi kalınlığı",
  "Couldn't open the image. Choose a PNG, JPEG, WebP or GIF file.":
    "Resim açılamadı. PNG, JPEG, WebP ya da GIF dosyası seç.",
  "To front": "En öne",
  Forward: "Bir öne",
  Backward: "Bir geriye",
  "To back": "En geriye",
  "Points · {n} selected": "Noktalar · {n} seçili",
  Points: "Noktalar",
  "Shapes / points": "Şekiller / noktalar",
  "Compute handles automatically from neighboring points":
    "Tutamakları komşu noktalardan otomatik hesapla",
  "Remove handles and make a sharp corner": "Tutamakları kaldır ve keskin köşe yap",
  Sharpen: "Keskinleştir",
  "Combine (cut holes)": "Birleştir (delik aç)",
  "Combines the selected shapes into one; nested ones become holes":
    "Seçili şekilleri tek şekilde birleştirir; iç içe olanlar delik olur",
  "Fill rule": "Dolgu kuralı",
  "Even-odd (nested = hole)": "Tek-çift (iç içe = delik)",
  "Nonzero (direction-based)": "Sıfır olmayan (yöne göre)",
  "Line exposure draws only part of the line, from Start to End along its length: animate End from 0% to 100% to draw the line on. The fill is not affected.":
    "Çizgi gösterimi çizginin yalnızca bir kısmını, uzunluğu boyunca Başlangıç'tan Bitiş'e kadar çizer: çizginin çizilmesi için Bitiş'i %0'dan %100'e canlandır. Dolgu etkilenmez.",
  Exposure: "Gösterim",
  "Start %": "Başlangıç %",
  "Start%": "Başlangıç%",
  "End %": "Bitiş %",
  "End%": "Bitiş%",
  Wobble: "Titreme",
  "Wobble makes the points jitter a little, like a hand-drawn line that boils. Every N frames sets how often it changes; 0 turns it off.":
    "Titreme noktaları biraz oynatır, kaynayan elle çizilmiş çizgi gibi. Her N kare ne sıklıkla değiştiğini belirler; 0 kapatır.",
  Solid: "Düz",
  Radial: "Dairesel",
  Texture: "Doku",
  Textures: "Dokular",
  "Fill type": "Dolgu türü",
  "Select a shape to give it a gradient or texture": "Gradyan ya da doku vermek için bir şekil seç",
  "Gradient stop {n}: {color} at {percent}%": "Gradyan durağı {n}: %{percent} konumunda {color}",
  "Click to add a stop. Drag a stop to move it; drag it away from the strip to remove it.":
    "Durak eklemek için tıkla. Taşımak için durağı sürükle; kaldırmak için şeritten uzağa sürükle.",
  "Drag on the shape with the Gradient tool (U) to set its direction.":
    "Yönünü belirlemek için Gradyan aracıyla (U) şeklin üzerinde sürükle.",
  "Hex code": "Hex kodu",
  "Recent colors": "Son renkler",
  "Pick a color from the screen": "Ekrandan renk al",
  "Pick a color from the screen: click anywhere, on the canvas or elsewhere (Esc cancels)":
    "Ekrandan renk al: tuvalde ya da başka bir yerde herhangi bir yere tıkla (Esc iptal eder)",
  Brush: "Fırça",
  Brushes: "Fırçalar",
  "Brush: {name}": "Fırça: {name}",
  "Brush name": "Fırça adı",
  "Plain line": "Düz çizgi",
  "Plain line (no brush)": "Düz çizgi (fırçasız)",
  "Built-in brushes": "Hazır fırçalar",
  "Loaded brushes": "Yüklenen fırçalar",
  "All brushes and settings": "Bütün fırçalar ve ayarlar",
  "All brushes, brush settings (spacing, jitter, taper…) and loading a brush from an image":
    "Bütün fırçalar, fırça ayarları (aralık, rastgelelik, incelme…) ve resimden fırça yükleme",
  "Current: {name}": "Geçerli: {name}",
  "Settings · {name}": "Ayarlar · {name}",
  "Missing brush": "Eksik fırça",
  "This brush is not in the project; the stroke is drawn as a plain line.":
    "Bu fırça projede yok; çizgi düz çizgi olarak çizilir.",
  "The stroke is a plain line. Pick a brush above, or make one from an image: a black shape on a transparent background works best.":
    "Çizgi düz bir çizgi. Yukarıdan bir fırça seç ya da bir resimden oluştur: saydam arka plan üzerinde siyah bir şekil en iyi sonucu verir.",
  "Load brush from image…": "Resimden fırça yükle…",
  "Make a brush from an image (PNG with transparency works best). Dark, opaque parts take the stroke color.":
    "Bir resimden fırça oluştur (saydamlıklı PNG en iyisi). Koyu, opak kısımlar çizgi rengini alır.",
  "Brushes you import are saved inside the project file":
    "İçe aktardığın fırçalar proje dosyasının içine kaydedilir",
  "Couldn't read {file} as an image.": "{file} resim olarak okunamadı.",
  "The stroke width is set with Width in the options bar.":
    "Çizgi kalınlığı seçenek çubuğundaki Genişlik ile ayarlanır.",
  Spacing: "Aralık",
  "Gap between brush stamps, as % of the stroke width":
    "Fırça damgaları arasındaki boşluk, çizgi kalınlığının yüzdesi olarak",
  Jitter: "Rastgelelik",
  "Random variation for every stamp": "Her damga için rastgele değişim",
  "Scatter%": "Saçılma%",
  // Fırça dokusu (v2.26).
  "Mask the stroke with a texture: light parts of the texture take paint away, like paper or canvas showing through":
    "Çizgiyi bir dokuyla maskele: dokunun açık yerleri boyayı alır, altından kâğıt ya da tuval görünür gibi",
  Grain: "Doku (grain)",
  "Grain texture": "Fırça dokusu",
  "Missing texture": "Eksik doku",
  "Use an image as the grain texture (it tiles); light parts take paint away":
    "Bir resmi fırça dokusu olarak kullan (döşenir); açık yerler boyayı alır",
  "Load…": "Yükle…",
  "Grain moves": "Hareket",
  "Positive: the texture takes more paint away; negative: less":
    "Pozitif: doku daha çok boya alır; negatif: daha az",
  "Brightness%": "Parlaklık%",
  "Positive: sharper texture with harder edges; negative: softer":
    "Pozitif: daha keskin, sert kenarlı doku; negatif: daha yumuşak",
  "Contrast%": "Karşıtlık%",
  "Combined brush (second part added separately)": "birleşik fırça (ikinci parça ayrı eklendi)",
  Stamps: "Damgalar",
  "Spacing%": "Aralık%",
  "Random shift of every stamp away from the stroke, as % of its width":
    "Her damganın çizgiden rastgele kayması, kalınlığının yüzdesi olarak",
  Options: "Seçenekler",
  "How the grain moves": "Dokunun nasıl hareket ettiği",
  "On the paper: the texture stays put and strokes pass over it. With each stamp: every stamp carries the texture":
    "Kâğıtta: doku yerinde durur, çizgiler üstünden geçer. Her damgayla: her damga dokuyu kendisi taşır",
  "On the paper": "Kâğıtta sabit",
  "With each stamp": "Her damgayla",
  "Scale%": "Ölçek%",
  "Depth%": "Derinlik%",
  "Dark parts of the texture take paint away instead":
    "Bunun yerine dokunun koyu yerleri boyayı alır",
  "Invert texture": "Dokuyu ters çevir",
  // Photoshop fırçalarını içe aktarma (v2.26).
  "Couldn't read {file} as Photoshop or Procreate brushes.":
    "{file} Photoshop ya da Procreate fırçası olarak okunamadı.",
  "{file} has no brushes kare can use.": "{file} içinde kare'nin kullanabileceği fırça yok.",
  "Added 1 brush.": "1 fırça eklendi.",
  "Find a brush": "Fırça ara",
  Presets: "Hazır ayarlar",
  "Ready-made settings to start from: a built-in tip with texture, a second tip or wet paint. Change anything afterwards. Wet paint (Watercolor, Oil paint) mixes colors only with Paint Brush on a raster layer.":
    "Başlamak için hazır ayarlar: dokulu, ikinci uçlu ya da ıslak boyalı yerleşik bir uç. Sonra istediğini değiştir. Islak boya (Sulu boya, Yağlı boya) renkleri yalnızca raster katmanda Boya Fırçası ile karıştırır.",
  "Pencil on paper": "Kâğıtta kara kalem",
  "A pencil line that catches the paper grain.": "Kâğıdın dokusunu tutan kurşun kalem çizgisi.",
  Charcoal: "Füzen",
  "Rough, broken edges on a coarse grain.": "Kaba dokuda pürüzlü, kırık kenarlar.",
  "Dry brush": "Kuru fırça",
  "A brush running out of paint: a second tip breaks the stroke into streaks.":
    "Boyası bitmek üzere olan fırça: ikinci uç çizgiyi şeritlere böler.",
  Watercolor: "Sulu boya",
  "Watery paint that blends with the colors under it and fades along the stroke (raster Paint Brush).":
    "Altındaki renklerle karışan ve çizgi boyunca solan sulu boya (raster Boya Fırçası).",
  "Oil paint": "Yağlı boya",
  "Thick paint that pushes the colors under it around (raster Paint Brush).":
    "Altındaki renkleri sürükleyen koyu boya (raster Boya Fırçası).",
  "Palette color: {name}": "Palet rengi: {name}",
  Rename: "Yeniden adlandır",
  "New name for the color set {name}": "{name} renk takımının yeni adı",
  "Rename the color set {name}": "{name} renk takımını yeniden adlandır",
  "The fill is linked to this color": "Dolgu bu renge bağlı",
  "The stroke is linked to this color": "Çizgi bu renge bağlı",
  "Brush of the {tool}": "{tool} fırçası",
  "Brush of the {tool} (the same as Paint Brush)": "{tool} fırçası (Boya Fırçası’nınkiyle aynı)",
  "Same brush as Paint Brush": "Boya Fırçası’yla aynı fırça",
  "In project": "Projede",
  "{name} (already in this project)": "{name} (bu projede zaten var)",
  "Second tips ({n})": "İkinci uçlar ({n})",
  "Second tips": "İkinci uçlar",
  "Tips that other brushes use as their second tip (dual brush, or the second part of a Procreate brush). You rarely pick them on their own.":
    "Başka fırçaların ikinci uç olarak kullandığı uçlar (ikili fırça ya da bir Procreate fırçasının ikinci parçası). Tek başlarına seçmen pek gerekmez.",
  "No brush matches “{query}”.": "“{query}” ile eşleşen fırça yok.",
  "Added {count} brushes.": "{count} fırça eklendi.",
  "Add brushes from Photoshop (.abr) or Procreate (.brush, .brushset) files: tips, spacing, jitter, scatter, texture, dual brush and wet mixing come along. You can also drop the files on kare.":
    "Photoshop (.abr) ya da Procreate (.brush, .brushset) dosyalarından fırça ekle: uçlar, aralık, titreme, saçılma, doku, ikili fırça ve ıslak karışım birlikte gelir. Dosyaları kare'nin üstüne bırakabilirsin de.",
  "Import brushes (.abr, .brush, .brushset)…": "Fırça içe aktar (.abr, .brush, .brushset)…",
  "{file} isn't a brush file. kare imports .abr, .brush, .brushset and images.":
    "{file} bir fırça dosyası değil. kare .abr, .brush, .brushset ve görüntü dosyalarını içe aktarır.",
  "Dropping {file} does nothing: kare takes brush files (.abr, .brush, .brushset) here. Use the File menu to open or import other files.":
    "{file} bırakıldı ama bir şey yapılmadı: buraya fırça dosyaları (.abr, .brush, .brushset) bırakılabilir. Başka dosyaları açmak ya da içe aktarmak için Dosya menüsünü kullan.",
  "Import brushes": "Fırçaları içe aktar",
  "{name} has {count} brushes. Pick the ones to add to this project; they are saved inside the project file.":
    "{name} içinde {count} fırça var. Bu projeye eklenecekleri seçin; proje dosyasının içine kaydedilirler.",
  "Select all": "Hepsini seç",
  "Select none": "Hiçbirini seçme",
  "Brushes in the file": "Dosyadaki fırçalar",
  "Differs from the original: {list}": "Asıldan farklı: {list}",
  "Randomized start angle": "rastgele başlangıç açısı",
  "Speed dynamics": "hız dinamikleri",
  "Glazed rendering": "sırlı boyama",
  "Built-in Procreate shape (approximated)": "Procreate'in kendi ucu (yaklaşık)",
  "Built-in Procreate grain": "Procreate'in kendi dokusu",
  "Import {count}": "{count} tanesini al",
  "Bristle tip approximated": "kıl uç yaklaşık",
  "Erodible or airbrush tip approximated": "aşınan ya da hava fırçası ucu yaklaşık",
  "Texture brightness and contrast": "doku parlaklığı ve karşıtlığı",
  "Texture depth dynamics": "doku derinliği dinamiği",
  "Texture pattern is missing": "doku deseni eksik",
  "Dual brush tip is missing": "ikili fırçanın ucu eksik",
  "Dual brush count": "ikili fırça sayısı",
  "Roundness jitter": "yuvarlaklık titremesi",
  "Scatter count": "saçılma sayısı",
  "Color dynamics": "renk dinamikleri",
  "Wet edges": "ıslak kenarlar",
  "Smudge brush (use the Smudge tool)": "parmak fırçası (Smudge aracını kullanın)",
  // Renk paleti (v2.26).
  "{color}, palette color {name}": "{color}, palet rengi {name}",
  Palette: "Palet",
  "Use palette color {name}": "{name} palet rengini kullan",
  "{name}: shapes using it change when you edit it in the Palette":
    "{name}: onu kullanan şekiller, Palet'te düzenleyince değişir",
  "Add this color to the palette": "Bu rengi palete ekle",
  "Add this color to the palette and link it": "Bu rengi palete ekle ve bağla",
  "Color Palette": "Renk Paleti",
  "Color Palette…": "Renk Paleti…",
  "Named colors for your characters. Shapes using a palette color change when you edit it, and switching the color set (Day, Night…) recolors them all.":
    "Karakterleriniz için adlı renkler. Bir palet rengini kullanan şekiller, o rengi düzenleyince değişir; renk takımını değiştirmek (Gündüz, Gece…) hepsini birden yeniden boyar.",
  "Color set": "Renk takımı",
  "Copy this color set as a new one (for night, a costume…) and switch to it":
    "Bu renk takımını yeni bir takım olarak kopyala (gece, bir kostüm…) ve ona geç",
  "New set": "Yeni takım",
  "Delete color set": "Renk takımını sil",
  "Delete this color set; shapes take the colors of the first remaining set":
    "Bu renk takımını sil; şekiller kalan ilk takımın renklerini alır",
  "Palette colors": "Palet renkleri",
  "Color of {name}": "{name} rengi",
  "Name of {name}": "{name} adı",
  "Use as the fill of the selected shapes and new shapes":
    "Seçili şekillerin ve yeni şekillerin dolgusu yap",
  "Use as the stroke of the selected shapes and new shapes":
    "Seçili şekillerin ve yeni şekillerin çizgisi yap",
  "Delete this palette color; shapes keep their color":
    "Bu palet rengini sil; şekiller renklerini korur",
  "Add the current fill color to the palette": "Geçerli dolgu rengini palete ekle",
  "Add color": "Renk ekle",
  // Fırça kütüphanesi (v2.26).
  "Couldn't load the brush {name}.": "{name} fırçası yüklenemedi.",
  "Free brushes that come with kare (public domain, CC0): by Catherine (Cat's Basics) and Kenney. Picking one adds it to this project.":
    "kare ile gelen ücretsiz fırçalar (kamu malı, CC0): Catherine (Cat's Basics) ve Kenney'den. Birini seçmek onu bu projeye ekler.",
  "Brush library": "Fırça kütüphanesi",
  "{name} (adds it to this project)": "{name} (bu projeye ekler)",
  // Islak boya (v2.26).
  "Paint Brush on raster layers picks up the colors under it and mixes them into its paint. Brushed lines ignore it":
    "Raster katmanlarda Boya Fırçası altındaki renkleri alır ve boyasına karıştırır. Fırçalı çizgiler bunu yok sayar",
  "Wet paint (Paint Brush)": "Islak boya (Boya Fırçası)",
  "Mix: how much of the color under the brush is picked up. Water: thins the paint. Lasts: how many brush widths the paint goes before it runs out (0: never)":
    "Karışım: fırçanın altındaki rengi ne kadar aldığı. Su: boyayı inceltir. Süre: boya bitmeden kaç fırça genişliği gider (0: hiç bitmez)",
  "Mix%": "Karışım%",
  "Water%": "Su%",
  "Lasts ×": "Süre ×",
  // İkili fırça (v2.26).
  "Stamp a second brush along the same stroke and use it to shape the stroke: dry brush, broken or torn edges":
    "Aynı çizgi boyunca ikinci bir fırça bas ve çizgiyi onunla biçimlendir: kuru fırça, kırık ya da yırtık kenarlar",
  "Dual brush": "İkili fırça",
  "Second tip": "İkinci uç",
  "Second brush tip": "İkinci fırça ucu",
  Combine: "Birleştir",
  "How the second tip shapes the stroke": "İkinci ucun çizgiyi nasıl biçimlendirdiği",
  "Keep where both: paint stays only where the second tip also stamps. Cut out: the second tip removes paint":
    "İkisinin olduğu yer: boya yalnızca ikinci ucun da bastığı yerde kalır. Oy: ikinci uç boyayı siler",
  "Keep where both": "İkisinin olduğu yer",
  "Cut out": "Oy",
  "Size of the second tip, as % of the stroke width":
    "İkinci ucun boyu, çizgi kalınlığının yüzdesi",
  "Tip size%": "Uç boyu%",
  "Tip spacing%": "Uç aralığı%",
  "Random variation for every stamp of the second tip":
    "İkinci ucun her damgası için rastgele değişim",
  "Tip scatter%": "Uç saçılması%",
  "Tip angle°": "Uç açısı°",
  "Tip size jitter%": "Uç titremesi%",
  Paper: "Kâğıt",
  Canvas: "Tuval",
  Rough: "Pürüzlü",
  "Size%": "Boyut%",
  Taper: "İncelme",
  "Thin ends of open strokes, as % of the stroke length":
    "Açık çizgilerin incelen uçları, çizgi uzunluğunun yüzdesi olarak",
  "Follow stroke direction": "Çizgi yönünü izle",
  "Turn each stamp along the stroke": "Her damgayı çizgi boyunca döndür",
  "Tint with stroke color": "Çizgi rengiyle boya",
  "Paint the brush in the stroke color: dark parts become the stroke color, light and transparent parts disappear":
    "Fırçayı çizgi rengine boya: koyu kısımlar çizgi rengi olur, açık ve saydam kısımlar kaybolur",
  "Same on every frame": "Her karede aynı",
  "On: the stroke looks the same on every frame. Off: the random variation changes every frame (a hand-drawn 'boiling' line)":
    "Açık: çizgi her karede aynı görünür. Kapalı: rastgele değişim her karede değişir (elle çizilmiş 'kaynayan' çizgi)",
  "Go back to this brush's own settings": "Bu fırçanın kendi ayarlarına dön",
  "Reset to defaults": "Varsayılanlara dön",
  "Delete brush": "Fırçayı sil",
  "Delete this brush from the project; strokes that use it become plain lines":
    "Bu fırçayı projeden sil; onu kullanan çizgiler düz çizgi olur",

  // Metin ve not
  Font: "Yazı tipi",
  Bold: "Kalın",
  Italic: "İtalik",
  Align: "Hizala",
  "Text alignment": "Metin hizası",
  Left: "Sol",
  Center: "Orta",
  Right: "Sağ",
  "Text color": "Metin rengi",
  "Lines ×": "Satır ×",
  Reveal: "Görünme",
  "How much of the text shows, letter by letter: animate it from 0% to 100% for a typewriter effect":
    "Metnin harf harf ne kadarının göründüğü: daktilo etkisi için %0'dan %100'e canlandır",
  "Edit text on the canvas": "Metni tuvalde düzenle",
  "Note color": "Not rengi",
  "Notes show only while editing: never in exports or the player.":
    "Notlar yalnızca düzenlerken görünür: dışa aktarımda ve oynatıcıda hiç görünmez.",
  Yellow: "Sarı",
  Pink: "Pembe",
  Green: "Yeşil",
  Blue: "Mavi",

  // Şekil geçişi, bükme, raster, kamera
  "Shape Tween": "Şekil Geçişi",
  "Rebuilds the first shape with matching points and keys them from its own outline to the other shape's outline":
    "İlk şekli eşleşen noktalarla yeniden kurar ve onları kendi dış çizgisinden diğer şeklin dış çizgisine anahtarlar",
  Direction: "Yön",
  "Swap which shape turns into which": "Hangi şeklin hangisine dönüşeceğini değiştir",
  Swap: "Değiştir",
  "Upper → lower": "Üst → alt",
  "Lower → upper": "Alt → üst",
  "lower shape": "alttaki şekil",
  "upper shape": "üstteki şekil",
  "The {from} turns into the {to}, from this frame ({frame}) to frame {toFrame}. The {to} is used up: its outline becomes keys on the other shape.":
    "{from}, bu kareden ({frame}) {toFrame}. kareye kadar {to} biçimine dönüşür. {to} harcanır: dış çizgisi diğer şekilde anahtar olur.",
  To: "Bitiş",
  "Create the shape tween anyway?": "Yine de şekil geçişi oluşturulsun mu?",
  "Create tween": "Geçiş oluştur",
  "Warp · {name}": "Bükme · {name}",
  Mesh: "Ağ",
  Columns: "Sütun",
  Rows: "Satır",
  "Fit the mesh around this layer's drawings": "Ağı bu katmanın çizimlerinin çevresine sığdır",
  "Fit to content": "İçeriğe sığdır",
  "Drag mesh points with Warp Mesh (G) to bend everything in this layer. ] turns on soft selection, [ turns it down. To bend with a dial, edit an action and move the mesh there.":
    "Bu katmandaki her şeyi bükmek için ağ noktalarını Bükme Ağı (G) ile sürükle. ] yumuşak seçimi açar, [ azaltır. Kadranla bükmek için bir eylemi düzenle ve ağı orada taşı.",
  "Move the selected mesh points back to their rest place on this frame":
    "Seçili ağ noktalarını bu karede durgun yerlerine geri taşı",
  "Move all mesh points back to their rest place on this frame":
    "Bütün ağ noktalarını bu karede durgun yerlerine geri taşı",
  "Reset selected": "Seçileni sıfırla",
  "This removes the mesh's keys (also in actions). The current bend is kept.":
    "Bu, ağın anahtarlarını kaldırır (eylemlerdekiler de). Şu anki bükülme korunur.",
  "Remove keys": "Anahtarları kaldır",
  Raster: "Raster",
  "No drawing yet: paint with Paint Brush (5) to start one on this frame.":
    "Henüz çizim yok: bu karede başlatmak için Boya Fırçası (5) ile boya.",
  "Drawing {n} of {total}. Each drawing stays until the next one on the timeline.":
    "Çizim {n} / {total}. Her çizim zaman çizelgesindeki bir sonrakine kadar kalır.",
  "Drawing {n} of {total}, shown from frame {frame}. Each drawing stays until the next one on the timeline.":
    "Çizim {n} / {total}, {frame}. kareden itibaren gösteriliyor. Her çizim zaman çizelgesindeki bir sonrakine kadar kalır.",
  "{width} × {height} pixels. Paint Brush (5) uses the line color; Raster Eraser (6) erases.":
    "{width} × {height} piksel. Boya Fırçası (5) çizgi rengini kullanır; Raster Silgi (6) siler.",
  "Add an empty drawing shown from this frame on (Shift+N)":
    "Bu kareden itibaren gösterilen boş bir çizim ekle (Shift+N)",
  "Copy the drawing shown at this frame and show the copy from here on (Alt+Shift+N)":
    "Bu karede gösterilen çizimi kopyala ve kopyayı buradan itibaren göster (Alt+Shift+N)",
  "Delete drawing": "Çizimi sil",
  "Delete this drawing? The frames that showed it show the drawing before it.":
    "Bu çizim silinsin mi? Onu gösteren karelerde önceki çizim gösterilir.",
  Zoom: "Yakınlık",
  "Remove the camera's keys and show the whole page again":
    "Kameranın anahtarlarını kaldır ve bütün sayfayı yeniden göster",
  "The camera belongs to the main timeline. Finish editing the action to move it.":
    "Kamera ana zaman çizelgesine aittir. Taşımak için eylemi düzenlemeyi bitir.",
  "Camera X": "Kamera X",
  "Camera Y": "Kamera Y",
  "Camera zoom": "Kamera yakınlığı",
  "Camera angle": "Kamera açısı",

  // ── Zaman çizelgesi ─────────────────────────────────────────────────────
  Timeline: "Zaman çizelgesi",
  "Timeline view": "Zaman çizelgesi görünümü",
  Keys: "Anahtarlar",
  "Key rows": "Anahtar satırları",
  Curves: "Eğriler",
  "Motion curves: drag keys to change values, drag Bezier handles to shape the motion":
    "Hareket eğrileri: değerleri değiştirmek için anahtarları, hareketi biçimlendirmek için Bezier tutamaklarını sürükle",
  "No curves to show. Select an animated layer, or click channel names (open a layer with ▸) to pick curves.":
    "Gösterilecek eğri yok. Animasyonlu bir katman seç ya da eğri seçmek için kanal adlarına tıkla (katmanı ▸ ile aç).",
  "No keys yet. Go to a frame other than 0 and change a layer or its points; a key is created automatically.":
    "Henüz anahtar yok. 0 dışında bir kareye git ve bir katmanı ya da noktalarını değiştir; anahtar otomatik oluşur.",
  "Click to show or hide this curve": "Bu eğriyi göstermek ya da gizlemek için tıkla",
  "{name} · click to select": "{name} · seçmek için tıkla",
  "{name} · frame {frame} · {value}": "{name} · kare {frame} · {value}",
  Interpolation: "Ara değer biçimi",
  "Interpolation for new keys": "Yeni anahtarların ara değer biçimi",
  "Use this for the selected keys and for keys you create from now on":
    "Bunu seçili anahtarlar ve bundan sonra oluşturacağın anahtarlar için kullan",
  "Use this for keys you create from now on":
    "Bunu bundan sonra oluşturacağın anahtarlar için kullan",
  "Copy keys": "Anahtarları kopyala",
  "Delete keys": "Anahtarları sil",
  "Delete key": "Anahtarı sil",
  "Delete the selected keys (or the active layer's keys at this frame)":
    "Seçili anahtarları (ya da etkin katmanın bu karedeki anahtarlarını) sil",
  "Paste the copied keys at the current frame": "Kopyalanan anahtarları geçerli kareye yapıştır",
  Ripple: "Kaydır",
  "Ripple: moving keys also moves the later keys of the same channels":
    "Kaydır: anahtarları taşımak aynı kanallardaki sonraki anahtarları da taşır",
  "Frame {n}": "Kare {n}",
  "Frame {n} (layer frame {own})": "Kare {n} (katman karesi {own})",
  Frame: "Kare",
  Frames: "Kareler",
  "Current frame / last frame": "Geçerli kare / son kare",
  Duration: "Süre",
  "Go to start": "Başa git",
  "Go to start (Home)": "Başa git (Home)",
  "Go to end": "Sona git",
  "Go to end (End)": "Sona git (End)",
  "Previous frame": "Önceki kare",
  "Previous frame (,)": "Önceki kare (,)",
  "Next frame": "Sonraki kare",
  "Next frame (.)": "Sonraki kare (.)",
  "Play / pause (Space or Enter)": "Oynat / duraklat (Space ya da Enter)",
  "Previous drawing": "Önceki çizim",
  "Next drawing": "Sonraki çizim",
  "{name} ({key}). Hold to look at it, release to come back.":
    "{name} ({key}). Bakmak için basılı tut, geri dönmek için bırak.",
  "{name}: select a frame-by-frame drawing (switch or raster layer) first.":
    "{name}: önce kare kare bir çizim (switch ya da raster katman) seç.",
  "Light table": "Işık masası",
  "Onion skin": "Soğan kabuğu",
  "Onion skin: show nearby frames faintly (Shift+O)":
    "Soğan kabuğu: yakındaki kareleri soluk göster (Shift+O)",
  "Onion skin settings": "Soğan kabuğu ayarları",
  "Onion skin settings: {n} {unit} before and after":
    "Soğan kabuğu ayarları: önce ve sonra {n} {unit}",
  "The frames just before and after the current frame":
    "Geçerli karenin hemen öncesindeki ve sonrasındaki kareler",
  Drawings: "Çizimler",
  "In frame-by-frame animation: the drawings before and after, however many frames each one is shown":
    "Kare kare animasyonda: her biri kaç kare gösterilirse gösterilsin, önceki ve sonraki çizimler",
  "Only the active layer (or its switch layer)":
    "Yalnızca etkin katman (ya da onun switch katmanı)",
  "Every visible layer": "Görünür her katman",
  "Outlines only": "Yalnızca dış çizgiler",
  "Draw only thin outlines, without fills": "Dolgusuz, yalnızca ince dış çizgiler çiz",
  Before: "Önce",
  After: "Sonra",
  "Color before": "Önceki renk",
  "Color after": "Sonraki renk",
  "Color of the frames before": "Önceki karelerin rengi",
  "Color of the frames after": "Sonraki karelerin rengi",
  "How strong the nearest frame shows; farther ones are fainter":
    "En yakın karenin ne kadar belirgin göründüğü; uzaktakiler daha soluk",
  Range: "Aralık",
  "Layer order": "Katman sırası",
  "Position X": "Konum X",
  "Position Y": "Konum Y",
  "Scale X": "Ölçek X",
  "Scale Y": "Ölçek Y",
  Drawing: "Çizim",
  Audio: "Ses",
  "Remove audio": "Sesi kaldır",
  Volume: "Ses düzeyi",
  Mute: "Sessiz",
  Unmute: "Sesi aç",
  "{name} · drag to move in time": "{name} · zamanda taşımak için sürükle",
  "{name} · volume {percent}% · click for settings":
    "{name} · ses düzeyi %{percent} · ayarlar için tıkla",
  "Loading {name}…": "{name} yükleniyor…",
  "Start frame": "Başlangıç karesi",
  Marker: "İşaretçi",
  Markers: "İşaretçiler",
  "Markers: Shift+M adds one at the current frame":
    "İşaretçiler: Shift+M geçerli kareye bir tane ekler",
  "(no label)": "(etiketsiz)",
  "Frame {n} · drag to move, double-click to edit":
    "Kare {n} · taşımak için sürükle, düzenlemek için çift tıkla",
  "Clip start": "Klip başlangıcı",
  "Clip start (loops)": "Klip başlangıcı (döngülü)",
  ", then {name}": ", sonra {name}",
  Event: "Olay",
  "In games": "Oyunlarda",
  "Just a marker": "Yalnızca işaretçi",
  "Clip start (label = clip name)": "Klip başlangıcı (etiket = klip adı)",
  "Event (label = event name, note = data)": "Olay (etiket = olay adı, not = veri)",
  "Loop (walk, idle)": "Döngü (yürüme, bekleme)",
  "Then play": "Sonra oynat",
  "The clip a game plays when this one ends": "Bu bittiğinde oyunun oynattığı klip",
  "For the sprite sheet export (games): a clip start begins a named animation that runs to the next clip start; an event (footstep, sound, effect) fires on this frame":
    "Sprite sheet çıktısı için (oyunlar): klip başlangıcı bir sonraki klip başlangıcına kadar süren adlı bir animasyon başlatır; olay (ayak sesi, ses, efekt) bu karede tetiklenir",
  "e.g. AI, O, MBP for lip-sync": "ör. dudak senkronu için AI, O, MBP",
  Clips: "Klipler",

  // ── Sahneler ────────────────────────────────────────────────────────────
  Scenes: "Sahneler",
  "Scenes: go to another scene, add, rename, reorder or delete scenes":
    "Sahneler: başka bir sahneye git, sahne ekle, yeniden adlandır, sırala ya da sil",
  "New scene": "Yeni sahne",
  "Add an empty scene after this one": "Bundan sonra boş bir sahne ekle",
  "Copy this scene with its layers, animation and sound":
    "Bu sahneyi katmanları, animasyonu ve sesiyle kopyala",
  "Move this scene earlier": "Bu sahneyi öne al",
  "Move this scene later": "Bu sahneyi geriye al",
  "Delete scene": "Sahneyi sil",
  "Delete this scene": "Bu sahneyi sil",
  'Delete the scene "{name}" and everything in it?':
    '"{name}" sahnesi ve içindeki her şey silinsin mi?',
  "The scene you are editing": "Düzenlediğin sahne",
  "Go to this scene": "Bu sahneye git",
  "This scene": "Bu sahne",
  "All scenes (one file)": "Bütün sahneler (tek dosya)",

  // ── Belge ayarları ──────────────────────────────────────────────────────
  "Document settings": "Belge ayarları",
  "Frame rate": "Kare hızı",
  Grid: "Izgara",
  "Spacing of the grid shown with View → Toggle Grid ('). Saved in this browser, not in the file.":
    "Görünüm → Izgarayı Aç/Kapat (') ile gösterilen ızgaranın aralığı. Dosyaya değil, bu tarayıcıya kaydedilir.",
  "{frames} frames = {seconds} seconds. Keys stay on their frame numbers: changing the frame rate speeds the animation up or slows it down. Changing the size doesn't scale the drawings; it only changes the stage area.":
    "{frames} kare = {seconds} saniye. Anahtarlar kare numaralarında kalır: kare hızını değiştirmek animasyonu hızlandırır ya da yavaşlatır. Boyutu değiştirmek çizimleri ölçeklemez, yalnızca sahne alanını değiştirir.",

  // ── Dışa aktarma ────────────────────────────────────────────────────────
  "Video (MP4, H.264)": "Video (MP4, H.264)",
  "Video (WebM)": "Video (WebM)",
  "PNG sequence (.zip)": "PNG dizisi (.zip)",
  "Sprite sheet for games (.png + .json)": "Oyunlar için sprite sheet (.png + .json)",
  "Web page (.html, with player)": "Web sayfası (.html, oynatıcılı)",
  "Lottie (.json)": "Lottie (.json)",
  "Project (.json)": "Proje (.json)",
  "not available in this browser": "bu tarayıcıda kullanılamıyor",
  Size: "Boyut",
  "Export the scene you see, or all scenes one after another in one file":
    "Gördüğün sahneyi ya da bütün sahneleri art arda tek dosyada dışa aktar",
  "Export only the layers of a layer comp (Layer Comps section)":
    "Yalnızca bir katman düzeninin katmanlarını dışa aktar (Katman Düzenleri bölümü)",
  "Visible layers": "Görünür katmanlar",
  "Each comp (one file each)": "Her düzen (her biri ayrı dosya)",
  "Export the characters in another skin (Skins section of a bone or group layer)":
    "Karakterleri başka bir kostümle dışa aktar (kemik ya da grup katmanının Kostümler bölümü)",
  "Each skin (one file each)": "Her kostüm (her biri ayrı dosya)",
  From: "Başlangıç",
  "Transparent background": "Saydam arka plan",
  "All frames in one PNG and a .json that game engines read (Aseprite format: Phaser, Godot, Unity, Defold). Markers set as a clip start or an event in the marker dialog become animations and events. Clips: {clips}, events: {events}.":
    "Bütün kareler tek bir PNG'de, oyun motorlarının okuduğu bir .json ile (Aseprite biçimi: Phaser, Godot, Unity, Defold). İşaretçi penceresinde klip başlangıcı ya da olay olarak ayarlanan işaretçiler animasyon ve olay olur. Klipler: {clips}, olaylar: {events}.",
  "One .html file with the animation and a player: it plays in any browser, also offline, and can be put on a website. It always holds the whole animation, with sound.":
    "Animasyonu ve bir oynatıcıyı içeren tek bir .html dosyası: her tarayıcıda, çevrimdışı da oynar ve bir web sitesine konabilir. Her zaman bütün animasyonu sesiyle birlikte içerir.",
  "One .html file with the animation and a player: it plays in any browser, also offline, and can be put on a website. It always holds the whole animation.":
    "Animasyonu ve bir oynatıcıyı içeren tek bir .html dosyası: her tarayıcıda, çevrimdışı da oynar ve bir web sitesine konabilir. Her zaman bütün animasyonu içerir.",
  "For web and mobile apps (Lottie players). Vector layers only, as moved by bones, warps and the camera; images, text, gradients, effects and masks are left out.":
    "Web ve mobil uygulamalar için (Lottie oynatıcıları). Yalnızca vektör katmanları, kemiklerin, bükmelerin ve kameranın hareket ettirdiği hâliyle; resimler, metin, gradyanlar, efektler ve maskeler dışarıda kalır.",
  "Lottie has no sound.": "Lottie'de ses yok.",
  "GIF frame delays use 10 ms steps, so the speed may differ slightly":
    "GIF kare gecikmeleri 10 ms adımlarla çalışır, bu yüzden hız biraz farklı olabilir",
  "Includes the sound": "Sesi içerir",
  "This format has no sound": "Bu biçimde ses yok",
  "Frame {done} / {total}": "Kare {done} / {total}",
  "{what} ({n} of {total})": "{what} ({n} / {total})",
  "with sound": "sesli",
  "without sound (this browser can't encode audio)": "sessiz (bu tarayıcı ses kodlayamıyor)",
  "{n} files ({names})": "{n} dosya ({names})",
  "Downloaded {what}": "İndirildi: {what}",
  "Saved {what}": "Kaydedildi: {what}",
  // Lottie çıktı uyarıları (exporter)
  "Image and raster layers are not in Lottie output.":
    "Resim ve raster katmanlar Lottie çıktısında yok.",
  "Layer effects are not in Lottie output.": "Katman efektleri Lottie çıktısında yok.",
  "Masks are not in Lottie output.": "Maskeler Lottie çıktısında yok.",
  "Particle layers are not in Lottie output.": "Parçacık katmanları Lottie çıktısında yok.",
  "Text layers are not in Lottie output.": "Metin katmanları Lottie çıktısında yok.",
  "Gradient and texture fills became their plain color.":
    "Gradyan ve doku dolguları düz renklerine dönüştü.",
  "Brush lines became plain lines.": "Fırça çizgileri düz çizgiye dönüştü.",

  // ── İçe aktarma ─────────────────────────────────────────────────────────
  "Couldn't import {file}.": "{file} içe aktarılamadı.",
  "Import {file}": "{file} içe aktar",
  "Update {layer} from {file}": "{layer} katmanını {file} dosyasından güncelle",
  "kare will add:": "kare şunları ekleyecek:",
  "kare will change:": "kare şunları değiştirecek:",
  "Skip hidden layers": "Gizli katmanları atla",
  "Bones, bindings and animation are kept. Layers no longer in the file are not deleted.":
    "Kemikler, bağlar ve animasyon korunur. Artık dosyada olmayan katmanlar silinmez.",
  "Tip: tags in layer names, like {example}, build a rig while importing. See the user guide (Files and export → Import PSD).":
    "İpucu: katman adlarındaki {example} gibi etiketler içe aktarırken iskelet kurar. Kullanım kılavuzuna bak (Files and export → Import PSD).",
  "Clipping masks were ignored.": "Kırpma maskeleri yok sayıldı.",
  "Layer masks were ignored.": "Katman maskeleri yok sayıldı.",
  "Layer styles (shadows, strokes…) were ignored.":
    "Katman stilleri (gölgeler, çizgiler…) yok sayıldı.",
  "Text layers came in as pictures.": "Metin katmanları resim olarak geldi.",
  "Some blend modes kare doesn't have were set to Normal.":
    "kare'de olmayan bazı karışım modları Normal yapıldı.",
  "Blend modes inside [merge] groups were merged as Normal.":
    "[merge] gruplarının içindeki karışım modları Normal olarak birleştirildi.",
  "Unknown tag [{tag}] was ignored.": "Bilinmeyen [{tag}] etiketi yok sayıldı.",
  "Adjustment, fill and empty layers were skipped.": "Ayar, dolgu ve boş katmanlar atlandı.",
  "[flex] needs a [bone] above it; it was ignored.":
    "[flex] üstünde bir [bone] ister; yok sayıldı.",
  "Not a readable PSD file: {error}": "Okunabilir bir PSD dosyası değil: {error}",
  "The PSD has no picture layers (a flat image? Use More layer types ▸ Image…).":
    "PSD'de resim katmanı yok (düz bir resim mi? Diğer katman türleri ▸ Resim… kullan).",
  "{n} image, in this order: {files}. It becomes one raster layer, {name}, with one drawing per image.":
    "{n} resim, bu sırayla: {files}. Her resim bir çizim olmak üzere tek bir raster katman olur: {name}.",
  "{n} images, in this order: {files}. They become one raster layer, {name}, with one drawing per image.":
    "{n} resim, bu sırayla: {files}. Her resim bir çizim olmak üzere tek bir raster katman olur: {name}.",
  "Start at frame": "Başlangıç karesi",
  "Each image": "Her resim",
  "1 frame (on ones)": "1 kare (birerli)",
  "{name}: {seconds} s, {width} × {height}. Its frames become one raster layer with one drawing per frame, taken at the document's {fps} fps.":
    "{name}: {seconds} sn, {width} × {height}. Kareleri, belgenin {fps} fps hızında alınarak her kare bir çizim olmak üzere tek bir raster katmanı olur.",
  "From (s)": "Başı (sn)",
  "To (s)": "Sonu (sn)",
  Take: "Al",
  "Every frame (on ones)": "Her kare (birerli)",
  "Every 2nd frame (on twos)": "İki karede bir (ikişerli)",
  "Every 3rd frame (on threes)": "Üç karede bir (üçerli)",
  "Every 4th frame (on fours)": "Dört karede bir (dörderli)",
  "Smaller file and faster import": "Daha küçük dosya ve daha hızlı içe aktarma",
  "Half size ({width} × {height})": "Yarı boyut ({width} × {height})",
  "Nothing to import: choose a longer range.":
    "İçe aktarılacak bir şey yok: daha uzun bir aralık seç.",
  "{n} drawings of {width} × {height} on frames {first}–{last}.":
    "{first}–{last}. karelerde {width} × {height} boyutunda {n} çizim.",
  "Only the first {max} frames are imported; choose a shorter range for the rest.":
    "Yalnızca ilk {max} kare içe aktarılır; geri kalanı için daha kısa bir aralık seç.",
  "Reference only (guide layer, not exported)":
    "Yalnızca referans (kılavuz katman, dışa aktarılmaz)",
  "A guide shows only while you work and is never exported: draw the clean lines on a layer above it":
    "Kılavuz yalnızca çalışırken görünür ve hiç dışa aktarılmaz: temiz çizgileri üstündeki bir katmana çiz",
  "Frames {first}–{last}.": "Kareler {first}–{last}.",
  "The document gets longer: {end} frames instead of {duration}.":
    "Belge uzar: {duration} yerine {end} kare.",
  "Move the keys on the layer's row in the timeline to change the timing later.":
    "Zamanlamayı sonra değiştirmek için zaman çizelgesinde katmanın satırındaki anahtarları taşı.",

  // ── Tur ─────────────────────────────────────────────────────────────────
  "Welcome to kare": "kare'ye hoş geldin",
  "Let's make a bouncing ball in a few minutes. You can leave the tour any time with Esc and open it again from Help → Show Tour.":
    "Birkaç dakikada zıplayan bir top yapalım. Turdan istediğin zaman Esc ile çıkabilir, Yardım → Turu Göster ile yeniden açabilirsin.",
  "1 · Pick a drawing tool": "1 · Bir çizim aracı seç",
  "Choose Pencil (P) to draw freehand, or Curve (C) to place points. Hover a tool to see its hint.":
    "Serbest çizmek için Kalem (P), nokta yerleştirmek için Eğri (C) aracını seç. İpucunu görmek için imleci bir aracın üzerine getir.",
  "2 · Draw the ball": "2 · Topu çiz",
  "Draw a circle near the top of the page. Dragging with the middle mouse button pans, the mouse wheel zooms and Shift+1 fits the page.":
    "Sayfanın üst kısmına bir daire çiz. Orta fare tuşuyla sürüklemek kaydırır, fare tekerleği yakınlaştırır, Shift+1 sayfayı sığdırır.",
  "3 · Give it a color": "3 · Renk ver",
  "With the ball selected, click Fill in the options bar above the canvas to pick a color.":
    "Top seçiliyken renk seçmek için tuvalin üstündeki seçenek çubuğunda Dolgu'ya tıkla.",
  "The ball lives on a layer. The Transform Layer tool (L) moves, scales and rotates the whole layer.":
    "Top bir katmanda duruyor. Katmanı Dönüştür aracı (L) bütün katmanı taşır, ölçekler ve döndürür.",
  "Go to frame 12 and drag the ball down with Transform Layer: a key is recorded automatically. At frame 24 drag it back up. Press Enter to play.":
    "12. kareye git ve topu Katmanı Dönüştür ile aşağı sürükle: anahtar otomatik kaydedilir. 24. karede onu yeniden yukarı sürükle. Oynatmak için Enter'a bas.",
  "Find any command": "Her komutu bul",
  "Menus list every command with its shortcut. Press Ctrl+Space to search commands by name; shortcuts can be changed in Help → Keyboard Shortcuts.":
    "Menüler her komutu kısayoluyla listeler. Komutları adıyla aramak için Ctrl+Space'e bas; kısayollar Yardım → Klavye Kısayolları'ndan değiştirilebilir.",
  "Skip tour": "Turu atla",
  "Start animating": "Canlandırmaya başla",

  // ── Diğer ───────────────────────────────────────────────────────────────
  "Fit to screen (Shift+1)": "Ekrana sığdır (Shift+1)",
  Fit: "Sığdır",
  "Actual size: 100% (Shift+0). Zoom in and out with = and −, or Ctrl + mouse wheel.":
    "Gerçek boyut: %100 (Shift+0). = ve − ile ya da Ctrl + fare tekerleğiyle yakınlaştır ve uzaklaştır.",
  "Zoom {percent}%, set to 100%": "Yakınlık %{percent}, %100 yap",
  "View rotated {angle}°, reset rotation": "Görünüm {angle}° döndürüldü, dönüşü sıfırla",
  "Reset rotation (Shift+5)": "Dönüşü sıfırla (Shift+5)",
  "{fps} FPS · render {render} ms · worst {worst} ms":
    "{fps} FPS · çizim {render} ms · en kötü {worst} ms",
  "Copy error report": "Hata raporunu kopyala",
  "Copy this error report:": "Bu hata raporunu kopyala:",
  "kare ran into an unexpected error and has to reload. Your work is autosaved in this browser and will be restored.":
    "kare beklenmedik bir hatayla karşılaştı ve yeniden yüklenmesi gerekiyor. Çalışman bu tarayıcıda otomatik kaydedildi ve geri yüklenecek.",
  "kare ran into an unexpected error. You can keep working, but save your project soon. Reloading restores your autosaved work.":
    "kare beklenmedik bir hatayla karşılaştı. Çalışmaya devam edebilirsin ama projeni yakında kaydet. Yeniden yüklemek otomatik kaydedilen çalışmanı geri getirir.",
  "The error report contains the kare version, your browser and the error itself, not your drawing. Nothing is sent anywhere; paste it into a bug report if you like.":
    "Hata raporunda kare sürümü, tarayıcın ve hatanın kendisi bulunur, çizimin bulunmaz. Hiçbir yere bir şey gönderilmez; istersen bir hata bildirimine yapıştır.",
  "kare project": "kare projesi",
  "kare project (JSON)": "kare projesi (JSON)",
  // Geri alma geçmişi: uygulamanın kendi işlem adları
  "Rename bone": "Kemiği yeniden adlandır",
  "Bone delay": "Kemik gecikmesi",
  "Squash and stretch": "Ezme ve uzatma",
  "Squash volume": "Ezme hacmi",
  "Limit bone angle": "Kemik açısını sınırla",
  "Remove angle limit": "Açı sınırını kaldır",
  "Stop following": "İzlemeyi durdur",
  "Set IK target": "IK hedefi ayarla",
  "Remove IK target": "IK hedefini kaldır",
  "Set IK bend": "IK bükülmesini ayarla",
  "Set IK stretch": "IK uzamasını ayarla",
  "Copy bone transform": "Kemik dönüşümünü kopyala",
  "Rename action": "Eylemi yeniden adlandır",
  "Action length": "Eylem uzunluğu",
  "Rename brush": "Fırçayı yeniden adlandır",
  "Turn dial": "Kadranı döndür",
  "Rename layer": "Katmanı yeniden adlandır",
  "Toggle visibility": "Görünürlüğü değiştir",
  "Toggle lock": "Kilidi değiştir",
  "Type note": "Not yaz",
  "Note width": "Not genişliği",
  "Note text size": "Not yazı boyutu",
  "Symbol length": "Sembol uzunluğu",
  "Type text": "Metin yaz",
  "Text font": "Yazı tipi",
  "Text size": "Yazı boyutu",
  "Line spacing": "Satır aralığı",
  "Bold text": "Kalın yazı",
  "Italic text": "İtalik yazı",
  "Align text": "Metni hizala",
  "Reveal text": "Metin görünmesi",
  "Move marker": "İşaretçiyi taşı",
  "Move audio": "Sesi taşı",
  "Rename audio": "Sesi yeniden adlandır",
  "Audio volume": "Ses düzeyi",
  "Mute audio": "Sesi kapat",
  "Unmute audio": "Sesi aç",
  "Lip-sync from text": "Metinden dudak senkronu",
  "Import lip-sync": "Dudak senkronu içe aktar",
  "Reimport {file}": "{file} yeniden içe aktar",
  // Anahtarlanabilir görünürlük (v2.23)
  "Show layer": "Katmanı göster",
  "Hide layer": "Katmanı gizle",
  "Hide bone's drawing": "Kemiğin çizimini gizle",
  "Show bone's drawing": "Kemiğin çizimini göster",
  "Hide what this bone moves from this frame on (adds a key): layers bound to it and shapes whose points are all bound to it":
    "Bu kemiğin taşıdıklarını bu kareden itibaren gizle (anahtar ekler): ona bağlı katmanlar ve bütün noktaları ona bağlı şekiller",
  "Show what this bone moves from this frame on (adds a key)":
    "Bu kemiğin taşıdıklarını bu kareden itibaren göster (anahtar ekler)",
  "Show this bone on the canvas": "Bu kemiği tuvalde göster",
  "Hide this bone on the canvas while editing (what it moves stays visible)":
    "Bu kemiği düzenlerken tuvalde gizle (taşıdıkları görünür kalır)",
  "Hide from this frame on (adds a key). Alt+click: hide on every frame":
    "Bu kareden itibaren gizle (anahtar ekler). Alt+tık: her karede gizle",
  "Show from this frame on (adds a key). Alt+click: show on every frame":
    "Bu kareden itibaren göster (anahtar ekler). Alt+tık: her karede göster",
  Visibility: "Görünürlük",
  // Renk efektleri (v2.23)
  "Color effects can be animated: changing them on a frame after 0 adds a key.":
    "Renk efektleri canlandırılabilir: 0. kare dışında değiştirmek anahtar ekler.",
  "Shifts every color around the color wheel": "Bütün renkleri renk çemberinde kaydırır",
  "0% is gray, 100% the colors as drawn, more is stronger":
    "%0 gri, %100 çizildiği gibi, fazlası daha canlı",
  Saturation: "Doygunluk",
  "0% is black, 100% the colors as drawn, more is brighter":
    "%0 siyah, %100 çizildiği gibi, fazlası daha parlak",
  Brightness: "Parlaklık",
  "Paints the layer with one color (a white flash when hit, a silhouette)":
    "Katmanı tek renge boyar (vurulunca beyaz parlama, siluet)",
  Tint: "Renklendirme",
  "A soft colored light around the layer": "Katmanın çevresinde yumuşak renkli ışık",
  Glow: "Işıma",
  // Hız grafiği (v2.23)
  "{name} · frame {frame} · {value} per frame": "{name} · {frame}. kare · kare başına {value}",
  "Speed graph: how fast each value changes, per frame. Flat is steady, a hill speeds up then slows down, 0 is still.":
    "Hız grafiği: her değerin kare başına ne kadar değiştiği. Düz çizgi sabit hız, tepe önce hızlanıp sonra yavaşlamak, 0 durmak demek.",
  // Pozlama tablosu (v2.23)
  "Exposure Sheet…": "Pozlama Tablosu…",
  "Exposure sheet": "Pozlama tablosu",
  Held: "Tutuluyor",
  Action: "Hareket",
  Sound: "Ses",
  "{name} · {frames} frames · {fps} fps · {seconds} s":
    "{name} · {frames} kare · {fps} fps · {seconds} sn",
  "No animated layers yet. Switch layers, frame-by-frame drawings and layers with keys get a column.":
    "Henüz canlandırılmış katman yok. Switch katmanları, kare kare çizimler ve anahtarı olan katmanlar birer sütun olur.",
  "A name marks the frame where a drawing starts; the line below it means it is held. ◆ is a key. Click a row to go to that frame.":
    "Ad, bir çizimin başladığı kareyi gösterir; altındaki çizgi çizimin tutulduğu anlamına gelir. ◆ bir anahtardır. O kareye gitmek için bir satıra tıkla.",
  "Print the sheet, or choose Save as PDF in the print window":
    "Tabloyu yazdır ya da yazdırma penceresinde PDF olarak kaydet’i seç",
  "Print…": "Yazdır…",
  // Kemik fiziği: konum ve ölçek (v2.23)
  "How hard the spring pulls back: low values lag and wobble more":
    "Yayın ne kadar sert geri çektiği: düşük değerler daha çok geride kalır ve sallanır",
  "How fast the wobbling dies down: 0 keeps wobbling for a long time":
    "Sallanmanın ne kadar çabuk söndüğü: 0 uzun süre sallanır",
  "Physics: parts of the bone follow the motion like a weight on a spring (hair, a tail, ears, cheeks). It starts at rest on frame 0.":
    "Fizik: kemiğin parçaları hareketi yaya bağlı bir ağırlık gibi izler (saç, kuyruk, kulak, yanak). 0. karede durgun başlar.",
  "The tip swings behind the motion: the bone turns":
    "Uç hareketin arkasından sallanır: kemik döner",
  Swing: "Sallanma",
  "The bone's start lags behind the motion and springs back, like a cheek or a belly. Works on pin bones too.":
    "Kemiğin başlangıcı hareketin gerisinde kalır ve yaylanarak döner (yanak, karın gibi). Pin kemiklerde de çalışır.",
  Position: "Konum",
  "The bone stretches when its tip is pulled and squashes when it is pushed, then springs back, like jelly":
    "Kemik ucu çekilince uzar, itilince kısalır, sonra jöle gibi yaylanarak geri döner",
  "Write the motion as keys on every frame of this bone (angle, position, scale) and turn its physics off, so you can adjust it by hand":
    "Hareketi bu kemiğin her karesine anahtar olarak yaz (açı, konum, ölçek) ve fiziğini kapat; sonra elle düzeltebilirsin",
  // Dosya boyutu sınırları (v2.24); metinler @kare/io ve PSD okuyucusundan gelir.
  "The file is too large to open ({size}; the limit is {limit}).":
    "Dosya açılamayacak kadar büyük ({size}; sınır {limit}).",
  "The package is too large to open (more than {size} or {count} files unpacked).":
    "Paket açılamayacak kadar büyük (açılınca {size} ya da {count} dosyadan fazla).",
  "The PSD canvas is too large ({width} × {height} pixels; the limit is 100 million pixels).":
    "PSD tuvali çok büyük ({width} × {height} piksel; sınır 100 milyon piksel).",
  // Parçacıklar (v2.24)
  "Particle layer": "Parçacık katmanı",
  Particles: "Parçacıklar",
  "Rain, snow, dust, sparks, fire or smoke; choose and adjust them in the layer settings":
    "Yağmur, kar, toz, kıvılcım, ateş ya da duman; katman ayarlarında seç ve ayarla",
  Rain: "Yağmur",
  Snow: "Kar",
  Dust: "Toz",
  Sparks: "Kıvılcım",
  Dots: "Noktalar",
  Streaks: "Çizgiler",
  Squares: "Kareler",
  Preset: "Hazır ayar",
  "Particle preset": "Parçacık hazır ayarı",
  "Replaces the settings with a ready-made effect for this page size. Fire and Smoke also add a blur (and Fire a glow) to the layer's effects; another preset removes them unless you changed them.":
    "Ayarları bu sayfa boyutuna göre hazır bir efektle değiştirir. Ateş ve Duman katmanın efektlerine bulanıklık da ekler (Ateş ayrıca ışıma); başka bir hazır ayar, değiştirmediysen bunları kaldırır.",
  Fire: "Ateş",
  "Particle drawing": "Parçacık çizimi",
  "The linked shapes are gone: a copy of them is used.":
    "Bağlı şekiller silinmiş: onların bir kopyası kullanılıyor.",
  "Follows the shapes on {layer}: edit them and the particles follow.":
    "{layer} katmanındaki şekilleri izler: onları düzenleyince parçacıklar da değişir.",
  "(missing layer)": "(katman yok)",
  Turn: "Dönüş",
  "How particles turn": "Parçacıkların nasıl döndüğü",
  "Tumble (leaves, confetti)": "Yuvarlanarak (yaprak, konfeti)",
  "Face where they go (birds)": "Gittiği yöne bakarak (kuş)",
  "Each particle draws this layer's shapes, as they look on this frame. Hide the layer so it shows only as particles.":
    "Her parçacık bu katmanın şekillerini bu karedeki halleriyle çizer. Yalnızca parçacık olarak görünsün diye katmanı gizle.",
  "The particles are born on the shape you chose (Layer → Particles from Selected Shapes)":
    "Parçacıklar seçtiğin şekilde doğar (Katman → Seçili Şekillerden Parçacıklar)",
  "Where on the shape": "Şeklin neresinde",
  Inside: "İçinde",
  "On the outline": "Kenarında",
  "Forget the shape and use a rectangle around it": "Şekli bırak, çevresindeki dikdörtgeni kullan",
  "Use a rectangle": "Dikdörtgen kullan",
  "To use a shape instead, select shapes on a vector layer and choose Layer → Particles from Selected Shapes.":
    "Bunun yerine bir şekil kullanmak için vektör katmanında şekilleri seç ve Katman → Seçili Şekillerden Parçacıklar'ı seç.",
  Smoke: "Duman",
  "Choose…": "Seç…",
  "Particle shape": "Parçacık biçimi",
  Emitter: "Yayıcı",
  "Where particles are born, in the layer's coordinates (width or height 0: a line)":
    "Parçacıkların doğduğu yer, katmanın koordinatında (genişlik ya da yükseklik 0: bir çizgi)",
  W: "Gen",
  H: "Yük",
  Rate: "Sıklık",
  "/s": "/sn",
  "How many particles are born each second. Change it on a later frame to make a key (let the rain die down).":
    "Saniyede kaç parçacık doğduğu. Anahtar yazmak için sonraki bir karede değiştir (yağmuru yavaşça dindir).",
  "Particle rate": "Parçacık sıklığı",
  Life: "Ömür",
  s: "sn",
  "How long each particle lives, in seconds": "Her parçacığın kaç saniye yaşadığı",
  "Particles are already falling on frame 0, as if it had started earlier":
    "Parçacıklar 0. karede zaten yağıyor, sanki daha önce başlamış gibi",
  "Already running on frame 0": "0. karede başlamış olsun",
  Motion: "Hareket",
  Variation: "Değişkenlik",
  "How much the speed differs between particles": "Parçacıkların hızının ne kadar farklı olduğu",
  "0° is right, 90° is down, −90° is up": "0° sağ, 90° aşağı, −90° yukarı",
  Spread: "Yayılma",
  "How widely the directions fan out around the direction":
    "Yönlerin ana yön çevresinde ne kadar geniş açıldığı",
  "Pulls the particles down while they fly (negative: up), like sparks falling back":
    "Uçarken parçacıkları aşağı çeker (negatif: yukarı), geri düşen kıvılcımlar gibi",
  Sway: "Salınım",
  "Side-to-side sway, like falling snowflakes": "Düşen kar taneleri gibi sağa sola salınma",
  Look: "Görünüş",
  "Size when born and when dying": "Doğarken ve sönerken boyut",
  "How much smaller some particles are": "Bazı parçacıkların ne kadar küçük olduğu",
  "Color when born and when dying; it blends in between":
    "Doğarken ve sönerken renk; arada karışır",
  "Start color": "Başlangıç rengi",
  "End color": "Bitiş rengi",
  "Particles fade in when born and fade out at the end":
    "Parçacıklar doğarken belirir, sonunda söner",
  "Fade in and out": "Belirip sönsün",
  Pattern: "Desen",
  "Change it for a different random pattern with the same settings":
    "Aynı ayarlarla başka bir rastgele desen için değiştir",
  "Particles are drawn fresh on every frame and can't be edited one by one. Move, scale or hide the layer like any other; its keys and effects apply.":
    "Parçacıklar her karede yeniden çizilir, tek tek düzenlenemez. Katmanı ötekiler gibi taşı, ölçekle ya da gizle; anahtarları ve efektleri uygulanır.",
  // Otomatik renklendirme (v2.24)
  "Auto-Color from Previous Drawing": "Önceki Çizimden Otomatik Boya",
  "Auto-Color Following Drawings": "Sonraki Çizimleri Otomatik Boya",
  "Nothing to color: the previous drawing has no fills (Paint Bucket), or no empty area here matches one.":
    "Boyanacak bir şey yok: önceki çizimde dolgu yok (Boya Kovası) ya da buradaki boş alanlardan hiçbiri onlarla eşleşmiyor.",
  "Colored {areas} areas in {drawings} drawings.": "{drawings} çizimde {areas} alan boyandı.",
  "Colored {areas} areas.": "{areas} alan boyandı.",
  "Auto-color": "Otomatik boya",
  // UI/UX incelemesi (2.26.x)
  "Brush for new strokes": "Yeni çizgilerin fırçası",
  "Brush of the selected shape": "Seçili şeklin fırçası",
  "Brush of the {n} selected shapes": "Seçili {n} şeklin fırçası",
  "The brush size is set with Size in the options bar.":
    "Fırça boyutu seçenek çubuğundaki Boyut ile ayarlanır.",
  "Spacing: gap between brush stamps, as % of the stroke width. Scatter: random shift of every stamp away from the stroke, as % of its width":
    "Aralık: fırça damgaları arasındaki boşluk, çizgi genişliğinin %'si. Saçılma: her damganın çizgiden rastgele uzaklaşması, genişliğinin %'si",
  "Reset settings": "Ayarları sıfırla",
  "All brushes, the brush library, importing brushes and brush settings (spacing, jitter, taper…)":
    "Bütün fırçalar, fırça kütüphanesi, fırça içe aktarma ve fırça ayarları (aralık, rastgelelik, incelme…)",
  "Brushes…": "Fırçalar…",
  "More about this": "Bununla ilgili daha fazla bilgi",
  "A color set gives every palette color another value (Day, Night, a costume…). Switching the set recolors every shape linked to the palette. New set copies the current one.":
    "Renk takımı her palet rengine başka bir değer verir (Gündüz, Gece, bir kostüm…). Takımı değiştirmek palete bağlı bütün şekillerin rengini değiştirir. Yeni takım geçerli takımı kopyalar.",
  "1 Point": "1 Nokta",
  "2 Points": "2 Nokta",
  "3 Points": "3 Nokta",
  "One vanishing point: straight-on views such as a road or a corridor":
    "Tek kaçış noktası: yol ya da koridor gibi karşıdan görünüşler",
  "Two vanishing points on the horizon: a corner of a building or a room":
    "Ufukta iki kaçış noktası: bir binanın ya da odanın köşesi",
  "A third point above or below: looking up at or down from a tall building":
    "Üstte ya da altta üçüncü nokta: yüksek bir binaya aşağıdan ya da yukarıdan bakış",
  "Vanishing points": "Kaçış noktaları",
  "Snap lines": "Çizgileri yapıştır",
  "The guide belongs to the scene and is saved with it; it is only shown in the editor, never in exports. With Snap lines on, Pencil, Paint Brush and Raster Eraser lines follow the guide line nearest to the direction you start drawing in; hold Alt to draw freely. Points outside the view show as arrows at its edge: zoom out to drag them.":
    "Kılavuz sahneye aittir ve onunla kaydedilir; yalnızca editörde görünür, dışa aktarmaya hiç girmez. Çizgileri yapıştır açıkken Kalem, Boya Fırçası ve Raster Silgi çizgileri, çizmeye başladığın yöne en yakın kılavuz doğrusunu izler; serbest çizmek için Alt'a basılı tut. Görünümün dışındaki noktalar kenarda ok olarak görünür: sürüklemek için uzaklaştır.",
};
