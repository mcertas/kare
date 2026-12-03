import type { KareDocument } from "@kare/core";
import { fileTooLarge, openProject, serializeJson, writeKare, type OpenResult } from "@kare/io";
import { t } from "./i18n";

// Dosya seçme ve kaydetme. Chrome/Edge'de File System Access API ile aynı dosyanın üzerine
// kaydedilebilir (Ctrl+S); diğer tarayıcılarda dosya seçici ve indirme kullanılır.

interface PickerType {
  description: string;
  accept: Record<string, string[]>;
}

interface FileSystemApi {
  showOpenFilePicker(options: {
    types: PickerType[];
    multiple?: boolean;
  }): Promise<FileSystemFileHandle[]>;
  showSaveFilePicker(options: {
    types: PickerType[];
    suggestedName: string;
  }): Promise<FileSystemFileHandle>;
}

const KARE_TYPE: PickerType = {
  description: t("kare project"),
  accept: { "application/zip": [".kare"] },
};
const JSON_TYPE: PickerType = {
  description: t("kare project (JSON)"),
  accept: { "application/json": [".json"] },
};

function fileSystemApi(): FileSystemApi | null {
  return "showSaveFilePicker" in window ? (window as unknown as FileSystemApi) : null;
}

/** Dosya erişiminin izin sorguları (Chrome/Edge); standart tip tanımlarında henüz yok. */
interface PermissionHandle {
  queryPermission?(options: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission?(options: { mode: "readwrite" }): Promise<PermissionState>;
}

/**
 * Dosyaya yazma izni var mı? Sayfa yenilendikten sonra izin yeniden istenir (tarayıcı küçük bir
 * soru gösterir); verilmezse `false` ve Save dosya seçme penceresini açar.
 */
async function canWrite(handle: FileSystemFileHandle): Promise<boolean> {
  const h = handle as unknown as PermissionHandle;
  try {
    if (!h.queryPermission || (await h.queryPermission({ mode: "readwrite" })) === "granted") {
      return true;
    }
    return (await h.requestPermission?.({ mode: "readwrite" })) === "granted";
  } catch {
    return false;
  }
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export type ProjectFormat = "kare" | "json";

export interface ProjectFile {
  /** Gösterilen dosya adı (uzantılı). */
  readonly name: string;
  readonly format: ProjectFormat;
  /** Yalnızca File System Access API varsa; Ctrl+S aynı dosyaya yazar. */
  readonly handle: FileSystemFileHandle | null;
}

function formatOf(name: string): ProjectFormat {
  return name.toLowerCase().endsWith(".json") ? "json" : "kare";
}

function encode(doc: KareDocument, format: ProjectFormat): Blob {
  return format === "json"
    ? new Blob([serializeJson(doc)], { type: "application/json" })
    : new Blob([writeKare(doc)], { type: "application/zip" });
}

/** Tarayıcının indirme mekanizmasıyla dosya verir. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // İndirme başladıktan sonra serbest bırak.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function pickWithInput(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".kare,.json,application/json,application/zip";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

export async function readProjectFile(file: File): Promise<OpenResult> {
  // Çok büyük dosya belleğe okunmadan reddedilir (v2.23.1).
  const large = fileTooLarge(file.size);
  if (large) return { ok: false, error: large };
  return openProject(new Uint8Array(await file.arrayBuffer()));
}

/** Var olan bir dosya tanıtıcısından açar (ör. yüklü uygulamada dosyaya çift tıklama). */
export async function openFromHandle(
  handle: FileSystemFileHandle,
): Promise<{ result: OpenResult; file: ProjectFile }> {
  const file = await handle.getFile();
  const result = await readProjectFile(file);
  return { result, file: { name: file.name, format: formatOf(file.name), handle } };
}

interface LaunchParams {
  readonly files: readonly FileSystemHandle[];
}

interface LaunchQueue {
  setConsumer(consumer: (params: LaunchParams) => void): void;
}

/** Çift tıklanan dosyayı okuyup açan iş; `openWith`'e verilir. */
export type LaunchOpen = () => Promise<{ result: OpenResult; file: ProjectFile }>;

/** Masaüstü uygulamasında mı (Tauri, v2.21)? */
export const isDesktopApp = () => "__TAURI_INTERNALS__" in window;

/**
 * Masaüstü uygulaması bir `.kare` dosyasıyla açıldıysa (v2.21.2) o dosyayı okuyan iş; yoksa
 * `null`. Dosyayı kabuk okur (yalnızca açılışta verilen dosyayı, bir kez). Bu yolla açılan
 * dosyanın tanıtıcısı yoktur: Save yeri sorar.
 */
async function desktopLaunchFile(): Promise<LaunchOpen | null> {
  const { invoke } = await import("@tauri-apps/api/core");
  const name = await invoke<string | null>("launch_file_name");
  if (!name) return null;
  return async () => {
    const bytes = await invoke<ArrayBuffer>("read_launch_file");
    const result = openProject(new Uint8Array(bytes));
    return { result, file: { name, format: formatOf(name), handle: null } };
  };
}

/**
 * Uygulama bir `.kare` dosyasıyla açıldığında (çift tıklama, "Birlikte aç") onu açtırır: yüklü
 * web uygulamasında tarayıcının launch kuyruğundan, masaüstü uygulamasında kabuktan (macOS'ta
 * uygulama açıkken çift tıklanan dosya da). Desteklenmiyorsa hiçbir şey yapmaz.
 */
export function onLaunchFiles(open: (load: LaunchOpen) => void): void {
  if (isDesktopApp()) {
    const check = () =>
      void desktopLaunchFile().then(
        (load) => load && open(load),
        () => undefined,
      );
    check();
    void import("@tauri-apps/api/event").then(({ listen }) => listen("launch-file", check));
    return;
  }
  const queue = (window as unknown as { launchQueue?: LaunchQueue }).launchQueue;
  queue?.setConsumer(({ files }) => {
    const handle = files.find((f): f is FileSystemFileHandle => f.kind === "file");
    if (handle) open(() => openFromHandle(handle));
  });
}

/** Dosya seçtirir ve açar. Kullanıcı vazgeçerse `null`. */
export async function openProjectFile(): Promise<{ result: OpenResult; file: ProjectFile } | null> {
  const api = fileSystemApi();
  let file: File | null;
  let handle: FileSystemFileHandle | null = null;
  if (api) {
    try {
      [handle = null] = await api.showOpenFilePicker({ types: [KARE_TYPE, JSON_TYPE] });
    } catch (error) {
      if (isAbort(error)) return null;
      throw error;
    }
    file = handle ? await handle.getFile() : null;
  } else {
    file = await pickWithInput();
  }
  if (!file) return null;
  const result = await readProjectFile(file);
  return { result, file: { name: file.name, format: formatOf(file.name), handle } };
}

/**
 * Kaydeder. `target` varsa (ve yazılabilir bir dosya ise) aynı dosyanın üzerine yazar; yoksa
 * kayıt yeri sorar ya da indirir. `current` açık projenin dosyasıdır: Save As'te önerilen ad ve
 * tür onunkidir. Kullanıcı vazgeçerse `null`. Dönen dosyanın `handle`'ı yoksa dosya indirildi.
 */
export async function saveProjectFile(
  doc: KareDocument,
  target: ProjectFile | null,
  current: ProjectFile | null = target,
): Promise<ProjectFile | null> {
  const api = fileSystemApi();
  if (target?.handle && (await canWrite(target.handle))) {
    const writable = await target.handle.createWritable();
    await writable.write(encode(doc, target.format));
    await writable.close();
    return target;
  }

  const baseName = (doc.meta.name.trim() || "Untitled").replace(/[\\/:*?"<>|]/g, "_");
  const json = current?.format === "json";
  const suggestedName = current?.name ?? `${baseName}.kare`;
  if (api) {
    let handle: FileSystemFileHandle;
    try {
      handle = await api.showSaveFilePicker({
        // Açık dosyanın türü önce gelir: JSON projesi JSON olarak kalsın.
        types: json ? [JSON_TYPE, KARE_TYPE] : [KARE_TYPE, JSON_TYPE],
        suggestedName,
      });
    } catch (error) {
      if (isAbort(error)) return null;
      throw error;
    }
    const file: ProjectFile = { name: handle.name, format: formatOf(handle.name), handle };
    return saveProjectFile(doc, file);
  }

  const format: ProjectFormat = json ? "json" : "kare";
  downloadBlob(encode(doc, format), suggestedName);
  return { name: suggestedName, format, handle: null };
}
