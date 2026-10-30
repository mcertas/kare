import { customAlphabet } from "nanoid";

/**
 * Kalıcı nesne kimliği. Önek nesnenin türünü belirtir (`doc`, `lyr`, `ch`, `tx` ...).
 * Nesneler birbirine dizi indeksiyle değil, her zaman bu kimlikle referans verir.
 */
export type Id = string;

const generate = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 12);

export function createId(prefix: string): Id {
  return `${prefix}_${generate()}`;
}
