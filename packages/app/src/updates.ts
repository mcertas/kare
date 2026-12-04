// Güncelleme bildirimi (v2.25): masaüstü uygulaması günde en çok bir kez GitHub'daki en son
// sürüme bakar; daha yeniyse bildirim gösterilir, düğme sürüm sayfasını sistemin tarayıcısında
// açar. Giden tek istek sürüm sorgusudur (projeden ya da bilgisayardan hiçbir şey gitmez);
// Help menüsünden kapatılabilir (PRIVACY.md). Tarayıcıdaki kare hep güncel sürümdür, bakmaz.

/** En son sürümün adresi (GitHub API, girişsiz). */
const LATEST_URL = "https://api.github.com/repos/mcertas/kare/releases/latest";
/** Sürüm sayfalarının başı; opener izni yalnızca bunlara (src-tauri/capabilities). */
export const RELEASES_URL = "https://github.com/mcertas/kare/releases/";
/** İki kendiliğinden denetim arasındaki en kısa süre. */
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

const AUTO_KEY = "kare.updateCheck";
const LAST_KEY = "kare.updateCheckedAt";

/** "v2.24.0" ya da "2.24.0" → [2, 24, 0]; geçersizse `null`. */
export function parseVersion(text: string): [number, number, number] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(text.trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** `latest`, `current`'tan yeni mi? Okunamayan sürüm yeni sayılmaz. */
export function isNewer(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if ((a[i] as number) !== (b[i] as number)) return (a[i] as number) > (b[i] as number);
  }
  return false;
}

/** Kendiliğinden denetim zamanı geldi mi (açık ve son denetimin üstünden bir gün geçmiş)? */
export function checkDue(enabled: boolean, lastChecked: number | null, now: number): boolean {
  return enabled && (lastChecked === null || now - lastChecked >= CHECK_INTERVAL_MS);
}

/** Kendiliğinden denetim açık mı (varsayılan açık)? */
export function autoCheckEnabled(): boolean {
  try {
    return localStorage.getItem(AUTO_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setAutoCheck(on: boolean): void {
  try {
    localStorage.setItem(AUTO_KEY, on ? "on" : "off");
  } catch {
    // Depo kullanılamıyorsa ayar bu oturumla sınırlı kalır.
  }
}

function lastChecked(): number | null {
  try {
    const value = Number(localStorage.getItem(LAST_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export interface Release {
  readonly version: string;
  readonly url: string;
}

/** En son yayımlanmış sürüm; ağ yoksa ya da yanıt beklenmedikse `null`. */
export async function latestRelease(fetchJson = defaultFetch): Promise<Release | null> {
  const data = await fetchJson(LATEST_URL);
  if (typeof data !== "object" || data === null) return null;
  const { tag_name: tag, html_url: url } = data as { tag_name?: unknown; html_url?: unknown };
  if (typeof tag !== "string" || typeof url !== "string" || !url.startsWith(RELEASES_URL)) {
    return null;
  }
  return parseVersion(tag) ? { version: tag.replace(/^v/, ""), url } : null;
}

async function defaultFetch(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  return response.ok ? response.json() : null;
}

/**
 * Daha yeni sürüm varsa onu döndürür. `manual` değilse yalnızca zamanı geldiyse sorar; her
 * sorgu zamanı kaydedilir.
 */
export async function findUpdate(current: string, manual: boolean): Promise<Release | null> {
  if (!manual && !checkDue(autoCheckEnabled(), lastChecked(), Date.now())) return null;
  try {
    localStorage.setItem(LAST_KEY, String(Date.now()));
  } catch {
    // Kayıt olmasa da denetlenir.
  }
  const release = await latestRelease();
  return release && isNewer(release.version, current) ? release : null;
}

/** Sürüm sayfasını sistemin tarayıcısında açar (masaüstü). */
export async function openReleasePage(url: string): Promise<void> {
  if (!url.startsWith(RELEASES_URL)) return;
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(url);
}
