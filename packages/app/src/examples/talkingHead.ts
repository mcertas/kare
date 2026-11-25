import {
  centeredTransform,
  createDocument,
  createPoint,
  createShape,
  createSwitchLayer,
  createVectorLayer,
  keySwitchFromCues,
  timeTextMouths,
  type KareDocument,
  type Mouth,
  type PathPoint,
  type Shape,
  type VectorLayer,
} from "@kare/core";

// Örnek proje: konuşan yüz (dudak eşleme). Ağız bir switch katmanıdır; içinde Preston Blair
// ağız setinin on çizimi var (AI, E, O, U, etc, FV, L, MBP, WQ, rest; Moho ve Papagayo'daki
// adlar). Anahtarlar Switch bölümündeki "From text…" ile aynı yoldan, sessiz olarak (ses
// olmadan eşit aralıklı) metinden üretilir.

/** Örnekte söylenen cümle. */
export const TALKING_HEAD_TEXT = "Hello! Welcome to kare. Let's make a mouth talk.";
const MOUTH = { x: 960, y: 700 };
/** Konuşmanın başladığı kare ve süresi. */
const START = 12;
const SPEECH = 84;

function ellipse(cx: number, cy: number, rx: number, ry: number, n = 10): PathPoint[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    return { ...createPoint(cx + rx * Math.cos(a), cy + ry * Math.sin(a)), mode: "auto" };
  });
}

const LIPS = { fill: "#6b1f2a", stroke: "#3a1016", strokeWidth: 5 };

/** Açık ağız: koyu iç; isteğe bağlı üst dişler ya da dil. */
function openMouth(rx: number, ry: number, extra?: "teeth" | "tongue"): Shape[] {
  const shapes = [createShape(ellipse(MOUTH.x, MOUTH.y, rx, ry), LIPS, true)];
  if (extra === "teeth") {
    shapes.push(
      createShape(
        ellipse(MOUTH.x, MOUTH.y - ry * 0.55, rx * 0.7, ry * 0.4, 8),
        {
          fill: "#ffffff",
          stroke: null,
        },
        true,
      ),
    );
  }
  if (extra === "tongue") {
    shapes.push(
      createShape(
        ellipse(MOUTH.x, MOUTH.y - ry * 0.35, rx * 0.45, ry * 0.4, 8),
        {
          fill: "#e86a7a",
          stroke: null,
        },
        true,
      ),
    );
  }
  return shapes;
}

/** Kapalı ağız: hafif gülümseyen çizgi. */
function closedMouth(width: number, smile: number): Shape[] {
  return [
    createShape(
      [
        createPoint(MOUTH.x - width, MOUTH.y - smile),
        { ...createPoint(MOUTH.x, MOUTH.y + smile), mode: "auto" },
        createPoint(MOUTH.x + width, MOUTH.y - smile),
      ],
      { fill: null, stroke: LIPS.stroke, strokeWidth: 8 },
    ),
  ];
}

const MOUTHS: Readonly<Record<Mouth, () => Shape[]>> = {
  rest: () => closedMouth(70, 10),
  MBP: () => closedMouth(60, 2),
  AI: () => openMouth(70, 55, "teeth"),
  E: () => openMouth(85, 28, "teeth"),
  O: () => openMouth(42, 50),
  U: () => openMouth(28, 30),
  WQ: () => openMouth(22, 24),
  etc: () => openMouth(60, 26, "teeth"),
  FV: () => openMouth(65, 18, "teeth"),
  L: () => openMouth(60, 42, "tongue"),
};

function face(meta: KareDocument["meta"]): VectorLayer {
  const skin = { fill: "#f2c79b", stroke: "#16171b", strokeWidth: 6 };
  const eye = { fill: "#16171b", stroke: null };
  return {
    ...createVectorLayer("Face"),
    transform: centeredTransform(meta),
    shapes: [
      createShape(ellipse(960, 560, 300, 360, 12), skin, true),
      createShape(ellipse(860, 470, 22, 30, 8), eye, true),
      createShape(ellipse(1060, 470, 22, 30, 8), eye, true),
    ],
  };
}

export function talkingHeadExample(): KareDocument {
  const base = createDocument({ name: "Talking Head", duration: START + SPEECH + 24 });
  const mouths = (Object.keys(MOUTHS) as Mouth[]).map((name) => ({
    ...createVectorLayer(name),
    transform: centeredTransform(base.meta),
    shapes: MOUTHS[name](),
  }));
  const rest = mouths.find((m) => m.name === "rest");
  const mouth = {
    ...createSwitchLayer("Mouth", mouths),
    transform: centeredTransform(base.meta),
    current: rest?.id ?? null,
  };
  const doc: KareDocument = { ...base, layers: [face(base.meta), mouth] };
  // Switch bölümündeki "From text…" gibi: ses yokken şekiller eşit aralıklı.
  const cues = timeTextMouths(TALKING_HEAD_TEXT, null, SPEECH);
  return keySwitchFromCues(doc, mouth.id, cues, START).command.apply(doc);
}
