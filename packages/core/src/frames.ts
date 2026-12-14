// Kare aralığı (v2.27, ADR 0082): Moho'daki gibi 0. kare kurulum karesidir; animasyon
// 1. kareden `meta.duration`'a (Moho'daki "end frame") kadardır. Oynatma ve dışa aktarma
// 0. kareyi atlar; düzenleyici 0. kareye gidebilir (kemik kurulum pozu).

/** Kurulum karesi: oynatılmaz, dışa aktarılmaz. */
export const SETUP_FRAME = 0;
/** Animasyonun ilk karesi. */
export const FIRST_FRAME = 1;

/** Animasyonun son karesi (en az 1). */
export function lastFrame(meta: { readonly duration: number }): number {
  return Math.max(FIRST_FRAME, Math.round(meta.duration));
}

/** Oynatılan ve dışa aktarılan kare sayısı (1..süre). */
export function playedFrameCount(meta: { readonly duration: number }): number {
  return lastFrame(meta) - FIRST_FRAME + 1;
}

/** Düzenleyicide gidilebilecek kare: 0..süre arasına çekilir. */
export function clampFrame(meta: { readonly duration: number }, frame: number): number {
  return Math.min(lastFrame(meta), Math.max(SETUP_FRAME, Math.round(frame)));
}
