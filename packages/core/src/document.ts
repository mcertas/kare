import { ZERO, type FillRule, type Vec2 } from "@kare/geometry";
import { createId, type Id } from "./ids";

/** Dosya formatı sürümü. Uygulama sürümünden bağımsızdır; her artış bir migrasyon gerektirir. */
export const FORMAT_VERSION = 10;

export interface DocumentMeta {
  readonly name: string;
  readonly fps: number;
  readonly width: number;
  readonly height: number;
  /** Son kare (Moho'daki end frame, v2.27): animasyon 1..duration; 0. kare kurulum karesidir. */
  readonly duration: number;
}

/**
 * Katmanın üst katmana (ya da sahneye) göre dönüşümü. Uygulama sırası: pivot etrafında
 * ölçekle, pivot etrafında döndür, sonra (x, y) kadar taşı.
 */
export interface LayerTransform {
  readonly x: number;
  readonly y: number;
  /** Derece, saat yönünde (ekranda y aşağı doğru). */
  readonly rotation: number;
  readonly scaleX: number;
  readonly scaleY: number;
  /** Döndürme ve ölçekleme merkezi, katmanın kendi koordinatında. */
  readonly pivotX: number;
  readonly pivotY: number;
}

export const IDENTITY_TRANSFORM: LayerTransform = {
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  pivotX: 0,
  pivotY: 0,
};

export interface LayerBase {
  readonly id: Id;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  /** 0–1. Grup saydamlığı alt katmanlarınkiyle çarpılır. */
  readonly opacity: number;
  readonly transform: LayerTransform;
  /** Altındakilerle karışım modu (v1.4); yoksa `normal`. */
  readonly blend?: BlendMode;
  /** Katman efektleri (v1.4): gölge, bulanıklık, hareket bulanıklığı. */
  readonly effects?: LayerEffects;
  /** Katmanın kendi zamanı (v1.5): kaydırma ve hız; alt katmanlara da uygulanır. */
  readonly timing?: LayerTiming;
  /**
   * Pivot elle ayarlandı (v1.7.3): çizim değişince pivot artık kendiliğinden çizimin ortasına
   * alınmaz. Center pivot kaldırır.
   */
  readonly customPivot?: boolean;
  /** Yol izleme (v1.5): katmanın pivotu başka bir katmandaki şeklin yolunda ilerler. */
  readonly followPath?: FollowPath;
  /**
   * Derinlik (v1.10): kamera hareketinin bu katmana (ve alt katmanlarına) ne kadar etkidiği.
   * 1 (yoksa) = kamerayla tam, 0.5 = yarı (uzak arka plan), 0 = ekrana sabit (altyazı),
   * 1'den büyük = daha çok (yakın ön plan). Kayma, dönme ve yakınlığın üssü bu oranla çarpılır.
   * Alt katmanın kendi değeri varsa o geçerlidir (oran üstünkine eklenmez).
   */
  readonly parallax?: number;
  /**
   * Taslak katmanı (v1.14): yalnızca editörde (soluk) görünür; oynatıcıda, dışa aktarmada ve
   * onion skin'de çizilmez. Gruba verilirse alt katmanları da taslaktır. Eski sürümler alanı yok
   * sayar (katman normal görünür).
   */
  readonly guide?: boolean;
}

/**
 * Yol izleme: `layerId` vektör katmanındaki `shapeId` şeklinin ilk konturu yoldur. İlerleme
 * (0–1) `path` katman kanalıyla canlandırılır; kanal yoksa `progress`. Katmanın kayıtlı X/Y
 * değeri yol noktasına eklenen kaymadır. `orient`: katman yolun yönüne döner.
 */
export interface FollowPath {
  readonly layerId: Id;
  readonly shapeId: Id;
  readonly progress: number;
  readonly orient: boolean;
}

/**
 * Katman zamanı: katmanın (ve altındakilerin) gördüğü kare = (üstün karesi − `offset`) ×
 * `speed`. `offset` kare, `speed` 1 = normal hız.
 */
export interface LayerTiming {
  readonly offset: number;
  readonly speed: number;
}

export type BlendMode = "normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "add";

export const BLEND_MODES: readonly BlendMode[] = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "add",
];

/** Gölge: kayma ve yumuşaklık doküman biriminde, renk `#rrggbb`, saydamlık 0–1. */
export interface LayerShadow {
  readonly x: number;
  readonly y: number;
  readonly blur: number;
  readonly color: string;
  readonly opacity: number;
}

/**
 * Katman efektleri. Efekti olan katman (kapsa bütün alt katmanlarıyla) önce kendi başına çizilir,
 * sonra efektle birlikte altındakilerin üstüne konur.
 */
export interface LayerEffects {
  readonly shadow?: LayerShadow;
  /** Bulanıklık yarıçapı, doküman biriminde. */
  readonly blur?: number;
  /** Hareket bulanıklığı: katmanın bu kadar önceki karelerdeki hali silikleşerek arkasında. */
  readonly motionBlur?: number;
  /** Ton kaydırma (v2.23), derece (−180–180); yoksa 0. Canlandırılabilir (`hue`). */
  readonly hue?: number;
  /** Doygunluk katı (v2.23): 0 gri, 1 olduğu gibi, 2 iki kat; yoksa 1 (`saturation`). */
  readonly saturation?: number;
  /** Parlaklık katı (v2.23): 0 siyah, 1 olduğu gibi, 2 iki kat; yoksa 1 (`brightness`). */
  readonly brightness?: number;
  /** Renklendirme (v2.23): katman bu renge `amount` oranında boyanır (`tint` miktarı). */
  readonly tint?: LayerTint;
  /** Işıma (v2.23): katmanın çevresinde yumuşak renkli ışık (`glow` saydamlığı). */
  readonly glow?: LayerGlow;
}

/** Renklendirme: renk `#rrggbb`, miktar 0–1 (1: katmanın renkleri tamamen bu renk). */
export interface LayerTint {
  readonly color: string;
  readonly amount: number;
}

/** Işıma: renk `#rrggbb`, yayılma doküman biriminde, saydamlık 0–1. */
export interface LayerGlow {
  readonly color: string;
  readonly blur: number;
  readonly opacity: number;
}

/**
 * Noktanın kollarının birbirine bağlılığı.
 * - `corner`: kollar bağımsız; ikisi de sıfırsa keskin köşe.
 * - `smooth`: kollar aynı doğrultuda, uzunlukları bağımsız.
 * - `symmetric`: kollar birbirinin aynası.
 * - `auto`: kollar komşu noktalardan otomatik hesaplanır; kayıtlı kollar yok sayılır.
 */
export type PointMode = "corner" | "smooth" | "symmetric" | "auto";

export interface PathPoint {
  readonly id: Id;
  readonly x: number;
  readonly y: number;
  readonly mode: PointMode;
  /** Önceki noktaya doğru giden kol; noktaya göre bağıl. Sıfır vektör = kol yok. */
  readonly handleIn: Vec2;
  /** Sonraki noktaya doğru giden kol; noktaya göre bağıl. */
  readonly handleOut: Vec2;
  /**
   * Çizginin bu noktadaki kalınlığı, şeklin `strokeWidth` değerinin katı olarak (v1.1). Yoksa
   * 1. İki nokta arasında yumuşakça değişir; 0 çizgiyi o noktada sıfıra indirir.
   */
  readonly width?: number;
}

/** Noktaları sırayla kübik bezier parçalarıyla bağlanan yol. */
export interface Contour {
  readonly id: Id;
  readonly points: readonly PathPoint[];
  /** Kapalıysa son nokta ilk noktaya bağlanır. */
  readonly closed: boolean;
  /**
   * Çizgisi çizilmeyen parçalar (v1.1), parçanın başladığı noktanın kimliğiyle. Dolgu etkilenmez.
   * Nokta silinince kalan kimlik yok sayılır.
   */
  readonly hiddenEdges?: readonly Id[];
}

