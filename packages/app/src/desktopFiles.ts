import { fileTooLarge } from "@kare/io";

// Masaüstü uygulamasında (Tauri) yerel dosya pencereleri ve dosya okuma/yazma (v2.24). macOS ve
// Linux'un web görünümlerinde tarayıcının dosya API'si (showSaveFilePicker) yoktur; indirme de
// güvenilir değildir. Bu yüzden masaüstünde her işletim sisteminde yerel pencere kullanılır.
// Diyalogda seçilen yol Tauri'nin dosya erişim kapsamına kendiliğinden eklenir: sayfa yalnızca
// kullanıcının seçtiği dosyaları okuyup yazabilir. Eklentiler yalnızca masaüstünde yüklenir.

/** Diyalog süzgeci: görünen ad ve uzantılar (noktasız). */
export interface FileFilter {
  readonly name: string;
  readonly extensions: readonly string[];
}

/** Yolun dosya adı (her iki ayırıcıyla). */
export function fileNameOf(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

/** Açma penceresi; vazgeçilirse `null`. */
export async function pickOpenPath(filters: readonly FileFilter[]): Promise<string | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const picked = await open({
    multiple: false,
    directory: false,
    filters: filters.map((f) => ({ name: f.name, extensions: [...f.extensions] })),
  });
  return typeof picked === "string" ? picked : null;
}

/** Kaydetme penceresi; vazgeçilirse `null`. Uzantı yazılmadıysa ilk süzgecinki eklenir. */
export async function pickSavePath(
  suggestedName: string,
  filters: readonly FileFilter[],
): Promise<string | null> {
  const { save } = await import("@tauri-apps/plugin-dialog");
  const path = await save({
    defaultPath: suggestedName,
    filters: filters.map((f) => ({ name: f.name, extensions: [...f.extensions] })),
  });
  if (!path) return null;
  const extension = filters[0]?.extensions[0];
  return extension && !/\.[^\\/.]+$/.test(fileNameOf(path)) ? `${path}.${extension}` : path;
}

/** Dosyayı okur; çok büyükse okumadan hata verir (v2.24 boyut sınırı). */
export async function readPath(path: string): Promise<Uint8Array> {
  const { readFile, stat } = await import("@tauri-apps/plugin-fs");
  const info = await stat(path);
  const large = fileTooLarge(info.size);
  if (large) throw new Error(large);
  return readFile(path);
}

export async function writePath(path: string, data: Uint8Array): Promise<void> {
  const { writeFile } = await import("@tauri-apps/plugin-fs");
  await writeFile(path, data);
}
