import type { KareDocument } from "./document";

/**
 * Dokümanı değiştiren her kullanıcı eylemi bir Command'dır.
 * `apply` ve `revert` saf fonksiyondur: eski dokümanı değiştirmez, yenisini döndürür.
 */
export interface Command {
  /** İşlem geçmişinde ve "Geri al: ..." ipucunda gösterilen ad. */
  readonly label: string;
  apply(doc: KareDocument): KareDocument;
  revert(doc: KareDocument): KareDocument;
}
