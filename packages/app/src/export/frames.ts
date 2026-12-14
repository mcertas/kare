import { FIRST_FRAME, SETUP_FRAME } from "@kare/core";

/**
 * Dışa aktarılacak kareler: varsayılan 1..süre (Moho gibi 0. kurulum karesi dışarıda, v2.27);
 * aralık verilirse onun içindeki kareler (aralık 0'ı kapsayabilir). `duration` son karedir.
 */
export function exportFrames(
  duration: number,
  range?: { readonly from: number; readonly to: number } | null,
): number[] {
  const last = Math.max(FIRST_FRAME, Math.round(duration));
  const from = Math.max(SETUP_FRAME, Math.min(last, Math.round(range?.from ?? FIRST_FRAME)));
  const to = Math.max(from, Math.min(last, Math.round(range?.to ?? last)));
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}
