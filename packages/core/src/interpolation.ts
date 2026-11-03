/**
 * 0–1 arası ilerlemeyi değere eşleyen geçiş eğrisi: 0'da 0, 1'de 1. Arada 0–1 dışına
 * çıkabilir (esneme, geri çekilme). `params` anahtarın kendi ayarlarıdır (ör. Bézier kolları);
 * anahtarda yoksa geçişin varsayılanları verilir.
 */
export type Easing = (t: number, params: readonly number[]) => number;

/** Geçişin ayarlanabilir bir parametresi (arayüz ve doğrulama için). */
export interface InterpolationParam {
  readonly label: string;
  readonly min: number;
  readonly max: number;
}

export interface Interpolation {
  readonly id: string;
  /** Arayüzde gösterilen ad. */
  readonly label: string;
  readonly easing: Easing;
  /** Anahtarda `params` yoksa kullanılan değerler. */
  readonly defaultParams?: readonly number[];
  /** Parametrelerin adları ve sınırları (`defaultParams` ile aynı sırada). */
  readonly params?: readonly InterpolationParam[];
}

const registry = new Map<string, Interpolation>();

/**
 * Yeni geçiş türü ekler. Çekirdeğe dokunmadan genişletme noktasıdır: kayıtlı her tür
 * anahtarlarda, zaman çizelgesinde ve eğri editöründe kendiliğinden kullanılabilir.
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

/** Anahtarın geçişiyle `t` ilerlemesindeki karışım oranı. */
export function ease(id: string, t: number, params?: readonly number[]): number {
  const interpolation = getInterpolation(id);
  return interpolation.easing(t, params ?? interpolation.defaultParams ?? []);
}

const LINEAR: Interpolation = { id: "linear", label: "Linear", easing: (t) => t };

/**
 * CSS `cubic-bezier(x1, y1, x2, y2)` eğrisi: (0,0)–(1,1) arasında iki kontrol noktası. Önce
 * x(s) = t çözülür (x tekdüze arttığı için Newton, gerekirse ikiye bölme), sonra y(s) döner.
 */
export function cubicBezierEasing(t: number, [x1 = 0, y1 = 0, x2 = 1, y2 = 1]: readonly number[]) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // Kontrol noktalarının x'i 0–1 dışındaysa eğri geriye döner; sınırla.
  const cx1 = Math.min(1, Math.max(0, x1));
  const cx2 = Math.min(1, Math.max(0, x2));
  const curve = (a: number, b: number, s: number) =>
    3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  const slope = (a: number, b: number, s: number) =>
    3 * a * (1 - s) ** 2 + 6 * (b - a) * s * (1 - s) + 3 * (1 - b) * s * s;
  let s = t;
  for (let i = 0; i < 8; i++) {
    const error = curve(cx1, cx2, s) - t;
    if (Math.abs(error) < 1e-7) return curve(y1, y2, s);
    const d = slope(cx1, cx2, s);
    if (Math.abs(d) < 1e-6) break;
    s = Math.min(1, Math.max(0, s - error / d));
  }
  // Newton yakınsamadıysa ikiye bölme (x tekdüze olduğu için her zaman bulur).
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    s = (lo + hi) / 2;
    if (curve(cx1, cx2, s) < t) lo = s;
    else hi = s;
  }
  return curve(y1, y2, s);
}

/** Yere düşüp sekme (Penner "ease out bounce"): sona doğru giderek küçülen sekmeler. */
function bounceEasing(t: number): number {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
}

/** Yay gibi hedefi geçip salınarak durma. `amplitude` ≥ 1 taşma, `period` salınım süresi. */
function elasticEasing(t: number, [amplitude = 1, period = 0.3]: readonly number[]): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const a = Math.max(1, amplitude);
  const p = Math.max(0.05, period);
  const s = (p / (2 * Math.PI)) * Math.asin(1 / a);
  return a * 2 ** (-10 * t) * Math.sin(((t - s) * (2 * Math.PI)) / p) + 1;
}

/** Hedefi biraz geçip geri gelme. `overshoot` taşma miktarı (1,7 ≈ %10). */
function backEasing(t: number, [overshoot = 1.70158]: readonly number[]): number {
  const c = overshoot;
  const u = t - 1;
  return 1 + (c + 1) * u ** 3 + c * u ** 2;
}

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
registerInterpolation({
  id: "bezier",
  label: "Bezier",
  easing: cubicBezierEasing,
  defaultParams: [0.42, 0, 0.58, 1],
  params: [
    { label: "Out X", min: 0, max: 1 },
    { label: "Out Y", min: -2, max: 3 },
    { label: "In X", min: 0, max: 1 },
    { label: "In Y", min: -2, max: 3 },
  ],
});
registerInterpolation({ id: "bounce", label: "Bounce", easing: bounceEasing });
registerInterpolation({
  id: "elastic",
  label: "Elastic",
  easing: elasticEasing,
  defaultParams: [1, 0.3],
  params: [
    { label: "Amplitude", min: 1, max: 3 },
    { label: "Period", min: 0.05, max: 1 },
  ],
});
registerInterpolation({
  id: "back",
  label: "Back (overshoot)",
  easing: backEasing,
  defaultParams: [1.70158],
  params: [{ label: "Overshoot", min: 0, max: 5 }],
});

export const DEFAULT_INTERPOLATION = "linear";
