// CSS renklerinin (kare'nin kullandığı biçimler) 0–1 RGBA değerleri: #rgb, #rrggbb, #rrggbbaa,
// rgb(…) ve rgba(…). Tanınmayan renk siyah olur. DOM'suz (WebGPU çizicisi ve testleri).

export type RGBA = readonly [number, number, number, number];

const cache = new Map<string, RGBA>();

export function parseColor(color: string): RGBA {
  const hit = cache.get(color);
  if (hit) return hit;
  const value = parse(color.trim().toLowerCase());
  if (cache.size > 4096) cache.clear();
  cache.set(color, value);
  return value;
}

function parse(c: string): RGBA {
  if (c.startsWith("#")) {
    const hex = c.slice(1);
    const full = hex.length === 3 || hex.length === 4 ? [...hex].map((h) => h + h).join("") : hex;
    if (/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(full)) {
      const n = (i: number) => parseInt(full.slice(i, i + 2), 16) / 255;
      return [n(0), n(2), n(4), full.length === 8 ? n(6) : 1];
    }
    return [0, 0, 0, 1];
  }
  const match = /^rgba?\(([^)]*)\)$/.exec(c);
  if (match) {
    const parts = (match[1] ?? "").split(/[\s,/]+/).filter(Boolean);
    const channel = (s: string | undefined) =>
      s === undefined ? 0 : s.endsWith("%") ? parseFloat(s) / 100 : parseFloat(s) / 255;
    const alpha =
      parts[3] === undefined
        ? 1
        : parts[3].endsWith("%")
          ? parseFloat(parts[3]) / 100
          : parseFloat(parts[3]);
    const clamp = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
    return [
      clamp(channel(parts[0])),
      clamp(channel(parts[1])),
      clamp(channel(parts[2])),
      clamp(alpha),
    ];
  }
  if (c === "white") return [1, 1, 1, 1];
  if (c === "transparent") return [0, 0, 0, 0];
  return [0, 0, 0, 1];
}
