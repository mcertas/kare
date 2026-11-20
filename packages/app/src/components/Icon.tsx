// kare'nin ikon seti (v1.12.1). 24×24 ızgarada, `currentColor` ile çizilir; tema rengini izler.
// Metaforlar animasyon ve çizim programlarında yerleşik olanlardır (ok = seçim, kalem ucu =
// nokta ekleme, kova = boya, göz = görünürlük, asma kilit = kilit, çöp kutusu = sil...); şekiller
// kare için çizilmiştir, başka bir programdan kopyalanmamıştır.

/** İkonun bir parçası: çizgi (varsayılan) ya da dolgu, isteğe bağlı saydamlık ve kesik çizgi. */
interface IconPart {
  readonly d: string;
  readonly fill?: boolean;
  readonly opacity?: number;
  readonly dash?: string;
}

type IconDef = readonly IconPart[];

const s = (d: string, extra: Omit<IconPart, "d"> = {}): IconPart => ({ d, ...extra });
const f = (d: string, extra: Omit<IconPart, "d" | "fill"> = {}): IconPart => ({
  d,
  fill: true,
  ...extra,
});

/** Küçük kare nokta (yol noktası) `x, y` merkezli. */
const point = (x: number, y: number, r = 1.6) => `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}z`;

/** Kemik: kökte küçük daire, uca doğru incelen baklava. */
const BONE = "M5.2 18.8 L5.4 12.2 L17.5 6.5 L11.8 18.6 Z";
const BONE_ROOT = "M3.6 18.8 a1.6 1.6 0 1 0 3.2 0 a1.6 1.6 0 1 0 -3.2 0";