/** Renkler `#rrggbb` biçiminde; `null` = dolgu/çizgi yok. */
export interface ShapeStyle {
  readonly fill: string | null;
  readonly stroke: string | null;
  /** Dünya birimi cinsinden. */
  readonly strokeWidth: number;
  /** Birden çok kontur varken iç konturların delik olup olmayacağı. */
  readonly fillRule: FillRule;
  /** Çizgi fırçayla basılır; yoksa düz çizgi. Dolguyu etkilemez. */
  readonly brush?: StrokeBrush;
  /**
   * Vektör titremesi (v1.3): noktalar her `every` karede bir, en çok `amount` (katman birimi)
   * kadar rastgele oynar. Aynı kare her zaman aynı görünür.
   */
  readonly wobble?: Wobble;
  /**
   * Gradyan dolgu (v1.3). `fill` `null` değilken dolgu düz renk yerine gradyanla yapılır;
   * `fill` eski sürümler için yedek renktir (genellikle ilk durağın rengi).
   */
  readonly fillGradient?: GradientFill;
  /** Doku dolgu (v1.3); gradyandan önce gelir. `fill` yine yedek renktir. */
  readonly fillTexture?: TextureFill;
  /**
   * Renk paleti bağlantıları (v2.26, isteğe bağlı): dolgu ya da çizgi rengi paletteki bu örneğin
   * rengidir. `fill`/`stroke` her zaman o rengin kopyasıdır (eski sürümler aynı rengi görür);
   * örneğin rengi ya da etkin palet değişince palet komutları kopyayı günceller.
   */
  readonly fillSwatch?: Id;
  readonly strokeSwatch?: Id;
  /**
   * Çizgi açılması (v1.5): çizgi uzunluğunun yalnızca `strokeStart`–`strokeEnd` (0–1) arası
   * çizilir. Yoksa 0 ve 1. Dolguyu etkilemez; stil kanallarıyla canlandırılır.
   */
  readonly strokeStart?: number;
  readonly strokeEnd?: number;
}

/** Gradyanın bir durağı: `offset` 0 (başlangıç) ile 1 (bitiş) arası, renk `#rrggbb`. */
export interface GradientStop {
  readonly offset: number;
  readonly color: string;
}

/**
 * Gradyan: doğrusalda `from`'dan `to`'ya; dairesel gradyanda `from` merkez, `to` dış
 * çemberin bir noktası. Koordinatlar katmanın kendi koordinatında (şekille birlikte taşınır).
 * Duraklar `offset`'e göre sıralı, en az iki tane.
 */
export interface GradientFill {
  readonly type: "linear" | "radial";
  readonly from: Vec2;
  readonly to: Vec2;
  readonly stops: readonly GradientStop[];
}

/**
 * Doku: dokümandaki bir resmin tekrarıyla dolgu; ölçek (1 = resmin kendi boyu), açı (°) ve
 * kaydırma (`x`, `y`, katman biriminde; yoksa 0).
 */
export interface TextureFill {
  readonly textureId: Id;
  readonly scale: number;
  readonly angle: number;
  readonly x?: number;
  readonly y?: number;
}

