import type { Id } from "./ids";
import type { Layer } from "./document";

// Fonem (ses) tabanlı ağız senkronu: Preston Blair ağız takımı (Moho ve Papagayo'nunki),
// İngilizce metinden kaba fonem dizisi, sese göre zamanlama ve lip-sync dosyalarının okunması.
// DOM'suz ve saf.

/** Preston Blair ağız şekilleri (Moho / Papagayo adlarıyla). */
export const PRESTON_BLAIR = ["AI", "E", "O", "U", "etc", "FV", "L", "MBP", "WQ", "rest"] as const;

export type Mouth = (typeof PRESTON_BLAIR)[number];

/** Zamanlanmış ağız şekli: `frame` karesinden itibaren `mouth`. */
export interface MouthCue {
  readonly frame: number;
  readonly mouth: Mouth;
}

/**
 * Yaygın diğer ağız adları → Preston Blair. Rhubarb Lip Sync harfleri (A–H, X) ve sık
 * kullanılan adlar. Büyük/küçük harf ve boşluklar önemsenmez.
 */
const ALIASES: Readonly<Record<string, Mouth>> = {
  ai: "AI",
  a: "AI",
  i: "AI",
  e: "E",
  o: "O",
  u: "U",
  etc: "etc",
  cdgknrsthyz: "etc",
  fv: "FV",
  l: "L",
  mbp: "MBP",
  m: "MBP",
  closed: "MBP",
  wq: "WQ",
  w: "WQ",
  rest: "rest",
  silence: "rest",
  x: "rest",
};

/** Rhubarb Lip Sync şekil harfleri → Preston Blair. */
const RHUBARB: Readonly<Record<string, Mouth>> = {
  A: "MBP",
  B: "etc",
  C: "E",
  D: "AI",
  E: "O",
  F: "WQ",
  G: "FV",
  H: "L",
  X: "rest",
};

const key = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

/** Bir adın (ağız katmanı ya da dosyadaki şekil) Preston Blair karşılığı; yoksa `null`. */
export function mouthOf(name: string): Mouth | null {
  return ALIASES[key(name)] ?? null;
}

/**
 * Switch'in alt katmanlarından ağız şekillerine eşleme: adı tam (büyük/küçük harf
 * önemsenmeden) ya da eş anlamlısıyla eşleşen ilk katman. Eşleşmeyen şekil eşlemede yok.
 */
export function mouthLayers(children: readonly Layer[]): Map<Mouth, Id> {
  const out = new Map<Mouth, Id>();
  for (const child of [...children].reverse()) {
    const mouth = mouthOf(child.name);
    if (mouth && !out.has(mouth)) out.set(mouth, child.id);
  }
  return out;
}

// --- İngilizce metinden fonemler (kaba harf kuralları) ---

/** Harf grupları → ağız şekli; uzun gruplar önce denenir. `null` = sessiz harf, atlanır. */
const GRAPHEMES: readonly (readonly [string, Mouth | null])[] = [
  ["tion", "etc"],
  ["ough", "O"],
  ["igh", "AI"],
  ["eau", "O"],
  ["ch", "etc"],
  ["sh", "etc"],
  ["th", "etc"],
  ["ph", "FV"],
  ["wh", "WQ"],
  ["qu", "WQ"],
  ["ck", "etc"],
  ["ng", "etc"],
  ["ee", "E"],
  ["ea", "E"],
  ["ie", "E"],
  ["ai", "AI"],
  ["ay", "AI"],
  ["oo", "U"],
  ["ou", "O"],
  ["ow", "O"],
  ["oa", "O"],
  ["oi", "O"],
  ["oy", "O"],
  ["au", "O"],
  ["aw", "O"],
  ["ew", "U"],
  ["ue", "U"],
  ["mb", "MBP"],
  ["a", "AI"],
  ["e", "E"],
  ["i", "AI"],
  ["o", "O"],
  ["u", "U"],
  ["y", "E"],
  ["m", "MBP"],
  ["b", "MBP"],
  ["p", "MBP"],
  ["f", "FV"],
  ["v", "FV"],
  ["l", "L"],
  ["w", "WQ"],
  ["q", "WQ"],
  ["h", null],
];

/**
 * İngilizce kelimenin kaba ağız şekli dizisi (harf kurallarıyla; sözlük yok). Art arda aynı
 * şekiller birleşir, sondaki sessiz "e" atlanır. Tam doğru değildir; zamanlama için yeterli.
 */
