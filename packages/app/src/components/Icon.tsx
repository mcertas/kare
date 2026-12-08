// kare'nin ikon seti (v2.0 yeniden çizim). 24×24 ızgarada, `currentColor` ile çizilir; tema rengini
// izler. Profesyonel animasyon programlarındaki gibi dolu (solid) şekiller: ana gövde dolu,
// ikincil parçalar yarı saydam dolgu, çizgiler 2 px. Metaforlar animasyon ve çizim programlarında
// yerleşik olanlardır (ok = seçim, kalem ucu = nokta ekleme, kova = boya, göz = görünürlük...);
// şekiller kare için çizilmiştir, başka bir programdan kopyalanmamıştır.

/** İkonun bir parçası: çizgi (varsayılan) ya da dolgu, isteğe bağlı saydamlık, kalınlık, kesik. */
interface IconPart {
  readonly d: string;
  readonly fill?: boolean;
  readonly opacity?: number;
  readonly dash?: string;
  /** Çizgi kalınlığı (varsayılan 2). */
  readonly width?: number;
}

type IconDef = readonly IconPart[];

const s = (d: string, extra: Omit<IconPart, "d"> = {}): IconPart => ({ d, ...extra });
const f = (d: string, extra: Omit<IconPart, "d" | "fill"> = {}): IconPart => ({
  d,
  fill: true,
  ...extra,
});

/** Yarı saydam ikincil dolgu. */
const soft = (d: string, opacity = 0.35): IconPart => f(d, { opacity });

/** Daire yolu. */
const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Küçük kare nokta (yol noktası) `x, y` merkezli. */
const point = (x: number, y: number, r = 1.8) => `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}z`;

/** Kemik: kökte daire, uca doğru incelen dolu baklava. */
const BONE = "M4.6 17.6 L6.2 11.6 L18.6 5.4 L12.4 17.8 Z";
const BONE_ROOT = circle(5, 19, 2.2);
const bone = (opacity = 1): IconPart[] => [f(BONE, { opacity }), f(BONE_ROOT, { opacity })];

/** Klasör (grup). */
const FOLDER =
  "M2.5 6.5 a2 2 0 0 1 2 -2 H9.2 L11.4 7 H19.5 a2 2 0 0 1 2 2 V17.5 a2 2 0 0 1 -2 2 H4.5 a2 2 0 0 1 -2 -2 Z";

