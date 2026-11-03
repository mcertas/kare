/** 0–1 arası ilerlemeyi 0–1 arası değere eşleyen geçiş eğrisi. */
export type Easing = (t: number) => number;

export interface Interpolation {
  readonly id: string;
  /** Arayüzde gösterilen ad. */
  readonly label: string;
  readonly easing: Easing;
}

const registry = new Map<string, Interpolation>();

/**
 * Yeni geçiş türü ekler. Çekirdeğe dokunmadan genişletme noktasıdır (ör. v0.10'daki
 * "zıplama", "esneme" veya bezier eğrileri).
 */
export function registerInterpolation(interpolation: Interpolation): void {
  if (registry.has(interpolation.id)) {
    throw new Error(`Interpolation already registered: ${interpolation.id}`);
  }
  registry.set(interpolation.id, interpolation);
}

/** Bilinmeyen kimlik (ör. ileride eklenmiş bir türle kaydedilmiş dosya) doğrusal sayılır. */
export function getInterpolation(id: string): Interpolation {
  return registry.get(id) ?? LINEAR;
}

export function listInterpolations(): readonly Interpolation[] {
  return [...registry.values()];
}

const LINEAR: Interpolation = { id: "linear", label: "Linear", easing: (t) => t };

registerInterpolation(LINEAR);
registerInterpolation({
  id: "ease",
  label: "Ease in-out",
  easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
});
registerInterpolation({ id: "ease-in", label: "Ease in", easing: (t) => t * t * t });
registerInterpolation({ id: "ease-out", label: "Ease out", easing: (t) => 1 - (1 - t) ** 3 });
/** Ara değer yok: bir sonraki anahtara kadar değer sabit kalır. */
registerInterpolation({ id: "step", label: "Step", easing: () => 0 });

export const DEFAULT_INTERPOLATION = "linear";