/** Dokümana gömülü doku resmi (`.kare` paketinde `assets/` altında). */
export interface DocumentTexture {
  readonly id: Id;
  readonly name: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

export interface Wobble {
  readonly amount: number;
  readonly every: number;
}

/**
 * Fırça ayarları. Fırça bir görüntüdür (damga); çizgi boyunca aralıklarla basılır. Rastgele
 * değerler şeklin kimliğinden türeyen tohumla üretilir: aynı şekil aynı çizgiyi verir.
 */
export interface BrushSettings {
  /** Damgalar arası uzaklık, çizgi kalınlığının yüzdesi (ör. 25: kalınlığın dörtte biri). */
  readonly spacing: number;
  /** Damga çizginin yönüne döner. */
  readonly align: boolean;
  /** Derece; damga her basılışta ±bu kadar rastgele döner. */
  readonly angleJitter: number;
  /** 0–1; damga boyutu en fazla bu oranda rastgele küçülür. */
  readonly sizeJitter: number;
  /** 0–1; damga saydamlığı en fazla bu oranda rastgele azalır. */
  readonly opacityJitter: number;
  /** Çizgiye dik rastgele kayma, kalınlığın katı (0: hiç). */
  readonly scatter: number;
  /** 0–0,5; açık çizginin başında / sonunda incelen bölüm, çizgi uzunluğunun oranı. */
  readonly taperStart: number;
  readonly taperEnd: number;
  /**
   * Çizgi rengiyle renklendir: görüntünün koyu ve opak kısmı çizgi renginde basılır, açık ve
   * saydam kısmı görünmez (Moho gibi). Kapalıyken görüntü kendi renkleriyle basılır.
   */
  readonly tint: boolean;
  /**
   * `true`: çizgi her karede aynı ("kareden kareye rastgeleliği azalt"). `false`: rastgele
   * değerler her karede değişir (kaynayan çizgi).
   */
  readonly stable: boolean;
  /** Fırça dokusu (v2.26, isteğe bağlı): yoksa dokusuz. */
  readonly grain?: BrushGrain;
  /** İkili fırça (v2.26, isteğe bağlı): yoksa tek uç. */
  readonly dual?: BrushDual;
  /** Islak boya (v2.26, isteğe bağlı; yalnızca raster Paint Brush): yoksa kuru boya. */
  readonly wet?: BrushWet;
}

/**
 * Islak boya (wet paint, v2.26): raster boyamada fırça alttaki rengi alır ve taşıdığı renkle
 * karıştırır; boya sulandırılabilir ve iz boyunca tükenebilir. Vektör çizgiler (her karede
 * yeniden çizildikleri için) bunu yok sayar; eski sürümler de yok sayar ve korur.
 */
export interface BrushWet {
  /** 0–1: fırçanın her damgada alttaki rengi ne kadar aldığı. */
  readonly mix: number;
  /** 0–1: su; damgaların saydamlığı bu oranda azalır. */
  readonly dilution: number;
  /** Boyanın tükenmeden gittiği yol, çizgi kalınlığının katı (0: hiç tükenmez). */
  readonly charge: number;
}

/**
 * İkili fırça (dual brush, v2.26): ikinci bir fırça ucu aynı yol boyunca kendi ayarlarıyla
 * damgalanır ve ana çizgiyi maskeler (kuru fırça, yırtık kenar). Eski sürümler bu alanı yok sayar
 * (tek uçla çizer) ve korur.
 */
export interface BrushDual {
  /** İkinci ucun fırçası: yerleşik (`builtin:…`) ya da dokümana yüklenmiş fırça. */
  readonly brushId: string;
  /** `intersect`: yalnızca iki izin çakıştığı yerde boya kalır. `subtract`: ikinci iz oyar. */
  readonly mode: "intersect" | "subtract";
  /** İkinci ucun çapı, çizgi kalınlığının oranı. */
  readonly size: number;
  /** Damgalar arası uzaklık, ikinci ucun çapının yüzdesi. */
  readonly spacing: number;
  /** Çizgiye dik rastgele kayma, ikinci ucun çapının katı. */
  readonly scatter: number;
  /** Derece; her damga ±bu kadar rastgele döner. */
  readonly angleJitter: number;
  /** 0–1; damga boyu en fazla bu oranda rastgele küçülür. */
  readonly sizeJitter: number;
}

/**
 * Fırça dokusu (grain, v2.26): çizgi bir doku resmiyle maskelenir; resmin açık yerleri boyayı
 * `depth` oranında alır (koyu yerler kalır), kâğıt ya da tuval hissi verir. Eski sürümler bu
 * alanı yok sayar (dokusuz çizer) ve korur.
 */
export interface BrushGrain {
  /** Yerleşik doku (`builtin:paper` …) ya da dokümanın dokusu (`textures`). */
  readonly textureId: string;
  /**
   * `paper`: doku katmana sabittir (kâğıt; çizgi üstünden geçer). `stamp`: doku her damgayla
   * birlikte taşınır (fırçanın ucundaki doku).
   */
  readonly mode: "paper" | "stamp";
  /**
   * `paper`: bir doku pikseli kaç katman birimi. `stamp`: bir döşeme fırça görüntüsünün uzun
   * kenarının kaç katı.
   */
  readonly scale: number;
  /** 0–1: dokunun etkisi (0 hiç, 1 açık yerlerde boya tamamen kalkar). */
  readonly depth: number;
  /** Dokuyu ters çevirir: koyu yerler boyayı alır. */
  readonly invert: boolean;
  /** -1–1: dokunun açıklığına eklenir (v2.26, isteğe bağlı; yoksa 0). */
  readonly brightness?: number;
  /** -1–3: açık ve koyu yerler arası fark büyür (pozitif) ya da küçülür (v2.26; yoksa 0). */
  readonly contrast?: number;
}

/**
 * Dokümana gömülü fırça (içe aktarılmış PNG). `src` data URL'dir; `.kare` paketinde
 * `assets/` altında ayrı dosya. Renklendirmede görüntünün koyu ve opak kısmı çizgi renginde
 * basılır.
 */
export interface DocumentBrush {
  readonly id: Id;
  readonly name: string;
  readonly src: string;
  /** Piksel. */
  readonly width: number;
  readonly height: number;
  /** Fırça seçilince şekle kopyalanan ayarlar. */
  readonly defaults: BrushSettings;
}

/** Şeklin çizgisinde kullanılan fırça: kayıttaki fırçanın kimliği ve ayarları. */
export interface StrokeBrush {
  /** Yerleşik fırçalar `builtin:` ile başlar (ör. `builtin:pencil`). */
  readonly id: string;
  readonly settings: BrushSettings;
}

/**
 * Tek stil ile çizilen bir veya daha çok kontur. Konturlar birlikte doldurulur; böylece
 * dış konturun içindeki kontur bir delik olur. Yalnızca kapalı konturlar doldurulur.
 */
export interface Shape {
  readonly id: Id;
  readonly contours: readonly Contour[];
  readonly style: ShapeStyle;
}

export interface VectorLayer extends LayerBase {
  readonly type: "vector";
  /** Dizideki sıra çizim sırasıdır: sonraki şekil üstte görünür. */
  readonly shapes: readonly Shape[];
  /**
   * Patch katmanı (v1.4, Moho'daki gibi): şekilleri çizilmez; şekillerin alanında aynı kaptaki
   * alttaki katmanların dolguları çizgisiz yeniden çizilir (eklemlerdeki çizgi dikişini kapatır).
   */
  readonly patch?: boolean;
  /**
   * Metin (v1.8): katman bir metin katmanıdır. Eski sürümler alanı yok sayar ve katmanı boş
   * (yalnızca şekilleriyle) gösterir. Ayrı bir katman türü değildir (ADR 0018: yeni tür 2.0'da).
   */
  readonly text?: TextContent;
  /**
   * Not (v1.9): katman bir not katmanıdır; yapışkan not yalnızca editörde çizilir, dışa
   * aktarmada ve oynatıcıda görünmez. Eski sürümler alanı yok sayar (boş katman).
   */
  readonly note?: NoteContent;
}

/**
 * Not katmanının içeriği: `x`, `y` (katman koordinatında) notun sol üst köşesi, `width` genişliği;
 * yükseklik satır sayısından gelir. Yazı genişliğe göre sözcük sözcük kaydırılır.
 */
export interface NoteContent {
  readonly content: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** Yazı boyu, doküman biriminde. */
  readonly size: number;
  /** Kağıt rengi, `#rrggbb`. */
  readonly color: string;
}

export const NOTE_COLORS: readonly string[] = ["#fff3a3", "#ffd1dc", "#c9f2d0", "#cfe3ff"];

export const DEFAULT_NOTE: Omit<NoteContent, "content" | "x" | "y"> = {
  width: 480,
  size: 32,
  color: "#fff3a3",
};

export type TextAlign = "left" | "center" | "right";

/**
 * Metin katmanının içeriği ve görünüşü. `x`, `y` katman koordinatında metnin bağlandığı
 * nokta: ilk satırın üstü; hizalamaya göre sol kenar, orta ya da sağ kenar.
 */
export interface TextContent {
  readonly content: string;
  readonly x: number;
  readonly y: number;
  /** CSS font ailesi adı (dosyaya gömülmez). */
  readonly font: string;
  /** Doküman biriminde. */
  readonly size: number;
  /** `#rrggbb`. */
  readonly color: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly align: TextAlign;
  /** Satır aralığı, font boyunun katı. */
  readonly lineHeight: number;
  /**
   * Görünen harflerin oranı (0–1, daktilo efekti); `reveal` katman kanalıyla canlandırılır.
   * Yoksa 1.
   */
  readonly reveal?: number;
}

export const DEFAULT_TEXT: Omit<TextContent, "content" | "x" | "y"> = {
  font: "Arial",
  size: 72,
  color: "#1f2328",
  bold: false,
  italic: false,
  align: "left",
  lineHeight: 1.2,
};

/** Grup maskesi (v1.4): en alttaki alt katmanın dolu alanı diğerlerinin görünür kısmıdır. */
export interface MaskSettings {
  /** Maske katmanının kendisi de çizilsin mi? */
  readonly show: boolean;
}

/**
 * Kostüm (v2.12, Spine'daki skin): aynı iskelete giydirilen bir çizim takımı. `choices`:
 * switch katmanının kimliği → görünecek alt katmanın kimliği.
 */
export interface Skin {
  readonly id: Id;
  readonly name: string;
  readonly choices: Readonly<Record<Id, Id>>;
}

/** Alt katmanlarını birlikte dönüştüren kap. `children` alttan üste çizim sırasıyla. */
export interface GroupLayer extends LayerBase {
  readonly type: "group";
  readonly children: readonly Layer[];
  /**
   * Kostümler (v2.12): içerideki switch katmanlarının hangi çizimi göstereceği. Etkin kostümün
   * seçtiği switch'ler kendi anahtarlarını değil kostümü izler.
   */
  readonly skins?: readonly Skin[];
  /** Etkin kostümün kimliği; yoksa (ya da kostüm yoksa) switch'ler her zamanki gibi. */
  readonly activeSkin?: Id;
  /**
   * Canlandırılmış çizim sırası (v2.12): açıkken alt katmanların ön/arka sırası
   * `animation.layerOrder` kanalından gelir ve karede değişebilir. Kanal yoksa ya da kapalıysa
   * `children` sırası geçerlidir.
   */
  readonly animatedOrder?: boolean;
  /** Varsa grup, en alttaki katmanıyla maskelenir. */
  readonly mask?: MaskSettings;
}

/**
 * İçe aktarılmış bitmap; katmanın kendi koordinatında (0,0)–(width,height) alanını kaplar.
 * `src` şimdilik data URL'dir; v0.6'da proje paketindeki varlıklara (assets) taşınacak.
 */
export interface ImageLayer extends LayerBase {
  readonly type: "image";
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

/**
 * Bağlı sembolün örneği (v2.0): sembolün katmanlarını kendi dönüşümü, saydamlığı ve zamanıyla
 * çizer. Sembol değişince bütün örnekleri değişir. İçi doğrudan düzenlenmez (Edit Symbol).
 */
export interface SymbolLayer extends LayerBase {
  readonly type: "symbol";
  readonly symbolId: Id;
  /** Sembolün zaman çizelgesi bitince başa dönsün mü? Yoksa `true`; `false`: son karede durur. */
  readonly loop?: boolean;
}

/**
 * Bağlı sembol (v2.0): kendi katmanları ve kendi zaman çizelgesi olan parça. Kimlikler (katman,
 * nokta, kemik, şekil) doküman genelinde tekildir; kanalları sembolün kendi `animation`'ındadır.
 */
/**
 * Renk paleti (v2.26): adlı renk örnekleri ve onların renk takımları (ör. Gündüz, Gece). Her
 * takım her örneğe bir renk verir; etkin takımın renkleri bağlı şekillerde kullanılır.
 */
export interface DocumentPalette {
  readonly swatches: readonly PaletteSwatch[];
  readonly sets: readonly PaletteSet[];
  /** Etkin takımın kimliği. */
  readonly active: Id;
}

export interface PaletteSwatch {
  readonly id: Id;
  readonly name: string;
}

export interface PaletteSet {
  readonly id: Id;
  readonly name: string;
  /** Örnek kimliğinden renge (`#rrggbb`). */
  readonly colors: Readonly<Record<Id, string>>;
}

export interface SymbolDefinition {
  readonly id: Id;
  readonly name: string;
  readonly layers: readonly Layer[];
  readonly animation: Animation;
  /** Kare sayısı (≥ 1). */
  readonly duration: number;
}

/** Raster katmanının bir çizimi (v2.0). */
export interface RasterDrawing {
  readonly id: Id;
  /** PNG data URL (pakette `assets/` dosyası); `""` = boş çizim. */
  readonly src: string;
}

/**
 * Raster çizim katmanı (v2.0, format 9): katman koordinatında `width` × `height` piksellik
 * bitmap çizimler. Kare kare çizim için her çizim bir karede başlar ve bir sonraki çizime kadar
 * görünür: görünen çizim, switch katmanındaki gibi `animation.switches` kanalındadır (değer:
 * çizim kimliği); kanal yoksa `current`.
 */
export interface RasterLayer extends LayerBase {
  readonly type: "raster";
  readonly width: number;
  readonly height: number;
  readonly drawings: readonly RasterDrawing[];
  readonly current: Id | null;
}

/**
 * İskelet: kemik ağacı (`parentId` ile). Kemik konumları her karede ileri kinematikle
 * (ebeveynden çocuğa matris zinciri) hesaplanır.
 */
export interface Bone {
  readonly id: Id;
  readonly name: string;
  /** Kök kemik için `null`. */
  readonly parentId: Id | null;
  /**
   * Başlangıç noktası. Kök kemikte katman koordinatında; çocukta ebeveyn kemiğin
   * koordinatında (x ekseni ebeveyn boyunca, ebeveynin başlangıcından).
   */
  readonly x: number;
  readonly y: number;
  /** Derece, saat yönünde; kök kemikte katmana, çocukta ebeveyn kemiğe göre. */
  readonly angle: number;
  /** Ölçek uygulanmadan önceki uzunluk. */
  readonly length: number;
  /** Kemiği ve çocuklarını (ileride bağlı şekilleri) orantılı ölçekler. */
  readonly scale: number;
  /**
   * Esnek bağlamada etki alanının yarıçapı (kemik biriminde, boy gibi ölçekten önce).
   * Kemiğe bu uzaklığa kadar olan noktalar kemikten güçlü, daha uzaktakiler hızla azalan
   * oranda etkilenir. 0: kemik esnek bağlı noktaları etkilemez.
   */
  readonly strength: number;
  /** `#rrggbb`; editörde kemiğin rengi. */
  readonly color: string;
  /** Gizli kemik tuvalde çizilmez ve tıklanamaz; panelden seçilir. */
  readonly hidden: boolean;
  /** Kısıtlar; yoksa kemik yalnızca kendi değerleriyle (ileri kinematik) hareket eder. */
  readonly constraints?: BoneConstraints;
  /**
   * Pin kemik (v1.7): boyu olmayan, iğne gibi çizilen kemik; noktaları yerinde tutmak ve tek
   * başına oynatmak için (kaş, yanak). Boyu 0'dır.
   */
  readonly pin?: boolean;
  /**
   * Esneme ve basılma (v1.7): kemiğin boyu dinlenme boyundan farklıysa bağlı çizim kemik boyunca
   * aynı oranda uzar; `volume` (0–1) kadar da yanlardan incelir/şişer (1: alan korunur).
   */
  readonly squash?: { readonly volume: number };
  /**
   * Kemik seti (v1.7, Vitruvian): adı olan kemik yalnızca kemik katmanının etkin seti bu
   * olduğunda görünür ve çizimleri oynatır. Adsız kemik her zaman etkindir.
   */
  readonly set?: string;
  /**
   * Gecikmeli takip (v1.7): kemik, üst kemiklerinin hareketini `frames` kare geriden izler;
   * `amount` (0–1) gecikmenin gücü. Saç, kuyruk, kulak gibi ikincil hareket için.
   */
  readonly delay?: { readonly frames: number; readonly amount: number };
  /**
   * Fizik (v2.13): kemiğin ucu bir yaya bağlı kütle gibi animasyonun arkasından sallanır (saç,
   * kuyruk, kulak). Benzetim 0. kareden başlar; sonuç açıya eklenir.
   */
  readonly physics?: BonePhysics;
}

/** Kemiğin fizik ayarları (0–1; yerçekimi −1–1). */
export interface BonePhysics {
  /** Yayın sertliği: 1 ucu hemen yerine döndürür, küçük değerler gevşek sallanır. */
  readonly stiffness: number;
  /** Sönüm: 1 salınımı hızla durdurur, 0 uzun süre sallanır. */
  readonly damping: number;
  /** Yerçekimi: pozitif aşağı, negatif yukarı (kemik boyuna göre). */
  readonly gravity: number;
  /**
   * Açı sallanması (v2.23): `false` ise uç dönmez (yalnızca konum ya da ölçek dinamiği).
   * Yoksa açık. Yukarıdaki sertlik, sönüm ve yerçekimi bunun ayarlarıdır.
   */
  readonly angle?: boolean;
  /**
   * Konum dinamiği (v2.23, Moho 14 gibi): kemiğin başlangıcı hareketin arkasından yaylanarak
   * gelir (yanak, karın, göbek). Pin kemiklerde de çalışır.
   */
  readonly position?: PhysicsSpring;
  /**
   * Ölçek dinamiği (v2.23): uç çekilince ya da itilince kemik uzayıp kısalır ve yaylanarak geri
   * döner (jöle gibi); kemiğin ölçeği değişir.
   */
  readonly scale?: PhysicsSpring;
}

/** Konum ve ölçek dinamiğinin yayı (0–1). */
export interface PhysicsSpring {
  readonly stiffness: number;
  readonly damping: number;
}

/**
 * Kemik kısıtları her karede şu sırayla uygulanır: açı takibi, açı sınırı, ters kinematik.
 * Kısıtlar canlandırılmaz; kanallar kemiğin kendi değerlerini verir.
 */
export interface BoneConstraints {
  /** Açı sınırı (derece, ebeveyne göre). Yalnızca biri de verilebilir. */
  readonly minAngle?: number;
  readonly maxAngle?: number;
  /**
   * Açı takibi: kemiğin açısına, izlenen kemiğin açısının dinlenme açısından farkının
   * `ratio` katı eklenir (ör. kuyruğun parçaları birbirini izler; -1 ters yönde).
   */
  readonly follow?: { readonly boneId: Id; readonly ratio: number };
  /**
   * Ters kinematik (IK) hedefi: kemiğin ucu her karede hedef kemiğin başlangıcına uzanır;
   * kemik ve `chain - 1` üst kemiği bunun için döner (ör. ayak yerde sabit kalır). Hedef,
   * zincirin kendisi ya da alt kemiği olamaz.
   */
  readonly target?: {
    readonly boneId: Id;
    readonly chain: number;
    /**
     * Yumuşatma (0–0,5): zincir boyunun bu oranlık son bölümünde uç hedefe yumuşakça yaklaşır;
     * tam uzanmaya yakın diz/dirsek birden bükülmez ama zincir tam düzleşmez. Yoksa 0 (Moho
     * gibi: ulaşabildiği her hedefe tam ulaşır).
     */
    readonly softness?: number;
    /**
     * Bükülme yönü (v2.15, iki kemikli zincirde): eklem hep bu yöne bükülür. Yoksa yön şimdiki
     * duruştan alınır (otomatik).
     */
    readonly bend?: IkBend;
    /**
     * Esneme (v2.15): hedef zincirin boyundan uzaksa zincirin kemikleri aynı oranda uzar ve uç
     * hedefe ulaşır. Yoksa zincir hedefe doğru uzanır, kemikler uzamaz.
     */
    readonly stretch?: boolean;
    /**
     * Basılma (v2.27, `stretch` ile): hedef zincirin boyundan yakınsa kemikler aynı oranda kısalır
     * (en az %1), uç yine hedefe değer; Squash & stretch'li çizim basılır. Moho'da yok: orada hedef
     * kemiği sıkıştıramaz (kullanıcılar %1 ölçek + çok yüksek IK esnemesi hilesi kullanır).
     */
    readonly squash?: boolean;
  };
  /**
   * Dönüşüm kısıtı (v2.15): kemik, hedef kemiğin dünyadaki (kemik katmanındaki) açısını,
   * konumunu ve ölçeğini `rotate`/`translate`/`scale` (0–1) oranında kopyalar. Kaydırmalar
   * hedef kemiğin koordinatındadır (ör. elde tutulan kılıç). IK'dan sonra uygulanır. Hedef
   * kemiğin kendisi ya da alt kemiği olamaz.
   */
  readonly transform?: TransformConstraint;
  /**
   * Yol kısıtı (v2.15): kemik ve `chain - 1` üst kemiği, kemik katmanının içindeki bir vektör
   * şeklin ilk konturu boyunca, üstten başlayarak kendi boyları aralığıyla dizilir. IK'dan
   * sonra, dönüşüm kısıtından önce uygulanır.
   */
  readonly path?: PathConstraint;
}

/** Yol kısıtı (v2.15). */
export interface PathConstraint {
  /** Yolun vektör katmanı ve şekli. */
  readonly layerId: Id;
  readonly shapeId: Id;
  readonly chain: number;
  /**
   * Zincirin üst ucunun yoldaki yeri (0–1, yol boyunun oranı; kapalı yolda sarar). Kemiğin
   * `path` kanalı varsa değer oradan gelir.
   */
  readonly position: number;
  /** Kemiklerin yolun yönüne dönme oranı (0–1). */
  readonly rotate: number;
}

/** IK bükülme yönü: saat yönü ya da tersi (ekranda, y aşağı). */
export type IkBend = "clockwise" | "counterclockwise";

/** Dönüşüm kısıtı (v2.15). */
export interface TransformConstraint {
  readonly boneId: Id;
  /** Açının, konumun ve ölçeğin karışım oranları (0: kendi değeri, 1: hedefinki). */
  readonly rotate: number;
  readonly translate: number;
  readonly scale: number;
  /** Hedefe göre kaydırmalar: açı (derece), konum (hedef kemiğin koordinatında), ölçek katı. */
  readonly offsetAngle: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly offsetScale: number;
}

/**
 * Kemik katmanı: iskeleti ve onun hareket ettireceği alt katmanları taşır. Alt katmanlar
 * grup gibi davranır (`children` alttan üste çizim sırasıyla).
 */
/** Kaydedilmiş poz: kemik kimliği → değerleri (konum, açı, uzunluk, ölçek). */
export interface SavedPose {
  readonly id: Id;
  readonly name: string;
  readonly bones: Readonly<
    Record<
      Id,
      {
        readonly x: number;
        readonly y: number;
        readonly angle: number;
        readonly length: number;
        readonly scale: number;
      }
    >
  >;
}

export interface BoneLayer extends LayerBase {
  readonly type: "bone";
  readonly bones: readonly Bone[];
  readonly children: readonly Layer[];
  /**
   * Kostümler (v2.12): içerideki switch katmanlarının hangi çizimi göstereceği. Etkin kostümün
   * seçtiği switch'ler kendi anahtarlarını değil kostümü izler.
   */
  readonly skins?: readonly Skin[];
  /** Etkin kostümün kimliği; yoksa (ya da kostüm yoksa) switch'ler her zamanki gibi. */
  readonly activeSkin?: Id;
  /**
   * Canlandırılmış çizim sırası (v2.12): açıkken alt katmanların ön/arka sırası
   * `animation.layerOrder` kanalından gelir ve karede değişebilir. Kanal yoksa ya da kapalıysa
   * `children` sırası geçerlidir.
   */
  readonly animatedOrder?: boolean;
  /** Poz kütüphanesi (v1.6): kaydedilmiş kemik duruşları, eklenme sırasıyla. */
  readonly poses?: readonly SavedPose[];
  /**
   * Etkin kemik seti (v1.7); kanal varsa (`animation.switches` bu katmanın kimliğiyle) kanaldaki.
   * Yoksa ve kemiklerde set varsa ilk set etkindir.
   */
  readonly activeSet?: string;
  /**
   * Katı bağlama: alt katman (kimliği) → kemik. Katman bütün olarak kemikle hareket eder.
   * Alanı olmayan eski kayıtlar boş sayılır.
   */
  readonly layerBindings?: Readonly<Record<Id, Id>>;
  /** Katı bağlama: alt katmanlardaki nokta → kemik. Nokta kemikle birlikte hareket eder. */
  readonly pointBindings?: Readonly<Record<Id, Id>>;
  /**
   * Esnek bağlama: alt vektör katmanı (kimliği) → etkileyen kemikler (`null`: tüm kemikler).
   * Katmanın noktaları kemiklere uzaklıklarına ve kemiklerin `strength` değerine göre
   * ağırlıklı olarak taşınır. Katı bağlı ve ağırlığı boyanmış noktalar bunun dışındadır.
   */
  readonly flexiBindings?: Readonly<Record<Id, readonly Id[] | null>>;
  /**
   * Boyanmış ağırlıklar: nokta → (kemik → 0–1 ağırlık). Toplam 1'den küçükse kalan pay
   * noktayı yerinde tutar. Katı bağlamadan sonra, esnek bağlamadan önce gelir.
   */
  readonly pointWeights?: Readonly<Record<Id, Readonly<Record<Id, number>>>>;
}

/**
 * Switch katmanı: alt katmanlarından her karede yalnızca biri görünür (ağız şekilleri, el
 * pozları, kare kare çizimler). Hangisinin görüneceği `animation.switches` kanalından gelir;
 * kanal yoksa `current`, o da yoksa en üstteki alt katman.
 */
export interface SwitchLayer extends LayerBase {
  readonly type: "switch";
  readonly children: readonly Layer[];
  /** Kanalsız durumda görünen alt katmanın kimliği. */
  readonly current: Id | null;
  /**
   * Kadranla değiştirme (v1.7): kemiğin açısı `from`'dan `to`'ya giderken alt katmanlar
   * (paneldeki sırayla, üstteki önce) sırayla görünür. Varsa kanal ve `current` yok sayılır.
   */
  readonly driver?: ActionDriver;
}

/** Warp ızgarasının bir kontrol noktası; konumu warp katmanının koordinatında. */
export interface WarpPoint {
  readonly id: Id;
  readonly x: number;
  readonly y: number;
}

/**
 * Warp ızgarası. Dinlenme ızgarası `x, y, width, height` dikdörtgenini `cols × rows` eşit
 * hücreye böler; `points` bu ızgaranın `(cols + 1) × (rows + 1)` köşesidir (satır satır,
 * soldan sağa, yukarıdan aşağı). Noktanın dinlenme köşesinden farkı alt katmanları büker.
 * Nokta kimlikleri şekil noktalarıyla aynı kimlik uzayındadır; `animation.points` kanalları
 * ve aksiyonlar onları da canlandırır.
 */
export interface WarpMesh {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly cols: number;
  readonly rows: number;
  readonly points: readonly WarpPoint[];
  /**
   * Çizilen ağ (ADR 0089): varsa ızgaranın yerine geçer. Izgara dosyada kalır; alanı tanımayan
   * eski sürümler katmanı bükmeden açar.
   */
  readonly net?: WarpNet;
}

/** Çizilen ağın noktası: `x, y` bükülmüş (canlandırılabilir), `rest` çizildiği yer. */
export interface WarpNetPoint extends WarpPoint {
  readonly restX: number;
  readonly restY: number;
}

/** Resmin üstüne çizilen ağ: noktalar ve onları bağlayan çizgiler. */
export interface WarpNet {
  readonly points: readonly WarpNetPoint[];
  readonly edges: readonly (readonly [Id, Id])[];
}

/**
 * Warp katmanı (Smart Warp): alt katmanlarını grup gibi taşır ve onları ızgarasıyla büker.
 * Alt katmanlardaki noktalar önce kendi kemik ve aksiyonlarıyla taşınır, sonra ızgarayla.
 */
export interface WarpLayer extends LayerBase {
  readonly type: "warp";
  readonly children: readonly Layer[];
  /**
   * Canlandırılmış çizim sırası (v2.12): açıkken alt katmanların ön/arka sırası
   * `animation.layerOrder` kanalından gelir ve karede değişebilir. Kanal yoksa ya da kapalıysa
   * `children` sırası geçerlidir.
   */
  readonly animatedOrder?: boolean;
  readonly mesh: WarpMesh;
}

/**
 * Parçacığın biçimi (v2.24): yuvarlak nokta, hız doğrultusunda çizgi (yağmur, kıvılcım) ya da
 * dönen kare (konfeti, yaprak).
 */
export type ParticleShape = "dot" | "streak" | "square";

/**
 * Parçacık ayarları (v2.24). Uzunluklar katman biriminde, süreler saniye, açılar derece
 * (0 sağ, 90 aşağı; ekranda y aşağı). Benzetim durumsuzdur: her parçacığın yeri doğduğu andan
 * beri geçen süreden hesaplanır; aynı kare her zaman aynı görünür.
 */
export interface ParticleSettings {
  /** Yayıcı alanı: parçacıklar bu dikdörtgenin içinde doğar (genişlik/yükseklik 0: çizgi, nokta). */
  readonly emitter: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  /** Saniyede doğan parçacık. */
  readonly rate: number;
  /** Ömür, saniye; her parçacık bunun %70–100'ü kadar yaşar. */
  readonly life: number;
  /** Hız (birim/saniye) ve rastgele sapması (0–1, hızın oranı). */
  readonly speed: number;
  readonly speedVariance: number;
  /** Yön ve yayılma açısı (derece; yön çevresinde ±yarısı). */
  readonly direction: number;
  readonly spread: number;
  /** Yerçekimi, birim/saniye² (pozitif aşağı). */
  readonly gravity: number;
  /** Yana salınım genliği (birim): kar taneleri gibi sallanarak düşme. */
  readonly wobble: number;
  /** Boyut (birim): doğarken ve ölürken; rastgele küçülme oranı (0–1). */
  readonly size: number;
  readonly sizeEnd: number;
  readonly sizeVariance: number;
  /** Renk (`#rrggbb`): doğarken ve ölürken (arada karışır). */
  readonly color: string;
  readonly colorEnd: string;
  /** Saydamlık (0–1); `fade` açıkken parçacık yavaşça belirip söner. */
  readonly opacity: number;
  readonly fade: boolean;
  readonly shape: ParticleShape;
  /** Rastgelelik tohumu: aynı ayarlarla başka bir desen için değiştirilir. */
  readonly seed: number;
  /** `true`: 0. karede parçacıklar zaten yağıyor (ömür kadar önceden başlamış). */
  readonly preroll: boolean;
  /**
   * Şekil yayıcı (v2.24, isteğe bağlı): parçacıklar dikdörtgen yerine bu şeklin içinde ya da
   * kenarında doğar. `emitter` o zaman şeklin kutusudur (katmanın sınırı).
   */
  readonly emitterShape?: ParticleEmitterShape;
  /**
   * Çizim parçacık (v2.25, isteğe bağlı): her parçacık bu vektör katmanının şekillerini çizer
   * (yaprak, kuş, konfeti). Katmana canlı bağlıdır; katman yoksa `shape` ile çizilir.
   */
  readonly sprite?: ParticleSprite;
}

/** Çizim parçacığın kaynağı ve dönüşü (v2.25). */
export interface ParticleSprite {
  readonly layerId: Id;
  /** `spin`: kendi çevresinde döner (yaprak); `heading`: gittiği yöne bakar (kuş). */
  readonly align: "spin" | "heading";
}

/**
 * Yayıcı şekil (v2.24): seçilen şekillerin konturları, katman koordinatında çokgene açılmış
 * olarak kopyalanır (kaynak şekle bağlı değildir). `area`: kapalı konturların içinde
 * (çift-tek kuralı), `outline`: konturların üstünde. Kapalı kontur yoksa hep kenarda.
 */
export interface ParticleEmitterShape {
  readonly paths: readonly { readonly points: readonly Vec2[]; readonly closed: boolean }[];
  readonly mode: "area" | "outline";
  /**
   * Canlı bağ (v2.25, isteğe bağlı): yayıcı her karede bu şekillerden yeniden kurulur (şekil
   * düzenlenince, noktaları canlanınca, kaynak katman taşınınca izler). Şekiller ya da katman
   * yoksa `paths` (oluşturulduğu andaki kopya) kullanılır.
   */
  readonly source?: { readonly layerId: Id; readonly shapeIds: readonly Id[] };
}

/** Parçacık katmanı (v2.24): yağmur, kar, toz, kıvılcım. Çizilen parçacıklar düzenlenmez. */
export interface ParticleLayer extends LayerBase {
  readonly type: "particles";
  readonly particles: ParticleSettings;
}

export type Layer =
  | VectorLayer
  | GroupLayer
  | ImageLayer
  | RasterLayer
  | SymbolLayer
  | BoneLayer
  | SwitchLayer
  | WarpLayer
  | ParticleLayer;
/** Alt katmanı olabilen katmanlar. */
export type ContainerLayer = GroupLayer | BoneLayer | SwitchLayer | WarpLayer;
export type LayerType = Layer["type"];

/** Bir anahtar kare. `interpolation`, bu anahtardan bir sonrakine geçişin türüdür. */
export interface Keyframe<T> {
  /** Tam sayı kare numarası, 0'dan başlar. */
  readonly frame: number;
  readonly value: T;
  readonly interpolation: string;
  /**
   * Geçişin bu anahtara özel ayarları (ör. Bézier kolları, esneme genliği). Yoksa geçişin
   * varsayılanları kullanılır.
   */
  readonly params?: readonly number[];
}

/** Bir özelliğin zaman içindeki değeri; anahtarlar kare numarasına göre sıralı ve tekildir. */
export interface Channel<T> {
  readonly keys: readonly Keyframe<T>[];
}

/** Katmanın canlandırılabilen özellikleri. Pivot canlandırılmaz. */
export type AnimatableLayerProperty =
  | "x"
  | "y"
  | "rotation"
  | "scaleX"
  | "scaleY"
  | "opacity"
  /** Yol izlemenin ilerlemesi, 0–1 (v1.5). */
  | "path"
  /** Metnin görünen harf oranı, 0–1 (v1.8, daktilo). */
  | "reveal"
  /** Renk efektleri (v2.23): ton (derece), doygunluk ve parlaklık katı, renklendirme miktarı, ışıma saydamlığı. */
  | "hue"
  | "saturation"
  | "brightness"
  | "tint"
  | "glow"
  /** Parçacık sıklığı (v2.24), saniyede doğan parçacık; yalnızca parçacık katmanında. */
  | "rate";

export const ANIMATABLE_LAYER_PROPERTIES: readonly AnimatableLayerProperty[] = [
  "x",
  "y",
  "rotation",
  "scaleX",
  "scaleY",
  "opacity",
  "path",
  "reveal",
  "hue",
  "saturation",
  "brightness",
  "tint",
  "glow",
  "rate",
];

/** Renk efektlerinin kanal özellikleri (v2.23). */
export const COLOR_EFFECT_PROPERTIES = ["hue", "saturation", "brightness", "tint", "glow"] as const;
export type ColorEffectProperty = (typeof COLOR_EFFECT_PROPERTIES)[number];

/**
 * Kanalı olan özellik, değerini katmandaki/noktadaki kayıtlı değer yerine kanaldan alır.
 * Kanalı olmayan özellik her karede kayıtlı değerindedir.
 */
export interface Animation {
  readonly layers: Readonly<
    Record<Id, Readonly<Partial<Record<AnimatableLayerProperty, Channel<number>>>>>
  >;
  /** Nokta konumu kanalları; nokta kimlikleri doküman genelinde tekildir. */
  readonly points: Readonly<Record<Id, Channel<Vec2>>>;
  /**
   * Switch katmanlarının kanalları: değer, o karede görünen alt katmanın kimliği. Değerler
   * karışmaz; bir anahtar bir sonrakine kadar geçerlidir.
   */
  readonly switches: Readonly<Record<Id, Channel<Id>>>;
  /** Kemik kanalları; kemik kimlikleri doküman genelinde tekildir. */
  readonly bones: Readonly<
    Record<Id, Readonly<Partial<Record<BoneChannelProperty, Channel<number>>>>>
  >;
  /** Şekil stili kanalları (v1.3, isteğe bağlı): şekil kimliği → dolgu, çizgi, kalınlık. */
  readonly shapes?: Readonly<Record<Id, StyleChannels>>;
  /**
   * Canlandırılmış kemik ebeveyni (v1.7, isteğe bağlı): kemik kimliği → ebeveyn kemik kimliği
   * (`""` = kök). Değerler karışmaz; anahtar bir sonrakine kadar geçerlidir.
   */
  readonly boneParents?: Readonly<Record<Id, Channel<string>>>;
  /**
   * Çizim sırası kanalları (v2.12, isteğe bağlı): grup, kemik ya da warp katmanının kimliği →
   * alt katman kimlikleri alttan üste, boşlukla ayrılmış. Değerler karışmaz; anahtar bir
   * sonrakine kadar geçerlidir. Yalnızca katmanda `animatedOrder` açıkken uygulanır.
   */
  readonly layerOrder?: Readonly<Record<Id, Channel<string>>>;
  /** Sahne kamerasının kanalları (v1.10, isteğe bağlı). */
  readonly camera?: Readonly<Partial<Record<CameraProperty, Channel<number>>>>;
  /**
   * Anahtarlanabilir görünürlük (v2.23, isteğe bağlı): katman ya da kemik kimliği →
   * `"visible"` / `"hidden"`. Değerler karışmaz; anahtar bir sonrakine kadar geçerlidir.
   * Katmanda kayıtlı `visible` ile birlikte geçerlidir (ikisi de görünür olmalı); gizli kemik
   * taşıdığı katmanları ve noktaları yalnızca ona bağlı şekilleri gizler.
   */
  readonly visibility?: Readonly<Record<Id, Channel<VisibilityValue>>>;
}

/** Görünürlük kanalının değerleri (v2.23). */
export type VisibilityValue = "visible" | "hidden";

export type CameraProperty = "x" | "y" | "zoom" | "rotation";

export const CAMERA_PROPERTIES: readonly CameraProperty[] = ["x", "y", "zoom", "rotation"];

/**
 * Sahne kamerası (v1.10): kameranın gördüğü alan sayfa boyutundadır. `x`, `y` kameranın
 * merkezinin sayfa merkezinden kayması (doküman birimi), `zoom` 1 = sayfa olduğu gibi (2 = iki
 * kat yakın), `rotation` derece (saat yönünde: kamera döner, sahne ters yöne döner görünür).
 */
export interface CameraSettings {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
  readonly rotation: number;
}

export const DEFAULT_CAMERA: CameraSettings = { x: 0, y: 0, zoom: 1, rotation: 0 };

/**
 * Şeklin canlandırılabilen stili. Renk değerleri `#rrggbb` (iki renk arasında karışır) ya da
 * `"none"` (dolgu/çizgi yok; bir sonraki anahtara kadar geçerli).
 */
export interface StyleChannels {
  readonly fill?: Channel<string>;
  readonly stroke?: Channel<string>;
  readonly strokeWidth?: Channel<number>;
  /** Çizgi açılması (v1.5). */
  readonly strokeStart?: Channel<number>;
  readonly strokeEnd?: Channel<number>;
}

export type AnimatableStyleProperty = keyof StyleChannels;

/** Stil kanalında "yok" değeri (`null` renk). */
export const NO_COLOR = "none";

/** Kemiğin canlandırılabilen özellikleri. */
export type AnimatableBoneProperty = "x" | "y" | "angle" | "length" | "scale";

/** Kemik kanallarının özellikleri: kemik değerleri ve (v2.15) yol kısıtının konumu. */
export type BoneChannelProperty = AnimatableBoneProperty | "path";

export const ANIMATABLE_BONE_PROPERTIES: readonly AnimatableBoneProperty[] = [
  "x",
  "y",
  "angle",
  "length",
  "scale",
];

export const EMPTY_ANIMATION: Animation = { layers: {}, points: {}, switches: {}, bones: {} };

/**
 * Ses izi. Ses verisi `src`'dedir (data URL; `.kare` paketinde `assets/` altında ayrı dosya).
 * Çizim yapmaz; oynatmayla birlikte çalınır ve zaman çizelgesinde dalga formu olarak görünür.
 */
export interface AudioTrack {
  readonly id: Id;
  readonly name: string;
  readonly src: string;
  /** Sesin başladığı kare (0'dan önce başlayamaz). */
  readonly startFrame: number;
  /** 0–1. */
  readonly volume: number;
  readonly muted: boolean;
}

/** Zaman çizelgesi işaretçisi: bir karedeki etiket ve isteğe bağlı not (ör. ses heceleri). */
export interface Marker {
  readonly id: Id;
  readonly frame: number;
  readonly label: string;
  readonly note: string;
  /**
   * Oyun çıktısındaki rolü (v2.14): bir klibin başlangıcı (etiketi klibin adı; bir sonraki klip
   * işaretçisine ya da sona kadar sürer) ya da bir olay (etiketi olayın adı, notu verisi).
   */
  readonly game?: MarkerGame;
}

/** İşaretçinin oyun çıktısındaki rolü (v2.14). */
export type MarkerGame =
  | {
      readonly kind: "clip";
      /** Klip bitince başa döner (yürüme); yoksa son karesinde kalır ya da `next`'e geçer. */
      readonly loop: boolean;
      /** Klip bitince geçilecek klibin adı (ör. zıplama → bekleme). */
      readonly next?: string;
    }
  | { readonly kind: "event" };

/**
 * Aksiyonu süren kemik: kemiğin kendi açısı (kanallardan, kısıtsız) `from`'dan `to`'ya
 * giderken aksiyon 0. karesinden son karesine ilerler; aralığın dışında uçlarda kalır.
 */
export interface ActionDriver {
  readonly boneId: Id;
  /** Derece; aksiyonun 0. karesine karşılık gelen açı. */
  readonly from: number;
  /** Derece; aksiyonun son karesine karşılık gelen açı. */
  readonly to: number;
}

/**
 * Aksiyon: kısa bir poz animasyonu (ör. "dirsek bük", "göz kırp"). Ana animasyonla aynı
 * kanal yapısındadır (switch kanalları kullanılmaz). Sürücü kemik aksiyonun hangi karesinin
 * uygulanacağını belirler; aksiyon o karedeki değerlerin 0. kareye göre farkını (toplamalı)
 * ana animasyonun üstüne ekler. Birden çok aksiyonun farkları toplanır.
 */
export interface Action {
  readonly id: Id;
  readonly name: string;
  /** Son kare (0'dan sayılır); aksiyon 0..duration karelerinden oluşur. */
  readonly duration: number;
  readonly animation: Animation;
  /** `null`: hiçbir kemiğe bağlı değil, etkisiz (yalnızca düzenlenir). */
  readonly driver: ActionDriver | null;
}

/** Doküman düz veridir: JSON'a çevrilebilir, değiştirilmez (immutable) ve sınıf içermez. */
export interface KareDocument {
  readonly formatVersion: typeof FORMAT_VERSION;
  readonly id: Id;
  readonly meta: DocumentMeta;
  readonly layers: readonly Layer[];
  readonly animation: Animation;
  readonly audio: readonly AudioTrack[];
  /** Kare sırasına göre değil, eklenme sırasıyla. */
  readonly markers: readonly Marker[];
  /** Aksiyonlar (smart bone pozları), eklenme sırasıyla. */
  readonly actions: readonly Action[];
  /** İçe aktarılmış fırçalar (yerleşikler kayıttadır, burada değil). */
  readonly brushes: readonly DocumentBrush[];
  /** Doku dolgularının resimleri (v1.3, isteğe bağlı). */
  readonly textures?: readonly DocumentTexture[];
  /** Renk paleti (v2.26, isteğe bağlı). */
  readonly palette?: DocumentPalette;
  /** Ana zaman çizelgesine yerleştirilmiş aksiyon klipleri (v1.6, isteğe bağlı). */
  readonly clips?: readonly ActionClip[];
  /** Katman düzenleri (v1.9, isteğe bağlı), eklenme sırasıyla. */
  readonly comps?: readonly LayerComp[];
  /** Sahne kamerasının kayıtlı değerleri (v1.10, isteğe bağlı); yoksa `DEFAULT_CAMERA`. */
  readonly camera?: CameraSettings;
  /** Etkin sahnenin perspektif kılavuzu (v2.26, isteğe bağlı; yalnızca editörde görünür). */
  readonly perspective?: PerspectiveGuide;
  /** Bağlı semboller (v2.0, isteğe bağlı), eklenme sırasıyla. */
  readonly symbols?: readonly SymbolDefinition[];
  /**
   * Sahneler (v2.0, isteğe bağlı), sırayla. Etkin sahnenin içeriği dokümanın üst düzeyindedir ve
   * listedeki kaydında `content` yoktur; diğer sahnelerin içeriği kendi kaydındadır. Alan yoksa
   * doküman tek sahnelidir.
   */
  readonly scenes?: readonly Scene[];
}

/** Bir sahnenin kendine ait içeriği (v2.0). */
export interface SceneContent {
  /** Sahnenin süresi (kare); etkin sahnede `meta.duration`. */
  readonly duration: number;
  readonly layers: readonly Layer[];
  readonly animation: Animation;
  readonly audio: readonly AudioTrack[];
  readonly markers: readonly Marker[];
  readonly actions: readonly Action[];
  readonly clips?: readonly ActionClip[];
  readonly comps?: readonly LayerComp[];
  readonly camera?: CameraSettings;
  readonly perspective?: PerspectiveGuide;
}

/** Perspektif kılavuzunun kaçış noktası sayısı. */
export type PerspectiveKind = 1 | 2 | 3;

/**
 * Perspektif kılavuzu (v2.26, ADR 0077): kaçış noktaları dünya (sahne) koordinatında. Türüne
 * göre ilk 1, 2 ya da 3 nokta kullanılır; diğerleri tür değişince yerinde kalsın diye saklanır.
 * Ufuk tek noktalıda ilk noktadan geçen yatay, diğerlerinde ilk iki noktadan geçen doğrudur.
 */
export interface PerspectiveGuide {
  readonly kind: PerspectiveKind;
  readonly vanishing: readonly [Vec2, Vec2, Vec2];
}

/** Sahne listesinin bir kaydı; etkin sahnede `content` yoktur. */
export interface Scene {
  readonly id: Id;
  readonly name: string;
  readonly content?: SceneContent;
}

/**
 * Katman düzeni (layer comp): adlandırılmış görünürlük anlık görüntüsü. `layers` düzen
 * kaydedildiğinde görünür olan katmanların kimlikleri; listede olmayan katmanlar (sonradan
 * eklenenler de) düzende gizlidir. Silinmiş katmanların kimlikleri yok sayılır.
 */
export interface LayerComp {
  readonly id: Id;
  readonly name: string;
  readonly layers: readonly Id[];
}

/**
 * Aksiyon klibi: aksiyon `start` karesinden başlayıp `repeat` kez, `speed` hızıyla oynar.
 * Smart bone aksiyonları gibi aksiyonun 0. karesine göre farkı ana animasyona eklenir; klip
 * aksiyona bağlıdır (aksiyon değişince klip de değişir).
 */
export interface ActionClip {
  readonly id: Id;
  readonly actionId: Id;
  /** Başladığı kare (0'dan). */
  readonly start: number;
  /** Tekrar sayısı, en az 1. */
  readonly repeat: number;
  /** 1 = aksiyonun kendi hızı. */
  readonly speed: number;
}

export const DEFAULT_META: DocumentMeta = {
  name: "Untitled",
  fps: 24,
  width: 1920,
  height: 1080,
  duration: 240,
};

export const DEFAULT_STYLE: ShapeStyle = {
  fill: null,
  stroke: "#16171b",
  strokeWidth: 4,
  fillRule: "evenodd",
};

export const ZERO_HANDLES = { handleIn: ZERO, handleOut: ZERO } as const;

/** Kolsuz (keskin köşe) nokta. */
export function createPoint(x: number, y: number, id: Id = createId("pt")): PathPoint {
  return { id, x, y, mode: "corner", ...ZERO_HANDLES };
}

export function createShape(
  points: readonly PathPoint[],
  style: Partial<ShapeStyle> = {},
  closed = false,
): Shape {
  return {
    id: createId("shp"),
    contours: [{ id: createId("ctr"), points, closed }],
    style: { ...DEFAULT_STYLE, ...style },
  };
}

function layerBase(name: string): LayerBase {
  return {
    id: createId("lyr"),
    name,
    visible: true,
    locked: false,
    opacity: 1,
    transform: IDENTITY_TRANSFORM,
  };
}

export function createVectorLayer(name: string): VectorLayer {
  return { ...layerBase(name), type: "vector", shapes: [] };
}

/**
 * Not katmanı: sol üst köşesi `at` noktasında (katman koordinatında) bir yapışkan not. Pivot
 * notun ortasına gelir.
 */
export function createNoteLayer(name: string, content: string, at: Vec2): VectorLayer {
  const note: NoteContent = { ...DEFAULT_NOTE, content, x: at.x, y: at.y };
  const layer: VectorLayer = { ...layerBase(name), type: "vector", shapes: [], note };
  const b = noteBoxSize(note);
  return {
    ...layer,
    transform: { ...layer.transform, pivotX: at.x + b.width / 2, pivotY: at.y + b.height / 2 },
  };
}

/** Notun kenar boşluğu, yazı boyunun katı. */
export const NOTE_PADDING = 0.6;
/** Not satır aralığı, yazı boyunun katı. */
export const NOTE_LINE_HEIGHT = 1.3;
const NOTE_CHAR_WIDTH = 0.55;

/**
 * Notun satırları: yazı ortalama harf genişliğiyle (çekirdek yazı ölçemez) sözcük sözcük
 * kaydırılır; çizici de aynı satırları kullanır, böylece kutu yazıyla uyuşur.
 */
export function noteLines(note: NoteContent): string[] {
  const inner = note.width - 2 * NOTE_PADDING * note.size;
  const perLine = Math.max(1, Math.floor(inner / (note.size * NOTE_CHAR_WIDTH)));
  const out: string[] = [];
  for (const paragraph of note.content.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      let rest = word;
      // Satıra sığmayan uzun sözcük bölünür.
      while (rest.length > perLine) {
        if (line) out.push(line);
        out.push(rest.slice(0, perLine));
        line = "";
        rest = rest.slice(perLine);
      }
      const next = line ? `${line} ${rest}` : rest;
      if (next.length > perLine && line) {
        out.push(line);
        line = rest;
      } else {
        line = next;
      }
    }
    out.push(line);
  }
  return out;
}

/** Notun kutu boyutu (katman koordinatında). */
export function noteBoxSize(note: NoteContent): { width: number; height: number } {
  const lines = noteLines(note).length;
  return {
    width: note.width,
    height: (2 * NOTE_PADDING + lines * NOTE_LINE_HEIGHT) * note.size,
  };
}

/**
 * Metin katmanı: `at` noktasında (katman koordinatında) başlayan metin. Pivot metnin
 * ortasına gelir.
 */
export function createTextLayer(
  name: string,
  content: string,
  at: Vec2,
  style: Partial<Omit<TextContent, "content" | "x" | "y">> = {},
): VectorLayer {
  const text: TextContent = { ...DEFAULT_TEXT, ...style, content, x: at.x, y: at.y };
  const lines = content.split("\n");
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const width = longest * text.size * 0.55;
  const height = lines.length * text.size * text.lineHeight;
  const left =
    text.align === "left" ? at.x : text.align === "center" ? at.x - width / 2 : at.x - width;
  return {
    ...layerBase(name),
    type: "vector",
    shapes: [],
    text,
    transform: { ...IDENTITY_TRANSFORM, pivotX: left + width / 2, pivotY: at.y + height / 2 },
  };
}

export function createGroupLayer(name: string, children: readonly Layer[] = []): GroupLayer {
  return { ...layerBase(name), type: "group", children };
}

export function createImageLayer(
  name: string,
  src: string,
  width: number,
  height: number,
): ImageLayer {
  return { ...layerBase(name), type: "image", src, width, height };
}

/** Boş bir çizimle başlayan raster katmanı (sayfa boyutunda, sayfanın üstünde). */
export function createRasterLayer(
  name: string,
  meta: Pick<DocumentMeta, "width" | "height">,
): RasterLayer {
  const drawing: RasterDrawing = { id: createId("drw"), src: "" };
  return {
    ...layerBase(name),
    type: "raster",
    transform: centeredTransform(meta),
    width: Math.round(meta.width),
    height: Math.round(meta.height),
    drawings: [drawing],
    current: drawing.id,
  };
}

export function createBoneLayer(name: string, children: readonly Layer[] = []): BoneLayer {
  return { ...layerBase(name), type: "bone", bones: [], children };
}

export function createSwitchLayer(name: string, children: readonly Layer[] = []): SwitchLayer {
  return { ...layerBase(name), type: "switch", children, current: null };
}

/** Dikdörtgeni `cols × rows` hücreye bölen düzgün ızgara (dinlenme duruşu). */
export function createWarpMesh(
  rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  cols: number,
  rows: number,
): WarpMesh {
  const points: WarpPoint[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      points.push({
        id: createId("pt"),
        x: rect.x + (rect.width * i) / cols,
        y: rect.y + (rect.height * j) / rows,
      });
    }
  }
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, cols, rows, points };
}