const ICONS: Record<string, IconDef> = {
  // --- Araçlar -------------------------------------------------------------------------------
  // Seçim: dolu ok imleci.
  select: [f("M5 2.8 V19.6 L9.3 15.6 L12.2 21.6 L15 20.3 L12.2 14.4 H18 Z")],
  // Lasso: kesik çizgili serbest halka ve ucunda düğümlü ip.
  lasso: [
    s("M7 15.5 C 2.5 13.5 2.6 6.4 9 4.6 C 15.6 2.8 21.8 5.6 20.8 10.4 C 19.8 15 13 16.4 9.4 15.6", {
      dash: "2.6 2",
    }),
    f(circle(8, 16.4, 2)),
    s("M7.4 18.2 C 6.6 20 5 21 3.5 21.5"),
  ],
  // Lasso seçim biçimleri (v2.5): kesik çizgili dikdörtgen, elips ve köşeleri işaretli çokgen.
  "select-rectangle": [soft("M4 6h16v12H4z", 0.15), s("M4 6h16v12H4z", { dash: "2.6 2" })],
  "select-ellipse": [soft(circle(12, 12, 8.5), 0.15), s(circle(12, 12, 8.5), { dash: "2.6 2" })],
  "select-polygon": [
    soft("M5 5 L19 8 L16 19 L4 15 Z", 0.15),
    s("M5 5 L19 8 L16 19 L4 15 Z", { dash: "2.6 2" }),
    f(point(5, 5)),
    f(point(19, 8)),
    f(point(16, 19)),
    f(point(4, 15)),
  ],
  // Pivot: hedef işareti ve dolu merkez.
  pivot: [
    s(circle(12, 12, 6)),
    s("M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"),
    f(circle(12, 12, 2.2)),
  ],
  // Taşı: dört yönlü dolu oklar.
  move: [
    f(
      "M12 1.8 L15.8 5.9 H13.2 V10.8 H18.1 V8.2 L22.2 12 L18.1 15.8 V13.2 H13.2 V18.1 H15.8 L12 22.2 L8.2 18.1 H10.8 V13.2 H5.9 V15.8 L1.8 12 L5.9 8.2 V10.8 H10.8 V5.9 H8.2 Z",
    ),
  ],
  // Döndür: dairesel ok ve merkez.
  rotate: [
    s("M19 13.2 A7 7 0 1 1 15.6 6"),
    f("M13.4 2.4 L20.2 4.6 L15.8 10.2 Z"),
    f(circle(12, 12, 1.8)),
  ],
  // Nokta ekle: dolu kalem ucu ve artı.
  "add-point": [
    f(
      "M3.2 20.8 L5 13.8 L12.4 6.4 L17.6 11.6 L10.2 19 Z M8 15.2 a1.4 1.4 0 1 0 2.8 0 a1.4 1.4 0 1 0 -2.8 0 Z",
    ),
    soft("M12.4 6.4 L14.6 4.2 L19.8 9.4 L17.6 11.6 Z", 0.55),
    s("M18.5 1.8v5.4M15.8 4.5h5.4"),
  ],
  // Eğri: bezier, kolları ve uçları.
  curve: [
    s("M3.5 19.5 C 7 7.5, 17 16.5, 20.5 4.5"),
    s("M3.5 19.5 L9 8.5 M20.5 4.5 L15 15.5", { width: 1.4, opacity: 0.6 }),
    f(point(3.5, 19.5)),
    f(point(20.5, 4.5)),
    f(circle(9, 8.5, 1.7)),
    f(circle(15, 15.5, 1.7)),
  ],
  // Kurşun kalem: dolu gövde, açık renkli uç.
  pencil: [
    f("M15.4 3.2 L20.8 8.6 L10.4 19 L5 13.6 Z"),
    soft("M5 13.6 L10.4 19 L3 21 Z", 0.55),
    f("M16.8 1.8 a1.8 1.8 0 0 1 2.5 0 L22.2 4.7 a1.8 1.8 0 0 1 0 2.5 L21.4 8 L16 2.6 Z"),
  ],
  // Blob fırçası: sap, bilezik ve boya lekesi.
  blob: [
    f("M20.6 2 L22 3.4 L15 10.4 L13.6 9 Z"),
    soft("M13.6 9 L15 10.4 L13.4 12 L12 10.6 Z", 0.6),
    f(
      "M11.6 11.4 C 8.6 10.2 6.2 12.4 6.2 15 C 6.2 17 5 18.6 3 19.4 C 7.2 21.4 11.8 20.2 12.9 16.6 C 13.4 14.8 13.1 12.8 11.6 11.4 Z",
    ),
  ],
  // Boya kovası: dolu kova, sap ve damla.
  "paint-bucket": [
    f("M2.8 12 L10.5 4.3 L18.2 12 L10.5 19.7 Z"),
    soft("M2.8 12 L10.5 4.3 L14.4 8.2 L6.7 15.9 Z", 0.35),
    s("M10.5 4.3 C 9 1.8 5.6 2.4 6.2 6.2"),
    f(
      "M20.4 13.2 C 20.4 13.2 18.2 16 18.2 17.4 a2.2 2.2 0 0 0 4.4 0 C 22.6 16 20.4 13.2 20.4 13.2 Z",
    ),
  ],
  // Gradyan: koyudan açığa geçen dolu kutu.
  gradient: [
    f("M3 5h6v14H3z"),
    f("M9 5h6v14H9z", { opacity: 0.55 }),
    f("M15 5h6v14h-6z", { opacity: 0.2 }),
    s("M3 5h18v14H3z", { width: 1.5 }),
  ],
  // Silgi: dolu gövde, açık uç ve zemin.
  erase: [
    f("M13 3.6 a1.8 1.8 0 0 1 2.5 0 L21 9.1 a1.8 1.8 0 0 1 0 2.5 L14.4 18.2 L6.4 10.2 Z"),
    soft("M6.4 10.2 L14.4 18.2 L12.4 20.2 H8.4 L3.6 15.4 a1.8 1.8 0 0 1 0 -2.5 Z", 0.5),
    s("M12.4 21 H21"),
  ],
  // Raster fırçası: sap ve piksel izi.
  "paint-brush": [
    f("M20.6 2 L22 3.4 L14.8 10.6 L13.4 9.2 Z"),
    f(
      "M13 9.6 a2.6 2.6 0 0 0 -3.6 0 C 8 11 8.6 13 7.2 14.4 C 9.4 15.2 12 14.8 13.6 13.2 a2.6 2.6 0 0 0 0 -3.6 Z",
    ),
    soft("M2.5 17.5h3v3h-3z M6 14h3v3H6z M2.5 14h3v3h-3z M6 17.5h3v3H6z", 0.5),
  ],
  // Raster silgisi: silgi ve silinen pikseller.
  "raster-eraser": [
    f("M14 2.6 a1.8 1.8 0 0 1 2.5 0 L21.4 7.5 a1.8 1.8 0 0 1 0 2.5 L15.4 16 L8 8.6 Z"),
    soft("M8 8.6 L15.4 16 L13 18.4 H9.6 L5.6 14.4 a1.8 1.8 0 0 1 0 -2.5 Z", 0.5),
    f("M2.5 20h3v2h-3z M7.5 20h3v2h-3z M12.5 20h3v2h-3z", { opacity: 0.7 }),
  ],
  // Smudge (v2.26): parmak ucu ve arkasında yayılan boya izi.
  smudge: [
    soft("M2.5 19 C 6 15, 9 16.5, 12.5 13.5 L14 15 C 10.5 18.5, 6.5 19.5, 2.5 21 Z", 0.5),
    f(
      "M13.2 12.8 L18.6 3.6 a2.2 2.2 0 0 1 3.8 2.2 L17 15 a3.4 3.4 0 0 1 -4.6 1.2 a3.4 3.4 0 0 1 0.8 -3.4 Z",
    ),
  ],
  // Sadeleştir: girintili çizgi düzgün eğriye dönüşür.
  simplify: [
    s("M2.5 16 l2 -3.5 2 3.5 2 -3.5 2 3.5", { width: 1.5, opacity: 0.5 }),
    s("M11 15 C 13.5 7, 17.5 7, 21.5 14", { width: 2.6 }),
    f(point(11, 15, 1.6)),
    f(point(21.5, 14, 1.6)),
  ],
  // Çizgi kalınlığı: kalınlaşan dolu çizgi.
  "line-width": [
    f("M2.5 17 C 9 16 13 8.5 21.5 4.5 L22 7.2 C 15.6 10.8 11.8 20 2.8 21.4 Z"),
    s("M3 11.5h5M3 7.5h3", { width: 1.5, opacity: 0.6 }),
  ],
  // Kenar gizle: dolu şekil, bir kenarı kesik.
  "hide-edge": [
    soft("M4 4h16v16H4z", 0.25),
    s("M20 4H4v16h16"),
    s("M20 4v16", { dash: "2.2 2.4" }),
  ],
  // Kenar sil: üç kenar ve çarpı.
  "delete-edge": [
    soft("M4 4h11v16H4z", 0.25),
    s("M15 4H4v16h11"),
    s("M17 9.5l5 5M22 9.5l-5 5", { width: 2.2 }),
  ],
  // Kaynak: iki çizgi tek noktada birleşir.
  weld: [
    s("M3.5 19 L11 12"),
    s("M20.5 19 L13 12"),
    s("M12 11.5V3.5", { opacity: 0.5 }),
    f(circle(12, 12, 3)),
  ],
  // Mıknatıs: dolu at nalı, açık uçlar.
  // Liquify (v2.23): fırça dairesi ve içinde kıvrılan çizgi.
  liquify: [
    s("M12 3.5a8.5 8.5 0 1 0 0.01 0", { width: 1.6 }),
    s("M6.5 13.5c2-4 4.5-4.5 6-2.5s3.5 1.5 5-1.5", { width: 2.2 }),
  ],
  magnet: [
    f("M4 3 H9 V12 a3 3 0 0 0 6 0 V3 H20 V12 a8 8 0 0 1 -16 0 Z"),
    f("M4 3h5v3.6H4z M15 3h5v3.6h-5z", { opacity: 0.4 }),
  ],
  rectangle: [soft("M3.5 6h17v12h-17z", 0.3), s("M3.5 6h17v12h-17z")],
  ellipse: [soft(circle(12, 12, 8.5), 0.3), s(circle(12, 12, 8.5))],
  triangle: [soft("M12 3.8 L21 19.5 H3 Z", 0.3), s("M12 3.8 L21 19.5 H3 Z")],
  polygon: [
    soft("M12 3 L20.6 9.3 L17.3 19.5 H6.7 L3.4 9.3 Z", 0.3),
    s("M12 3 L20.6 9.3 L17.3 19.5 H6.7 L3.4 9.3 Z"),
  ],
  // Metin: dolu T.
  text: [f("M4 3.5h16v4.4h-2.2l-.8-1.8h-3.4V18l2 1v1.5H8.4V19l2-1V6.1H7l-.8 1.8H4Z")],
  // Katmanı dönüştür: tutamaçlı kesik kutu ve döndürme oku.
  "transform-layer": [
    soft("M5 8h11v11H5z", 0.25),
    s("M5 8h11v11H5z", { width: 1.4, dash: "2 2" }),
    f(point(5, 8, 2)),
    f(point(16, 8, 2)),
    f(point(16, 19, 2)),
    f(point(5, 19, 2)),
    s("M16.5 3.2 a5 5 0 0 1 4.6 5.2"),
    f("M19 7.2 L23 7.4 L21 10.4 Z"),
  ],
  // Warp: bükülmüş ızgara ve dolu köşeler.
  "warp-mesh": [
    s("M4 5c5 2 11-2 16 0M4 12c5 3 11-3 16 0M4 19c5 2 11-2 16 0", { width: 1.5 }),
    s("M4 5c-1 5 1 9 0 14M12 4c2 5-2 11 0 16M20 5c1 5-1 9 0 14", { width: 1.5 }),
    f(point(4, 5, 1.7)),
    f(point(20, 5, 1.7)),
    f(point(4, 19, 1.7)),
    f(point(20, 19, 1.7)),
    f(point(12, 12, 1.7)),
  ],
  // Kamera: dolu gövde, mercek ve makaralar.
  camera: [
    f(
      "M2.5 10 a1.5 1.5 0 0 1 1.5 -1.5 h10 a1.5 1.5 0 0 1 1.5 1.5 v8 a1.5 1.5 0 0 1 -1.5 1.5 h-10 a1.5 1.5 0 0 1 -1.5 -1.5 Z",
    ),
    f("M16.5 12.2 L21.5 9.5 V18.5 L16.5 15.8 Z"),
    soft(circle(6, 5, 2.6), 0.55),
    soft(circle(12, 5, 2.6), 0.55),
  ],
  // Perspektif (v2.26): ufuk, kaçış noktası ve ona koşan çizgiler.
  perspective: [
    s("M2 8.5H22", { width: 1.6 }),
    s("M12 8.5L3 21.5M12 8.5L21 21.5"),
    s("M12 8.5L8 21.5M12 8.5L16 21.5", { width: 1.4, opacity: 0.55 }),
    f(circle(12, 8.5, 2.4)),
  ],
  // Kemik ekle: kemik ve artı.
  "add-bone": [...bone(), s("M19 13.5v7.5M15.2 17.2h7.6", { width: 2.2 })],
  // Kemiği ölçekle (ADR 0079): kemik ve boyuna çift yönlü ok.
  "scale-bone": [
    ...bone(),
    s("M13 21.5h9M13 21.5l2.5-2.4M13 21.5l2.5 2.4M22 21.5l-2.5-2.4M22 21.5l-2.5 2.4", {
      width: 1.8,
    }),
  ],
  // Kemikleri oynat: kemik ve döndürme oku.
  "manipulate-bones": [
    ...bone(),
    s("M14.2 2.6 a7 7 0 0 1 6.9 6.6"),
    f("M18.2 8.6 L22.8 8.2 L21 12 Z"),
  ],
  // Kemik etkisi: kemiğin çevresinde kesik etki alanı.
  "bone-strength": [
    soft("M11 12 m-9.5 0 a9.5 7 -40 1 0 19 0 a9.5 7 -40 1 0 -19 0", 0.18),
    s("M11 12 m-9.5 0 a9.5 7 -40 1 0 19 0 a9.5 7 -40 1 0 -19 0", { dash: "2.4 2.2", width: 1.5 }),
    ...bone(),
  ],
  // Ağırlık boya: soluk kemik ve boya fırçası.
  "paint-weights": [
    ...bone(0.45),
    f("M20.6 2 L22 3.4 L16.6 8.8 L15.2 7.4 Z"),
    f(
      "M15 7.6 C 13 6.8 11.4 8.3 11.5 10.1 C 11.6 11.4 10.8 12.5 9.4 13 C 12.3 14.3 15.5 13.6 16.2 11 C 16.5 9.8 16.1 8.5 15 7.6 Z",
    ),
  ],

  // --- Katman türleri ------------------------------------------------------------------------
  "layer-vector": [
    s("M4 18.5 C 6.5 7, 17.5 17, 20 5.5"),
    f(point(4, 18.5, 2.2)),
    f(point(20, 5.5, 2.2)),
  ],
  "layer-group": [f(FOLDER)],
  // Katmanlar (v2.10.1, tablet düzeni): arkada yarı saydam, önde dolu üst üste iki kare.
  layers: [soft("M8.5 2.5h13v13h-13z", 0.45), f("M2.5 8.5h13v13h-13z")],
  "layer-image": [
    f(
      "M3 4.5h18v15H3z M5 6.5v8.6 L9 11 L13 15 L15.5 12.5 L19 16 V6.5Z M14.2 9.4 a1.8 1.8 0 1 0 3.6 0 a1.8 1.8 0 1 0 -3.6 0Z",
    ),
  ],
  // Sembol örneği: arkada soluk, önde dolu kare; ön karede bağ halkası boşluğu.
  "layer-symbol": [
    soft("M3 3h11v11H3z", 0.45),
    f("M9.5 9.5h11.5v11.5H9.5z M13.6 15.25 a1.65 1.65 0 1 0 3.3 0 a1.65 1.65 0 1 0 -3.3 0Z"),
  ],
  // Raster katmanı: dama tahtası pikseller.
  "layer-raster": [
    s("M3.5 3.5h17v17h-17z", { width: 1.5 }),
    f(
      "M3.5 3.5h4.25v4.25H3.5z M12 3.5h4.25v4.25H12z M7.75 7.75H12V12H7.75z M16.25 7.75h4.25V12h-4.25z M3.5 12h4.25v4.25H3.5z M12 12h4.25v4.25H12z M7.75 16.25H12v4.25H7.75z M16.25 16.25h4.25v4.25h-4.25z",
    ),
  ],
  // Parçacık katmanı (v2.24): farklı boylarda dağınık noktalar.
  "layer-particles": [
    f(circle(6, 6, 2.2)),
    f(circle(15, 4.5, 1.4)),
    f(circle(11, 11, 2.6)),
    f(circle(19, 12, 1.8)),
    f(circle(5, 17, 1.6)),
    f(circle(14, 19, 2.2)),
  ],
  "layer-bone": bone(),
  "layer-switch": [soft("M3.5 7.5h12v12h-12z", 0.45), f("M8.5 3.5h12v12h-12z")],
  "layer-warp": [
    soft("M4 5c5 2 11-2 16 0 c1 5-1 9 0 14 c-5-2-11 2-16 0 c1-5-1-9 0-14Z", 0.3),
    s("M4 5c5 2 11-2 16 0M4 12c5 3 11-3 16 0M4 19c5 2 11-2 16 0", { width: 1.5 }),
    s("M4 5c-1 5 1 9 0 14M20 5c1 5-1 9 0 14", { width: 1.5 }),
  ],
  "layer-text": [f("M4 3.5h16v4.4h-2.2l-.8-1.8h-3.4V18l2 1v1.5H8.4V19l2-1V6.1H7l-.8 1.8H4Z")],
  // Taslak: kesik çizgili kağıt ve üstünde eskiz çizgisi.
  "layer-guide": [
    s("M4 4h16v16H4z", { dash: "2.4 2.2", width: 1.6 }),
    s("M7 16 C 9.2 10, 11.8 9, 13 12.2 S 15.6 13.8, 17 8", { width: 2.4 }),
  ],
  "layer-note": [
    f("M4 3.5h16v11.2L14.2 20.5H4Z M7 8h10V6.4H7Z M7 11.6h6.5V10H7Z"),
    soft("M14.2 20.5v-5.8H20", 0.55),
  ],

  // --- Katman satırı ve işlemleri ------------------------------------------------------------
  eye: [
    f(
      "M1.8 12 C 5 5.8 19 5.8 22.2 12 C 19 18.2 5 18.2 1.8 12 Z M8.2 12 a3.8 3.8 0 1 0 7.6 0 a3.8 3.8 0 1 0 -7.6 0Z",
    ),
    f(circle(12, 12, 1.8)),
  ],
  "eye-off": [
    soft("M1.8 12 C 5 5.8 19 5.8 22.2 12 C 19 18.2 5 18.2 1.8 12 Z", 0.35),
    s("M4 3.5 L20 20.5", { width: 2.2 }),
  ],
  lock: [
    f("M5 10.5h14v10.5H5z M11 14.2v3.6h2v-3.6Z"),
    s("M8 10.5V7.5a4 4 0 0 1 8 0v3", { width: 2.2 }),
  ],
  unlock: [
    soft("M5 10.5h14v10.5H5z", 0.45),
    s("M8 10.5V7.5a4 4 0 0 1 7.7-1.5", { width: 2.2, opacity: 0.6 }),
  ],
  "add-layer": [
    f("M5 2.5h9l5 5v14H5z M11 10.5v3H8v2h3v3h2v-3h3v-2h-3v-3Z"),
    soft("M14 2.5v5h5", 0.5),
  ],
  "add-group": [f(FOLDER + " M11 10.5v2.6H8.4v1.8H11v2.6h2v-2.6h2.6v-1.8H13v-2.6Z")],
  "add-more": [s("M12 4.5v15M4.5 12h15", { width: 2.4 })],
  duplicate: [soft("M3.5 3.5h12v12h-12z", 0.45), f("M8.5 8.5h12v12h-12z")],
  trash: [
    f("M3.5 5.5h17v2.2h-17z M9 5.5V3h6v2.5h-2V4.8h-2v.7Z"),
    f("M5.5 8.8h13l-1.1 12.7H6.6Z M9 11v8h1.8v-8Z M13.2 11v8H15v-8Z"),
  ],
  refresh: [s("M19.5 12 a7.5 7.5 0 1 1 -2.2 -5.3", { width: 2.2 }), f("M20.6 2.8 V9 H14.4 Z")],
  "chevron-down": [s("M6 9.5l6 6 6-6", { width: 2.4 })],
  // Sahneler: delikli film şeridi.
  scenes: [
    f(
      "M3 4h18v16H3z M5 6v2h2V6Z M5 11v2h2v-2Z M5 16v2h2v-2Z M17 6v2h2V6Z M17 11v2h2v-2Z M17 16v2h2v-2Z M9 6v12h6V6Z",
    ),
  ],
  // Fırça ayarları: dolu dişli.
  settings: [
    f(
      "M10.3 2.5h3.4l.5 2.6 1.6.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.6 2.6.5v3.4l-2.6.5-.7 1.6 1.5 2.2-2.4 2.4-2.2-1.5-1.6.7-.5 2.6h-3.4l-.5-2.6-1.6-.7-2.2 1.5-2.4-2.4 1.5-2.2-.7-1.6-2.6-.5v-3.4l2.6-.5.7-1.6-1.5-2.2 2.4-2.4 2.2 1.5 1.6-.7Z M8.8 12 a3.2 3.2 0 1 0 6.4 0 a3.2 3.2 0 1 0 -6.4 0Z",
    ),
  ],
  // Düz çizgi (fırçasız): fırça ucu yerine kalın, düz bir çizgi; fırça listesinde ilk sırada.
  "plain-line": [s("M5 12h14", { width: 4.5 })],

  // --- Oynatma -------------------------------------------------------------------------------
  "go-first": [f("M4 5h2.6v14H4z"), f("M13 6 L7 12 L13 18 Z M20 6 L14 12 L20 18 Z")],
  "step-back": [f("M6 5.5h2.6v13H6z"), f("M19 6 L9.5 12 L19 18 Z")],
  play: [f("M7 4.5 L19.5 12 L7 19.5 Z")],
  pause: [f("M6.5 5h4v14h-4z M13.5 5h4v14h-4z")],
  "step-forward": [f("M15.4 5.5H18v13h-2.6z"), f("M5 6 L14.5 12 L5 18 Z")],
  // Işık masası (v2.23): kâğıt yaprağı ve yön oku.
  "drawing-back": [s("M9.5 5.5h9.5v13H9.5z", { width: 1.8 }), f("M2.5 12 L7.5 8 V16 Z")],
  "drawing-forward": [s("M5 5.5h9.5v13H5z", { width: 1.8 }), f("M21.5 12 L16.5 8 V16 Z")],
  "go-last": [f("M17.4 5H20v14h-2.6z"), f("M4 6 L10 12 L4 18 Z M11 6 L17 12 L11 18 Z")],
  loop: [
    s("M4 11.5 V9.5 a3 3 0 0 1 3 -3 H17", { width: 2.2 }),
    f("M15.6 3 L20 6.5 L15.6 10 Z"),
    s("M20 12.5 V14.5 a3 3 0 0 1 -3 3 H7", { width: 2.2 }),
    f("M8.4 14 L4 17.5 L8.4 21 Z"),
  ],
  // Damlalık (v2.16): ekrandan renk alma.
  eyedropper: [
    f(
      "M15.5 3.2a2.6 2.6 0 0 1 3.7 0l1.6 1.6a2.6 2.6 0 0 1 0 3.7l-2.3 2.3 1.1 1.1-1.8 1.8-6.2-6.2 1.8-1.8 1.1 1.1Z",
    ),
    s("M11.3 8.3 4.6 15a2 2 0 0 0-.5.9L3.5 19l-.5 1.5 1.5-.5 3.1-.6a2 2 0 0 0 .9-.5l6.7-6.7", {
      width: 1.8,
    }),
  ],
  // Soğan kabuğu (onion skin): sivri uçlu, katmanlı bir soğan; altta kökler.
  onion: [
    soft(
      "M12 3.5 C11.2 7 5 9 5 13.8 C5 17.4 8.1 19.8 12 19.8 C15.9 19.8 19 17.4 19 13.8 C19 9 12.8 7 12 3.5 Z",
    ),
    s(
      "M12 3.5 C11.2 7 5 9 5 13.8 C5 17.4 8.1 19.8 12 19.8 C15.9 19.8 19 17.4 19 13.8 C19 9 12.8 7 12 3.5 Z",
    ),
    s("M12 6.5 C10.2 9.8 8.8 11.8 8.8 14.4 C8.8 17 10.2 19 12 19.8", { width: 1.5 }),
    s("M12 6.5 C13.8 9.8 15.2 11.8 15.2 14.4 C15.2 17 13.8 19 12 19.8", { width: 1.5 }),
    s("M12 3.5 V1.8", { width: 1.8 }),
    s("M10.4 20 L9.6 22 M12 20 V22.2 M13.6 20 L14.4 22", { width: 1.4 }),
  ],
};

const FALLBACK: IconDef = [s("M5 5h14v14H5z")];

export function hasIcon(name: string): boolean {
  return name in ICONS;
}

/** Adıyla bir ikon; düğmenin içinde süs olarak kullanılır (adı düğmenin `aria-label`'ındadır). */
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const parts = ICONS[name] ?? FALLBACK;
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      {parts.map((part, i) => (
        <path
          key={i}
          d={part.d}
          fill={part.fill ? "currentColor" : "none"}
          fillRule={part.fill ? "evenodd" : undefined}
          stroke={part.fill ? "none" : "currentColor"}
          strokeWidth={part.fill ? undefined : (part.width ?? 2)}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={part.dash}
          opacity={part.opacity}
        />
      ))}
    </svg>
  );
}

/** Önizleme ve testler için bütün ikon adları. */
export const ICON_NAMES: readonly string[] = Object.keys(ICONS);
