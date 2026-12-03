// Otomatik kayıtta büyük gömülü dosyalar (v2.24): resimler, raster çizimler, sesler, dokular
// belgenin içinde data URL olarak durur. Her kayıtta bütün belge IndexedDB'ye kopyalanırken
// değişmeyen büyük metinler de kopyalanır; raster kare kare işte bu, her kayıtta ana iş
// parçacığını onlarca milisaniye kilitler (60 MB resimle ölçüm: 84 ms). Bu modül büyük data
// URL'lerini belgeden çıkarıp yerine kısa bir referans koyar; her dosya bir kez, ayrı bir kayıt
// olarak saklanır. Belge değiştirilemez olduğu için değişmeyen alt ağaçlar önbellekten gelir:
// her kayıtta yalnızca değişen kısım taranır.

/** Bundan uzun data URL'leri ayrı saklanır (küçükler belgede kalır). */
export const ASSET_MIN_LENGTH = 32 * 1024;

/** Belgede ayrı saklanan dosyanın yerine konan referansın öneki. */
export const ASSET_PREFIX = "kare-asset:";

export interface Dehydrated {
  /** Büyük data URL'leri referansla değiştirilmiş belge. */
  readonly value: unknown;
  /** Bu kayıtta ilk kez saklanacak dosyalar: kimlik → data URL. */
  readonly fresh: ReadonlyMap<string, string>;
  /** Belgenin kullandığı bütün dosyaların kimlikleri. */
  readonly used: ReadonlySet<string>;
}

/**
 * Otomatik kaydın dosya defteri: hangi data URL'nin hangi kimlikle saklandığı ve hangi nesnenin
 * hangi hale çevrildiği (önbellek). Oturum boyunca tek bir defter kullanılır.
 */
export interface AssetLedger {
  dehydrate(value: unknown): Dehydrated;
  /** Yazma başarılı olunca: bu dosyalar artık saklı, yeniden yazılmaz. */
  markSaved(ids: Iterable<string>): void;
  /** Yüklenen dosyaları deftere işler: aynı metinler yeniden saklanmaz. */
  remember(id: string, dataUrl: string): void;
}

export function createAssetLedger(newId: () => string): AssetLedger {
  const ids = new Map<string, string>();
  const urls = new Map<string, string>();
  const saved = new Set<string>();
  /** Çevrilmiş nesneler ve içlerinde kullanılan dosya kimlikleri. */
  const cache = new WeakMap<object, { value: unknown; used: readonly string[] }>();

  const convert = (
    value: unknown,
    fresh: Map<string, string>,
  ): { value: unknown; used: readonly string[] } => {
    if (typeof value === "string") {
      if (value.length < ASSET_MIN_LENGTH || !value.startsWith("data:")) {
        return { value, used: [] };
      }
      let id = ids.get(value);
      if (id === undefined) {
        id = newId();
        ids.set(value, id);
        urls.set(id, value);
      }
      if (!saved.has(id)) fresh.set(id, value);
      return { value: ASSET_PREFIX + id, used: [id] };
    }
    if (typeof value !== "object" || value === null) return { value, used: [] };
    const hit = cache.get(value);
    if (hit) {
      // Önceden çevrilmiş ama dosyası henüz kaydedilmemiş (yazma başarısız) olabilir.
      for (const id of hit.used) {
        const url = urls.get(id);
        if (!saved.has(id) && url !== undefined) fresh.set(id, url);
      }
      return hit;
    }
    const used: string[] = [];
    let changed = false;
    let out: unknown;
    if (Array.isArray(value)) {
      const items = value.map((item) => {
        const r = convert(item, fresh);
        if (r.value !== item) changed = true;
        used.push(...r.used);
        return r.value;
      });
      out = changed ? items : value;
    } else {
      const entries = Object.entries(value).map(([key, item]) => {
        const r = convert(item, fresh);
        if (r.value !== item) changed = true;
        used.push(...r.used);
        return [key, r.value] as const;
      });
      out = changed ? Object.fromEntries(entries) : value;
    }
    const result = { value: out, used };
    cache.set(value, result);
    return result;
  };

  return {
    dehydrate(value) {
      const fresh = new Map<string, string>();
      const result = convert(value, fresh);
      return { value: result.value, fresh, used: new Set(result.used) };
    },
    markSaved(list) {
      for (const id of list) saved.add(id);
    },
    remember(id, dataUrl) {
      ids.set(dataUrl, id);
      urls.set(id, dataUrl);
      saved.add(id);
    },
  };
}

/**
 * Referansları saklanan dosyalarla değiştirir. Bulunamayan referans (bozuk kayıt) boş metin
 * olur. Referans yoksa nesne olduğu gibi döner.
 */
export function hydrate(value: unknown, assets: (id: string) => string | undefined): unknown {
  if (typeof value === "string") {
    return value.startsWith(ASSET_PREFIX)
      ? (assets(value.slice(ASSET_PREFIX.length)) ?? "")
      : value;
  }
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) return value.map((item) => hydrate(item, assets));
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, hydrate(v, assets)]));
}