export function createWarpLayer(
  name: string,
  mesh: WarpMesh,
  children: readonly Layer[] = [],
): WarpLayer {
  return { ...layerBase(name), type: "warp", children, mesh };
}

export const DEFAULT_BONE_COLOR = "#e5484d";
/** Yeni kemiğin etki alanı yarıçapı, boyuna oranla. */
export const DEFAULT_STRENGTH_RATIO = 0.5;

export function createBone(
  values: Partial<Omit<Bone, "id">> = {},
  id: Id = createId("bone"),
): Bone {
  return {
    id,
    name: "Bone",
    parentId: null,
    x: 0,
    y: 0,
    angle: 0,
    length: 100,
    scale: 1,
    color: DEFAULT_BONE_COLOR,
    hidden: false,
    ...values,
    // Verilmezse etki alanı boyla orantılı (kısa kemiğin alanı da küçük olsun).
    strength: values.strength ?? (values.length ?? 100) * DEFAULT_STRENGTH_RATIO,
  };
}

/** Pivotu doküman merkezinde, aksi halde birim dönüşüm; yeni katmanlar için. */
export function centeredTransform(meta: Pick<DocumentMeta, "width" | "height">): LayerTransform {
  return { ...IDENTITY_TRANSFORM, pivotX: meta.width / 2, pivotY: meta.height / 2 };
}

/** Yeni doküman, üzerine hemen çizilebilsin diye bir boş vektör katmanıyla başlar. */
export function createDocument(meta: Partial<DocumentMeta> = {}): KareDocument {
  const fullMeta = { ...DEFAULT_META, ...meta };
  return {
    formatVersion: FORMAT_VERSION,
    id: createId("doc"),
    meta: fullMeta,
    layers: [{ ...createVectorLayer("Layer 1"), transform: centeredTransform(fullMeta) }],
    animation: EMPTY_ANIMATION,
    audio: [],
    markers: [],
    actions: [],
    brushes: [],
  };
}

/** Varsayılan aksiyon uzunluğu (son kare). */
export const DEFAULT_ACTION_DURATION = 24;

export function createAction(
  name: string,
  driver: ActionDriver | null = null,
  duration = DEFAULT_ACTION_DURATION,
): Action {
  return { id: createId("act"), name, duration, animation: EMPTY_ANIMATION, driver };
}
