/** Dışa aktarılacak kareler (sıralı), aralık dokümanın sınırlarına çekilmiş. */
export function exportFrames(
  duration: number,
  range?: { readonly from: number; readonly to: number } | null,
): number[] {
  const last = Math.max(0, duration - 1);
  const from = Math.max(0, Math.min(last, Math.round(range?.from ?? 0)));
  const to = Math.max(from, Math.min(last, Math.round(range?.to ?? last)));
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}
