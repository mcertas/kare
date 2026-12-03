import { fileTooLarge } from "@kare/io";
import { translate } from "./i18n";

// Dosya boyutu sınırı (v2.23.1): dosya belleğe okunmadan önce boyutuna bakılır; aşırı büyük
// dosya sekmeyi çökertmesin. Sınır @kare/io'daki FILE_LIMITS ile aynı.

/** Dosya çok büyükse kullanıcıya gösterilecek (çevrilmiş) ileti; değilse `null`. */
export function largeFileMessage(file: { readonly size: number }): string | null {
  const message = fileTooLarge(file.size);
  return message === null ? null : translate(message);
}
