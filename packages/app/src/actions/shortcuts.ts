/** Klavye olayının tuş tanıma bilgisi (DOM `KeyboardEvent`'in kullandığımız kısmı). */
export interface KeyInput {
  readonly key: string;
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
}

const MODIFIER_KEYS = new Set(["Control", "Meta", "Alt", "Shift", "AltGraph", "CapsLock"]);

const CODE_NAMES: Record<string, string> = {
  Space: "Space",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Minus: "-",
  Equal: "=",
  // Sayısal tuş takımındaki + ve − yakınlaştırır (v2.16).
  NumpadAdd: "=",
  NumpadSubtract: "-",
  BracketLeft: "[",
  BracketRight: "]",
  Semicolon: ";",
  Quote: "'",
  Backquote: "`",
  Backslash: "\\",
};

/**
 * Tuşun düzenden bağımsız adı: harf ve rakamlar fiziksel tuştan (`KeyA` → "A", `Digit1` → "1"),
 * böylece Türkçe Q klavyede de Shift+1 "!" değil "1" olarak tanınır.
 */
function keyName(input: KeyInput): string {
  const letter = /^Key([A-Z])$/.exec(input.code);
  if (letter?.[1]) return letter[1];
  const digit = /^(?:Digit|Numpad)([0-9])$/.exec(input.code);
  if (digit?.[1]) return digit[1];
  const named = CODE_NAMES[input.code];
  if (named) return named;
  return input.key.length === 1 ? input.key.toUpperCase() : input.key;
}

/**
 * Olayı "Ctrl+Shift+S" biçiminde kısayol metnine çevirir. macOS'taki Cmd de "Ctrl" sayılır.
 * Yalnızca değiştirici tuşa basılmışsa `null`.
 */
export function eventToShortcut(input: KeyInput): string | null {
  if (MODIFIER_KEYS.has(input.key)) return null;
  const parts: string[] = [];
  if (input.ctrlKey || input.metaKey) parts.push("Ctrl");
  if (input.altKey) parts.push("Alt");
  if (input.shiftKey) parts.push("Shift");
  parts.push(keyName(input));
  return parts.join("+");
}

/** Kullanıcının yazdığı kısayolu ("ctrl + shift + s") standart biçime getirir. */
export function normalizeShortcut(text: string): string {
  const parts = text
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  const has = (name: string) => parts.some((p) => p.toLowerCase() === name);
  const key = parts.find((p) => !["ctrl", "cmd", "alt", "shift"].includes(p.toLowerCase())) ?? "";
  const mods = [
    ...(has("ctrl") || has("cmd") ? ["Ctrl"] : []),
    ...(has("alt") ? ["Alt"] : []),
    ...(has("shift") ? ["Shift"] : []),
  ];
  return [...mods, key.length === 1 ? key.toUpperCase() : key].join("+");
}
