// Ortamdan bağımsız base64 (io DOM'suz; Node ve tarayıcıda aynı çalışır).

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const LOOKUP = new Map([...ALPHABET].map((char, i) => [char, i]));

export function bytesToBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const n = (a << 16) | (b << 8) | c;
    out += ALPHABET[(n >> 18) & 63];
    out += ALPHABET[(n >> 12) & 63];
    out += i + 1 < bytes.length ? ALPHABET[(n >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? ALPHABET[n & 63] : "=";
  }
  return out;
}

export function base64ToBytes(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/]/g, "");
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let byte = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n =
      ((LOOKUP.get(clean[i] ?? "A") ?? 0) << 18) |
      ((LOOKUP.get(clean[i + 1] ?? "A") ?? 0) << 12) |
      ((LOOKUP.get(clean[i + 2] ?? "A") ?? 0) << 6) |
      (LOOKUP.get(clean[i + 3] ?? "A") ?? 0);
    if (byte < bytes.length) bytes[byte++] = (n >> 16) & 255;
    if (byte < bytes.length) bytes[byte++] = (n >> 8) & 255;
    if (byte < bytes.length) bytes[byte++] = n & 255;
  }
  return bytes;
}

/** `data:image/png;base64,...` → tür ve baytlar; base64 data URL değilse `null`. */
export function parseDataUrl(url: string): { mime: string; bytes: Uint8Array } | null {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(url);
  if (!match?.[1] || match[2] === undefined) return null;
  return { mime: match[1], bytes: base64ToBytes(match[2]) };
}

export function toDataUrl(mime: string, bytes: Uint8Array): string {
  return `data:${mime};base64,${bytesToBase64(bytes)}`;
}