export function wordMouths(word: string): Mouth[] {
  let w = word
    .toLowerCase()
    .replace(/[^a-z']/g, "")
    .replace(/'/g, "");
  if (w.length > 2 && w.endsWith("e") && !/[aeiou]e$/.test(w)) w = w.slice(0, -1);
  const out: Mouth[] = [];
  let i = 0;
  while (i < w.length) {
    const match = GRAPHEMES.find(([g]) => w.startsWith(g, i));
    const [grapheme, mouth] = match ?? [w[i] ?? "", "etc" as Mouth];
    i += Math.max(1, grapheme.length);
    if (mouth && out.at(-1) !== mouth) out.push(mouth);
  }
  return out;
}

/** Metnin kelimeleri ve her kelimenin ağız şekilleri (boş kelimeler atlanır). */
export function textMouths(text: string): Mouth[][] {
  return text
    .split(/[\s.,!?;:()"]+/)
    .map(wordMouths)
    .filter((m) => m.length > 0);
}

export interface TextLipSyncOptions {
  /** Ses düzeyinin bu oranının (en yükseğe göre) altı sessiz sayılır. */
  readonly threshold?: number;
  /** Bir ağız şekli en az bu kadar kare kalır. */
  readonly minHold?: number;
}

/**
 * Metni sese göre zamanlar: ses düzeyleri (kare başına) verildiyse kelimeler sesli karelere,
 * ağız şekli sayılarıyla orantılı yayılır; sessiz aralıklar `rest` olur. Ses yoksa her şekle
 * `minHold`'dan uzun, sabit süre verilir (`levels` = `null`, `frames` toplam süre).
 */
export function timeTextMouths(
  text: string,
  levels: readonly number[] | null,
  frames: number,
  { threshold = 0.12, minHold = 2 }: TextLipSyncOptions = {},
): MouthCue[] {
  const words = textMouths(text);
  const mouths = words.flat();
  if (mouths.length === 0) return [];
  const length = levels ? levels.length : frames;
  const loudest = levels ? Math.max(0, ...levels) : 0;
  const voiced: number[] = [];
  for (let f = 0; f < length; f++) {
    if (!levels || (loudest > 0 && (levels[f] ?? 0) / loudest >= threshold)) voiced.push(f);
  }
  if (voiced.length === 0) return [{ frame: 0, mouth: "rest" }];
  // Her şekil sesli karelerden eşit pay alır; çok kısa paylar birleşir (minHold).
  const step = voiced.length / mouths.length;
  const byFrame: (Mouth | null)[] = Array.from({ length }, () => null);
  mouths.forEach((mouth, i) => {
    const at = voiced[Math.min(voiced.length - 1, Math.floor(i * step))];
    if (at !== undefined && byFrame[at] === null) byFrame[at] = mouth;
  });
  const voicedSet = new Set(voiced);
  const cues: MouthCue[] = [];
  let current: Mouth | null = null;
  let held = minHold;
  for (let f = 0; f < length; f++) {
    const wanted: Mouth | null = !voicedSet.has(f) ? "rest" : (byFrame[f] ?? current);
    if (wanted && wanted !== current && (held >= minHold || current === null)) {
      cues.push({ frame: f, mouth: wanted });
      current = wanted;
      held = 0;
    }
    held++;
  }
  if (current !== "rest") cues.push({ frame: length, mouth: "rest" });
  return cues;
}

// --- Lip-sync dosyaları ---

/**
 * Lip-sync dosyasını okur: Moho / Papagayo switch dosyası (`MohoSwitch1`, satır başına
 * "kare şekil"), Rhubarb TSV ("saniye<TAB>harf") ya da Rhubarb JSON (`mouthCues`). Kareler
 * dokümanın kare hızıyla çevrilir. Tanınmayan şekiller atlanır.
 */
export function parseLipSyncFile(
  text: string,
  fps: number,
): { cues: MouthCue[]; skipped: string[] } | null {
  const skipped = new Set<string>();
  const cues: MouthCue[] = [];
  const add = (frame: number, name: string, rhubarb: boolean) => {
    const mouth = (rhubarb ? RHUBARB[name.trim().toUpperCase()] : undefined) ?? mouthOf(name);
    if (!mouth || !Number.isFinite(frame)) {
      skipped.add(name.trim());
      return;
    }
    cues.push({ frame: Math.max(0, Math.round(frame)), mouth });
  };
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) {
    try {
      const data = JSON.parse(trimmed) as { mouthCues?: { start?: unknown; value?: unknown }[] };
      if (!Array.isArray(data.mouthCues)) return null;
      for (const cue of data.mouthCues) {
        if (typeof cue.start === "number" && typeof cue.value === "string") {
          add(cue.start * fps, cue.value, true);
        }
      }
    } catch {
      return null;
    }
  } else {
    const lines = trimmed.split(/\r?\n/);
    const moho = /^mohoswitch/i.test(lines[0] ?? "");
    for (const line of moho ? lines.slice(1) : lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 2) continue;
      const [time, name] = parts as [string, string];
      const value = Number(time);
      if (!Number.isFinite(value)) continue;
      // Moho dosyasında kare (1'den başlar), Rhubarb TSV'de saniye.
      if (moho) add(value - 1, name, false);
      else add(value * fps, name, true);
    }
    if (!moho && cues.length === 0) return null;
  }
  cues.sort((a, b) => a.frame - b.frame);
  return { cues, skipped: [...skipped].filter(Boolean) };
}
