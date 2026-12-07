// Apple ikili plist (bplist00) okuyucusu (v2.26): Procreate fırçalarının ayarları
// (`Brush.archive`) bu biçimde, NSKeyedArchiver ile arşivlenmiş bir nesne olarak saklanır.
// Yalnızca okunur; bilinmeyen öğe türleri `null` olur. Bozuk dosyada hata fırlatır.

export type PlistValue =
  | null
  | boolean
  | number
  | string
  | Uint8Array
  | { readonly uid: number }
  | readonly PlistValue[]
  | { readonly [key: string]: PlistValue };

/** Okunacak en çok nesne (bozuk ya da kötü niyetli dosya belleği doldurmasın). */
const MAX_OBJECTS = 200_000;

export function parseBplist(bytes: Uint8Array): PlistValue {
  const header = String.fromCharCode(...bytes.subarray(0, 8));
  if (header !== "bplist00" || bytes.length < 40) throw new Error("Not a binary plist");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const trailer = bytes.length - 32;
  const offsetSize = bytes[trailer + 6] ?? 0;
  const refSize = bytes[trailer + 7] ?? 0;
  const count = Number(view.getBigUint64(trailer + 8));
  const top = Number(view.getBigUint64(trailer + 16));
  const table = Number(view.getBigUint64(trailer + 24));
  if (
    offsetSize < 1 ||
    offsetSize > 8 ||
    refSize < 1 ||
    refSize > 8 ||
    count > MAX_OBJECTS ||
    top >= count ||
    table + count * offsetSize > trailer
  ) {
    throw new Error("Broken binary plist");
  }
  const uint = (pos: number, size: number) => {
    if (pos < 0 || pos + size > bytes.length) throw new Error("Broken binary plist");
    let v = 0;
    for (let i = 0; i < size; i++) v = v * 256 + (bytes[pos + i] ?? 0);
    return v;
  };
  const offsets = Array.from({ length: count }, (_, i) => uint(table + i * offsetSize, offsetSize));
  // Döngüsel başvuru sonsuz özyinelemeye yol açmasın.
  const reading = new Set<number>();

  const read = (index: number): PlistValue => {
    const pos = offsets[index];
    if (pos === undefined || pos >= trailer) throw new Error("Broken binary plist");
    if (reading.has(index)) throw new Error("Broken binary plist");
    reading.add(index);
    try {
      return readAt(pos);
    } finally {
      reading.delete(index);
    }
  };

  const readAt = (pos: number): PlistValue => {
    const marker = bytes[pos] ?? 0;
    const kind = marker >> 4;
    const low = marker & 15;
    /** Uzunluk ve verinin başladığı yer (15: uzunluk ardından gelen bir tam sayıdır). */
    const length = (): [number, number] => {
      if (low !== 15) return [low, pos + 1];
      const size = 1 << ((bytes[pos + 1] ?? 0) & 15);
      return [uint(pos + 2, size), pos + 2 + size];
    };
    switch (kind) {
      case 0x0:
        return marker === 0x08 ? false : marker === 0x09 ? true : null;
      case 0x1: {
        const size = 1 << low;
        return size === 8 ? Number(view.getBigInt64(pos + 1)) : uint(pos + 1, size);
      }
      case 0x2:
        return low === 2 ? view.getFloat32(pos + 1) : view.getFloat64(pos + 1);
      case 0x3:
        return view.getFloat64(pos + 1);
      case 0x4: {
        const [n, start] = length();
        if (start + n > trailer) throw new Error("Broken binary plist");
        return bytes.slice(start, start + n);
      }
      case 0x5: {
        const [n, start] = length();
        if (start + n > trailer) throw new Error("Broken binary plist");
        return String.fromCharCode(...bytes.subarray(start, start + n));
      }
      case 0x6: {
        const [n, start] = length();
        if (start + n * 2 > trailer) throw new Error("Broken binary plist");
        let text = "";
        for (let i = 0; i < n; i++) text += String.fromCharCode(view.getUint16(start + i * 2));
        return text;
      }
      case 0x8:
        return { uid: uint(pos + 1, low + 1) };
      case 0xa: {
        const [n, start] = length();
        return Array.from({ length: n }, (_, i) => read(uint(start + i * refSize, refSize)));
      }
      case 0xd: {
        const [n, start] = length();
        const out: Record<string, PlistValue> = {};
        for (let i = 0; i < n; i++) {
          const key = read(uint(start + i * refSize, refSize));
          if (typeof key === "string") out[key] = read(uint(start + (n + i) * refSize, refSize));
        }
        return out;
      }
      default:
        return null;
    }
  };

  return read(top);
}

const isUid = (v: PlistValue): v is { readonly uid: number } =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v) &&
  !(v instanceof Uint8Array) &&
  "uid" in v;

/**
 * NSKeyedArchiver arşivinin kök nesnesi: nesneler `$objects` dizisinde, başvurular UID'dir;
 * kök nesnenin alanlarındaki başvurular (bir kat) çözülür. `$null` `null` olur.
 */
export function unarchiveRoot(archive: PlistValue): Record<string, PlistValue> | null {
  if (typeof archive !== "object" || archive === null || Array.isArray(archive)) return null;
  if (archive instanceof Uint8Array || isUid(archive)) return null;
  const record = archive as { readonly [key: string]: PlistValue };
  const objects = record["$objects"];
  const top = record["$top"];
  if (!Array.isArray(objects) || typeof top !== "object" || top === null || Array.isArray(top)) {
    return null;
  }
  const resolve = (v: PlistValue): PlistValue => {
    if (!isUid(v)) return v;
    const target = objects[v.uid] ?? null;
    return target === "$null" ? null : target;
  };
  const rootRef = (top as { readonly [key: string]: PlistValue })["root"] ?? null;
  const root = resolve(rootRef);
  if (
    typeof root !== "object" ||
    root === null ||
    Array.isArray(root) ||
    root instanceof Uint8Array
  ) {
    return null;
  }
  const out: Record<string, PlistValue> = {};
  for (const [key, value] of Object.entries(root)) out[key] = resolve(value);
  return out;
}
