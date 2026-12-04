// Güncelleme (v2.25): masaüstü uygulaması günde en çok bir kez yeni sürüme bakar. Tauri'nin
// güncelleyicisi varsa (Windows, macOS, AppImage) imzalı güncellemeyi indirip kurar ve kare'yi
// yeniden başlatır; yoksa (deb, rpm) ya da kurulamazsa GitHub'daki sürüm sayfasını gösteren
// bildirime düşer. Projeden ya da bilgisayardan hiçbir şey gitmez; Help menüsünden kapatılabilir
// (PRIVACY.md, ADR 0068 ve 0069). Tarayıcıdaki kare hep güncel sürümdür, bakmaz.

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

/** Kendiliğinden denetimin zamanı geldi mi (ayar ve son denetim zamanıyla)? */
export function autoCheckDue(): boolean {
  return checkDue(autoCheckEnabled(), lastChecked(), Date.now());
}

/** Denetim zamanını kaydeder (bir sonraki kendiliğinden denetim bir gün sonra). */
export function markChecked(): void {
  try {
    localStorage.setItem(LAST_KEY, String(Date.now()));
  } catch {
    // Kayıt olmasa da denetlenir.
  }
}

/** Kendi kendine kurulabilen güncelleme. */
export interface InstallableUpdate {
  readonly version: string;
  /** İndirir, kurar ve kare'yi yeniden başlatır; ilerleme 0–1 (boyut bilinmiyorsa `null`). */
  install(onProgress: (fraction: number | null) => void): Promise<void>;
}

/**
 * Tauri'nin güncelleyicisine sorar: kurulabilir güncelleme ya da `null` (güncel). Güncelleyici
 * bu kurulumda yoksa ya da ulaşılamazsa hata fırlatır.
 */
export async function checkInstallable(): Promise<InstallableUpdate | null> {
  const { check } = await import("@tauri-apps/plugin-updater");
  const update = await check();
  if (!update) return null;
  return {
    version: update.version,
    async install(onProgress) {
      let total = 0;
      let done = 0;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") total = event.data.contentLength ?? 0;
        else if (event.event === "Progress") {
          done += event.data.chunkLength;
          onProgress(total > 0 ? Math.min(1, done / total) : null);
        }
      });
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    },
  };
}

/** Denetimin sonucu: kur, sürüm sayfasını göster, güncel, ya da sorulamadı. */
export type UpdateOffer =
  | { readonly kind: "install"; readonly update: InstallableUpdate }
  | { readonly kind: "page"; readonly release: Release }
  | { readonly kind: "latest" }
  | { readonly kind: "failed" };

/**
 * Yeni sürüm var mı: önce güncelleyici (kurulabilir güncelleme); o yoksa ya da hata verirse
 * GitHub'ın sürüm sorgusu (sürüm sayfası bildirimi).
 */
export async function findUpdateOffer(
  current: string,
  sources: {
    installable(): Promise<InstallableUpdate | null>;
    release(): Promise<Release | null>;
  } = { installable: checkInstallable, release: () => latestRelease() },
): Promise<UpdateOffer> {
  try {
    const update = await sources.installable();
    return update ? { kind: "install", update } : { kind: "latest" };
  } catch {
    const release = await sources.release().catch(() => null);
    if (!release) return { kind: "failed" };
    return isNewer(release.version, current) ? { kind: "page", release } : { kind: "latest" };
  }
}

/** Sürüm sayfasını sistemin tarayıcısında açar (masaüstü). */
export async function openReleasePage(url: string): Promise<void> {
  if (!url.startsWith(RELEASES_URL)) return;
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(url);
}
