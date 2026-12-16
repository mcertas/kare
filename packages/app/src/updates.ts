// Güncelleme (v2.25): masaüstü uygulaması günde en çok bir kez yeni sürüme bakar. Tauri'nin
// güncelleyicisi varsa (Windows, macOS, AppImage) imzalı güncellemeyi indirip kurar ve kare'yi
// yeniden başlatır; yoksa (deb, rpm) ya da kurulamazsa GitHub'daki sürüm sayfasını gösteren
// bildirime düşer. Projeden ya da bilgisayardan hiçbir şey gitmez; Help menüsünden kapatılabilir
// (PRIVACY.md, ADR 0068 ve 0069). Tarayıcıdaki kare hep güncel sürümdür, bakmaz.
//
// Kanallar (v2.26, ADR 0070): kararlı kanal yalnızca kararlı sürümleri görür; beta kanalı
// GitHub'da "pre-release" olarak yayımlanan betaları da (etiket v2.26.0-1, v2.26.0-2, …).

import { isDesktopApp } from "./files";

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

/**
 * Beta sürümün sırası (v2.26): "2.26.0-3" → 3, kararlı sürümde `null`. Beta numarası yalnızca
 * rakam: Windows'un MSI kurulumu başka bir ön sürüm adını kabul etmiyor (ADR 0070).
 */
export function betaNumber(text: string): number | null {
  const match = /^v?\d+\.\d+\.\d+-(\d+)$/.exec(text.trim());
  return match ? Number(match[1]) : null;
}

/** Arayüzde gösterilen sürüm: "2.26.0-3" → "2.26.0 beta 3". */
export function displayVersion(version: string): string {
  const beta = betaNumber(version);
  return beta === null
    ? version.replace(/^v/, "")
    : `${version.replace(/^v|-\d+$/g, "")} beta ${beta}`;
}

/**
 * `latest`, `current`'tan yeni mi? Okunamayan sürüm yeni sayılmaz. Bir sürümün betaları o
 * sürümden eskidir (2.26.0-3 < 2.26.0), betalar kendi aralarında numarayla sıralanır.
 */
export function isNewer(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if ((a[i] as number) !== (b[i] as number)) return (a[i] as number) > (b[i] as number);
  }
  const betaA = betaNumber(latest);
  const betaB = betaNumber(current);
  if (betaA === null) return betaB !== null;
  return betaB !== null && betaA > betaB;
}

/** Güncelleme kanalı (v2.26): kararlı sürümler ya da betalar da. */
export type UpdateChannel = "stable" | "beta";

const CHANNEL_KEY = "kare.updateChannel";

/** Seçili kanal (varsayılan kararlı). */
export function updateChannel(): UpdateChannel {
  try {
    return localStorage.getItem(CHANNEL_KEY) === "beta" ? "beta" : "stable";
  } catch {
    return "stable";
  }
}

export function setUpdateChannel(channel: UpdateChannel): void {
  try {
    localStorage.setItem(CHANNEL_KEY, channel);
  } catch {
    // Depo kullanılamıyorsa ayar bu oturumla sınırlı kalır.
  }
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

/** GitHub yanıtındaki bir sürüm; kare'nin sürümü değilse `null`. */
function readRelease(data: unknown): (Release & { readonly prerelease: boolean }) | null {
  if (typeof data !== "object" || data === null) return null;
  const {
    tag_name: tag,
    html_url: url,
    draft,
    prerelease,
  } = data as { tag_name?: unknown; html_url?: unknown; draft?: unknown; prerelease?: unknown };
  if (typeof tag !== "string" || typeof url !== "string" || !url.startsWith(RELEASES_URL)) {
    return null;
  }
  if (draft === true || !/^v\d+\.\d+\.\d+(-\d+)?$/.test(tag)) return null;
  return { version: tag.replace(/^v/, ""), url, prerelease: prerelease === true };
}

/** En son kararlı sürüm; ağ yoksa ya da yanıt beklenmedikse `null`. */
export async function latestRelease(fetchJson = defaultFetch): Promise<Release | null> {
  const release = readRelease(await fetchJson(LATEST_URL));
  return release ? { version: release.version, url: release.url } : null;
}

/** Son sürümlerin listesi (betalar dahil; GitHub API, girişsiz). */
const RELEASES_API = "https://api.github.com/repos/mcertas/kare/releases?per_page=20";

/**
 * Kanaldaki en yeni sürüm: kararlıda GitHub'ın "latest" sürümü, betada betalar dahil en yeni
 * sürüm (bir beta, kendisinden sonra çıkan kararlı sürümden eski sayılır).
 */
export async function channelRelease(
  channel: UpdateChannel,
  fetchJson = defaultFetch,
): Promise<Release | null> {
  if (channel === "stable") return latestRelease(fetchJson);
  const data = await fetchJson(RELEASES_API);
  if (!Array.isArray(data)) return null;
  let newest: Release | null = null;
  for (const item of data) {
    const release = readRelease(item);
    if (release && (!newest || isNewer(release.version, newest.version))) {
      newest = { version: release.version, url: release.url };
    }
  }
  return newest;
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
export async function checkInstallable(
  channel: UpdateChannel = updateChannel(),
  current = __APP_VERSION__,
): Promise<InstallableUpdate | null> {
  return channel === "beta" ? checkBetaInstallable(current) : checkStableInstallable();
}

/** Kararlı kanal: tauri.conf.json'daki adres (en son kararlı sürümün latest.json'ı). */
async function checkStableInstallable(): Promise<InstallableUpdate | null> {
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
      await restart();
    },
  };
}

/**
 * Beta kanalı (v2.26): betalar dahil en yeni sürüm GitHub'dan bulunur, onun latest.json'ı kabukta
 * (src-tauri) aynı açık anahtarla denetlenir. Kabuk yalnızca kare'nin sürüm etiketlerini kabul
 * eder; güncelleme adresini arayüz değil kabuk kurar (ADR 0070).
 */
async function checkBetaInstallable(current: string): Promise<InstallableUpdate | null> {
  const release = await channelRelease("beta");
  if (!release) throw new Error("No release found");
  if (!isNewer(release.version, current)) return null;
  const { invoke, Channel } = await import("@tauri-apps/api/core");
  const version = await invoke<string | null>("check_release_update", {
    tag: `v${release.version}`,
  });
  if (!version) return null;
  return {
    version,
    async install(onProgress) {
      const progress = new Channel<{ done: number; total: number | null }>();
      progress.onmessage = ({ done, total }) =>
        onProgress(total ? Math.min(1, done / total) : null);
      await invoke("install_release_update", { onProgress: progress });
      await restart();
    },
  };
}

async function restart(): Promise<void> {
  const { relaunch } = await import("@tauri-apps/plugin-process");
  await relaunch();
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
  } = {
    installable: () => checkInstallable(updateChannel(), current),
    release: () => channelRelease(updateChannel()),
  },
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

/** kare'nin GitHub'daki kılavuzu (İngilizce). */
export const GUIDE_URL = "https://github.com/mcertas/kare/blob/main/docs/guide/";

/** Kılavuz sayfasını yeni sekmede, masaüstünde sistemin tarayıcısında açar. */
export async function openGuidePage(page: string): Promise<void> {
  const url = GUIDE_URL + page;
  if (!isDesktopApp()) {
    window.open(url, "_blank", "noopener");
    return;
  }
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(url);
}

/** Sürüm sayfasını sistemin tarayıcısında açar (masaüstü). */
export async function openReleasePage(url: string): Promise<void> {
  if (!url.startsWith(RELEASES_URL)) return;
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(url);
}