const ICONS: Record<string, IconDef> = {
  // --- Araçlar -------------------------------------------------------------------------------
  // Seçim: imleç oku + nokta (noktaları seç).
  select: [
    f("M5 3.5 L5 17.5 L8.7 14.2 L11.1 19.6 L13.4 18.6 L11 13.3 L15.9 13.3 Z"),
    s(point(18.5, 18.5, 2)),
  ],
  // Taşı: dört yönlü ok.
  move: [
    s("M12 3v18M3 12h18"),
    s("M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"),
  ],
  // Nokta ekle: kalem ucu + artı.
  "add-point": [
    s("M9 20.5 L4.5 12.5 L6.5 4.5 H11.5 L13.5 12.5 Z"),
    s("M9 20.5 V14.5"),
    f("M7.7 12.5 a1.3 1.3 0 1 0 2.6 0 a1.3 1.3 0 1 0 -2.6 0"),
    s("M18.5 4v6M15.5 7h6"),
  ],
  // Eğrilik: eğri, tepe noktası ve iki kollu teğet.
  curve: [
    s("M3 19.5 C 6.5 9, 17.5 9, 21 19.5"),
    s("M5.5 11.5 H18.5", { opacity: 0.8 }),
    f("M4 11.5 a1.6 1.6 0 1 0 3.2 0 a1.6 1.6 0 1 0 -3.2 0"),
    f("M16.8 11.5 a1.6 1.6 0 1 0 3.2 0 a1.6 1.6 0 1 0 -3.2 0"),
    f(point(12, 11.5, 1.9)),
  ],
  // Kalem: serbest çizim.
  pencil: [
    s("M4 20 L5 15.5 L15.8 4.7 a1.8 1.8 0 0 1 2.5 0 l1 1 a1.8 1.8 0 0 1 0 2.5 L8.5 19 Z"),
    s("M13.8 6.7 L17.3 10.2 M5 15.5 L8.5 19"),
  ],
  // Blob fırçası: sap ve boya lekesi.
  blob: [
    s("M20.5 3.5 L13.2 10.8"),
    s("M14.8 9.2 L11.6 12.4"),
    f(
      "M11.4 11.8 C 8.7 10.6 6.5 12.6 6.5 15 C 6.5 16.9 5.3 18.4 3.5 19.2 C 7.4 20.9 11.6 19.9 12.6 16.6 C 13.1 15 12.8 13 11.4 11.8 Z",
    ),
  ],
  // Boya kovası: eğik kova ve damla.
  "paint-bucket": [
    s("M3.5 12 L10.5 5 L17.5 12 L10.5 19 Z"),
    s("M10.5 5 C 9 2.6 5.8 3.2 6.3 6.6"),
    f("M3.5 12 L17.5 12 L10.5 19 Z", { opacity: 0.35 }),
    f("M20 14 C 20 14 18.1 16.4 18.1 17.6 a1.9 1.9 0 0 0 3.8 0 C 21.9 16.4 20 14 20 14 Z"),
  ],
  // Gradyan: koyudan açığa geçen kutu.
  gradient: [
    s("M4 5h16v14H4z"),
    f("M4 5h5.3v14H4z", { opacity: 0.85 }),
    f("M9.3 5h5.4v14H9.3z", { opacity: 0.45 }),
    f("M14.7 5H20v14h-5.3z", { opacity: 0.15 }),
  ],
  // Silgi: eğik silgi ve zemin çizgisi.
  erase: [
    s(
      "M8 20 L3.8 15.8 a1.5 1.5 0 0 1 0 -2.1 L12.6 4.9 a1.5 1.5 0 0 1 2.1 0 L20 10.2 a1.5 1.5 0 0 1 0 2.1 L11.6 20.5",
    ),
    f("M8 20 L3.8 15.8 a1.5 1.5 0 0 1 0 -2.1 L8.2 9.3 L14.8 15.9 L10.7 20 Z", { opacity: 0.4 }),
    s("M8 20 H20.5"),
  ],
  // Raster fırçası (v2.0): yuvarlak uçlu fırça ve piksel izi.
  "paint-brush": [
    s("M20.5 3.5 L12.5 11.5"),
    s("M13.6 10.4 a2.2 2.2 0 0 0 -3.1 0 C 9.3 11.6 9.8 13.2 8.6 14.4"),
    f("M3.5 18h3v3h-3z M7 15h3v3H7z M3.5 14.5h3v3h-3z", { opacity: 0.7 }),
  ],
  // Raster silgisi: silgi ve silinen pikseller.
  "raster-eraser": [
    s(
      "M10 18 L6.3 14.3 a1.4 1.4 0 0 1 0 -2 L13.6 5 a1.4 1.4 0 0 1 2 0 L20 9.4 a1.4 1.4 0 0 1 0 2 L13.4 18",
    ),
    s("M3.5 20h2.5M8 20h2.5M12.5 20h2.5", { opacity: 0.8 }),
  ],
  // Sadeleştir: girintili çizgi düzgün eğriye dönüşür.
  simplify: [
    s("M3 15 l1.7-3 1.7 3 1.7-3 1.7 3", { opacity: 0.5 }),
    s("M10.5 14 C 13 7.5, 17 7.5, 21 13"),
    f(point(10.5, 14)),
    f(point(21, 13)),
  ],
  // Çizgi kalınlığı: uca doğru incelen çizgi.
  "line-width": [f("M3 16.5 C 9 15.8 13.2 8.8 21 5 L21.4 6.6 C 15.4 10.3 11.6 19.2 3.3 20.8 Z")],
  // Kenarı gizle: iki nokta arasında kesik çizgi.
  "hide-edge": [
    s(point(4, 12, 2)),
    s(point(20, 12, 2)),
    s("M6 12 H18", { dash: "2.2 2.2" }),
    s("M9 6.5 L15 17.5", { opacity: 0.6 }),
  ],
  // Kenarı sil: iki nokta arasındaki çizgide çarpı.
  "delete-edge": [
    s(point(4, 12, 2)),
    s(point(20, 12, 2)),
    s("M6 12h2.5M15.5 12H18"),
    s("M10 9l4 6M14 9l-4 6"),
  ],
  // Kaynak: iki çizgi tek noktada birleşir.
  weld: [
    s("M3.5 5.5 L10.5 11.2 M3.5 18.5 L10.5 12.8"),
    f("M10.3 12 a2.2 2.2 0 1 0 4.4 0 a2.2 2.2 0 1 0 -4.4 0"),
    s("M15 12 H21"),
  ],
  // Mıknatıs: at nalı.
  magnet: [
    s("M5.5 3.5 V11 a6.5 6.5 0 0 0 13 0 V3.5 H14.5 V11 a2.5 2.5 0 0 1 -5 0 V3.5 Z"),
    f("M5.5 3.5 H9.5 V7.5 H5.5 Z M14.5 3.5 H18.5 V7.5 H14.5 Z", { opacity: 0.6 }),
  ],
  rectangle: [s("M4 6h16v12H4z")],
  ellipse: [
    s("M12 5.5 c4.7 0 8.5 2.9 8.5 6.5 s-3.8 6.5-8.5 6.5 -8.5-2.9-8.5-6.5 3.8-6.5 8.5-6.5z"),
  ],
  triangle: [s("M12 4.5 L20.5 19 H3.5 Z")],
  polygon: [s("M12 3.8 L20 9.6 L17 19 H7 L4 9.6 Z")],
  text: [s("M5 7.5V5h14v2.5M12 5v14M9 19h6")],
  // Katmanı dönüştür: tutamaçlı kutu ve döndürme oku.
  "transform-layer": [
    s("M6 8h10v10H6z", { opacity: 0.8 }),
    f(point(6, 8, 1.7)),
    f(point(16, 8, 1.7)),
    f(point(16, 18, 1.7)),
    f(point(6, 18, 1.7)),
    s("M17.5 3.5 a4.5 4.5 0 0 1 3.5 4.8"),
    s("M21.6 5.6 L21 8.4 L18.6 7"),
  ],
  // Warp: bükülmüş ızgara.
  "warp-mesh": [
    s("M4 5c5 2 11-2 16 0M4 12c5 3 11-3 16 0M4 19c5 2 11-2 16 0"),
    s("M5 5c-1 5 1 9 0 14M12 4c2 5-2 11 0 16M19 5c1 5-1 9 0 14"),
  ],
  // Kamera: gövde ve mercek.
  camera: [
    s("M3 7.5 h11 a1.5 1.5 0 0 1 1.5 1.5 v6 a1.5 1.5 0 0 1 -1.5 1.5 h-11 Z"),
    s("M15.5 11 L21 8 V16 L15.5 13"),
  ],
  // Kemik ekle: kemik ve artı.
  "add-bone": [s(BONE), s(BONE_ROOT), s("M19 14v7M15.5 17.5h7")],
  // Kemikleri oynat: kemik ve döndürme oku.
  "manipulate-bones": [
    s(BONE),
    s(BONE_ROOT),
    s("M14.5 3.3 a6.5 6.5 0 0 1 6.2 6.2"),
    s("M21.4 7 L20.7 9.7 L18.2 8.4"),
  ],
  // Kemik etkisi: kemiğin çevresinde kesik etki alanı.
  "bone-strength": [
    s(BONE),
    s(BONE_ROOT),
    s("M11 12 m-9.5 0 a9.5 7 -40 1 0 19 0 a9.5 7 -40 1 0 -19 0", { dash: "2.4 2.2", opacity: 0.8 }),
  ],
  // Ağırlık boya: kemik ve fırça.
  "paint-weights": [
    s(BONE, { opacity: 0.55 }),
    s(BONE_ROOT, { opacity: 0.55 }),
    s("M21 3 L16 8"),
    f(
      "M15.8 7.6 C 14 6.9 12.6 8.2 12.7 9.8 C 12.8 11 12 12 10.8 12.5 C 13.4 13.6 16.2 13 16.8 10.7 C 17.1 9.6 16.8 8.4 15.8 7.6 Z",
    ),
  ],

  // --- Katman türleri ------------------------------------------------------------------------
  "layer-vector": [s("M4 18.5 C 6.5 7, 17.5 17, 20 5.5"), f(point(4, 18.5)), f(point(20, 5.5))],
  "layer-group": [
    s(
      "M3 6.5 a1.5 1.5 0 0 1 1.5 -1.5 H9 L11 7.5 H19.5 a1.5 1.5 0 0 1 1.5 1.5 V17.5 a1.5 1.5 0 0 1 -1.5 1.5 H4.5 a1.5 1.5 0 0 1 -1.5 -1.5 Z",
    ),
  ],
  "layer-image": [
    s("M4 5h16v14H4z"),
    s("M4 16.5 L9 11.5 L13 15.5 L15.5 13 L20 17.5"),
    f("M14.2 8.8 a1.6 1.6 0 1 0 3.2 0 a1.6 1.6 0 1 0 -3.2 0"),
  ],
  // Sembol örneği: iç içe iki kare (aynı parçanın kopyaları) ve bağ halkası.
  "layer-symbol": [
    s("M4 4h10v10H4z"),
    s("M10 10h10v10H10z", { opacity: 0.6 }),
    f("M12.5 7.5 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0"),
  ],
  // Raster katmanı: piksel ızgaralı kağıt.
  "layer-raster": [
    s("M4 4h16v16H4z"),
    f("M7 7h3v3H7z M10 10h3v3h-3z M13 13h4v4h-4z M7 13h3v3H7z", { opacity: 0.6 }),
  ],
  "layer-bone": [s(BONE), s(BONE_ROOT)],
  "layer-switch": [s("M8 4h12v12H8z"), s("M4 8v12h12", { opacity: 0.6 })],
  "layer-warp": [
    s("M4 5c5 2 11-2 16 0M4 12c5 3 11-3 16 0M4 19c5 2 11-2 16 0"),
    s("M5 5c-1 5 1 9 0 14M19 5c1 5-1 9 0 14"),
  ],
  "layer-text": [s("M5 7.5V5h14v2.5M12 5v14M9 19h6")],
  // Taslak: kesik çizgili kağıt ve üstünde serbest bir eskiz çizgisi.
  "layer-guide": [
    s("M4.5 4.5h15v15h-15z", { dash: "2.4 2.2", opacity: 0.8 }),
    s("M7.5 15.5 C 9.5 10, 12 9, 13 12 S 15.5 13.5, 16.5 8.5"),
  ],
  "layer-note": [
    s("M5 4h14v10.5L13.5 20H5z"),
    s("M13.5 20v-5.5H19"),
    s("M8 8.5h8M8 11.5h5", { opacity: 0.7 }),
  ],

  // --- Katman satırı ve işlemleri ------------------------------------------------------------
  eye: [
    s("M2.5 12 C 5.5 6.8 18.5 6.8 21.5 12 C 18.5 17.2 5.5 17.2 2.5 12 Z"),
    f("M9.2 12 a2.8 2.8 0 1 0 5.6 0 a2.8 2.8 0 1 0 -5.6 0"),
  ],
  "eye-off": [
    s("M2.5 12 C 5.5 6.8 18.5 6.8 21.5 12 C 18.5 17.2 5.5 17.2 2.5 12 Z", { opacity: 0.45 }),
    s("M4.5 4.5 L19.5 19.5"),
  ],
  lock: [s("M6 11h12v9H6z"), s("M8.5 11V8a3.5 3.5 0 0 1 7 0v3"), f("M11 14.5h2v3h-2z")],
  unlock: [s("M6 11h12v9H6z"), s("M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2")],
  "add-layer": [s("M6 3h8l4 4v14H6z"), s("M14 3v4h4"), s("M12 10.5v7M8.5 14h7")],
  "add-group": [
    s(
      "M3 6.5 a1.5 1.5 0 0 1 1.5 -1.5 H9 L11 7.5 H19.5 a1.5 1.5 0 0 1 1.5 1.5 V17.5 a1.5 1.5 0 0 1 -1.5 1.5 H4.5 a1.5 1.5 0 0 1 -1.5 -1.5 Z",
    ),
    s("M12 10v6.5M8.8 13.2h6.5"),
  ],
  "add-more": [s("M12 5v14M5 12h14")],
  duplicate: [s("M8 8h12v12H8z"), s("M16 8V4H4v12h4", { opacity: 0.7 })],
  trash: [
    s("M4 7h16M10 7V4.5h4V7M6.2 7 l1 13h9.6l1-13"),
    s("M10 10.5v6M14 10.5v6", { opacity: 0.8 }),
  ],
  refresh: [s("M19.5 12 a7.5 7.5 0 1 1 -2.2 -5.3"), s("M19.8 4.2 V8 H16")],
  "chevron-down": [s("M6 9.5l6 6 6-6")],

  // --- Oynatma -------------------------------------------------------------------------------
  "go-first": [s("M5 5v14"), f("M12.5 6 L6.5 12 L12.5 18 Z M19 6 L13 12 L19 18 Z")],
  "step-back": [s("M7 5.5v13"), f("M18 6 L9 12 L18 18 Z")],
  play: [f("M7 4.5 L19.5 12 L7 19.5 Z")],
  pause: [f("M6.5 5h4v14h-4z M13.5 5h4v14h-4z")],
  "step-forward": [s("M17 5.5v13"), f("M6 6 L15 12 L6 18 Z")],
  "go-last": [s("M19 5v14"), f("M5 6 L11 12 L5 18 Z M11.5 6 L17.5 12 L11.5 18 Z")],
  loop: [
    s("M4 11 V9.5 a3 3 0 0 1 3 -3 H18"),
    s("M15.5 4 L18.5 6.5 L15.5 9"),
    s("M20 13 V14.5 a3 3 0 0 1 -3 3 H6"),
    s("M8.5 20 L5.5 17.5 L8.5 15"),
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
          stroke={part.fill ? "none" : "currentColor"}
          strokeWidth={part.fill ? undefined : 1.7}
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
