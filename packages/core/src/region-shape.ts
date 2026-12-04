// Alan biçimi ölçüleri (v2.25): otomatik renklendirmede dönen ya da büyüyüp küçülen parçaların
// eşlenmesi. Bir alan, noktalarının (hücre ya da piksel merkezleri) ikinci dereceden
// momentleriyle özetlenir: alan, ağırlık merkezi, dönmeden ve ölçekten bağımsız "yayılma"
// (dağılımın alana oranı) ve "uzunluk" (0 daire, 1'e yakın ince uzun). Yeni çizimin bir alanı,
// örtüşme zayıf kaldığında önceki çizimin boyalı alanlarından en benzeriyle eşlenir. Saf.

export interface RegionShape {
  readonly area: number;
  readonly cx: number;
  readonly cy: number;
  /** (σxx + σyy) / alan: daire 1/2π, uzadıkça büyür. Ölçekten ve dönmeden bağımsız. */
  readonly spread: number;
  /** √((σxx − σyy)² + 4σxy²) / (σxx + σyy): 0 daire/kare, 1'e yakın ince uzun. */
  readonly stretch: number;
}

/** Nokta momentlerinin toplamı. */
export class MomentSum {
  n = 0;
  private sx = 0;
  private sy = 0;
  private sxx = 0;
  private syy = 0;
  private sxy = 0;

  add(x: number, y: number): void {
    this.n++;
    this.sx += x;
    this.sy += y;
    this.sxx += x * x;
    this.syy += y * y;
    this.sxy += x * y;
  }

  /** Biçim; `unit` bir noktanın temsil ettiği alan. Üç noktadan azsa `null`. */
  shape(unit: number): RegionShape | null {
    const { n } = this;
    if (n < 3) return null;
    const cx = this.sx / n;
    const cy = this.sy / n;
    // Hücreler noktadır; her hücrenin kendi yayılması (kenar²/12) eklenir (küçük alanlar için).
    const own = unit / 6;
    const vxx = this.sxx / n - cx * cx + own / 2;
    const vyy = this.syy / n - cy * cy + own / 2;
    const vxy = this.sxy / n - cx * cy;
    const area = n * unit;
    const trace = vxx + vyy;
    return {
      area,
      cx,
      cy,
      spread: trace / area,
      stretch: trace > 0 ? Math.sqrt((vxx - vyy) ** 2 + 4 * vxy * vxy) / trace : 0,
    };
  }
}

/** Örtüşme bu orandan güçlüyse biçim eşlemesine bakılmaz. */
export const STRONG_COVERAGE = 0.5;
/** Biçim eşlemesinin kabul edildiği en yüksek maliyet. */
const MAX_COST = 1.2;
/** En iyi aday ikinciden en az bu oranda iyi olmalı (yoksa belirsiz). */
const CLEAR_MARGIN = 0.75;

/**
 * İki alanın farkı: alan oranı (log), merkezler arası uzaklık (çizimin köşegenine göre,
 * kaynağın merkezi `shift` kadar kaydırılmış) ve biçim (yayılma oranı ile uzunluk farkı).
 * Dönme ve ölçek biçimi değiştirmez; yalnızca alan ve konum farkı olarak ölçülür.
 */
export function shapeCost(
  target: RegionShape,
  source: RegionShape,
  diagonal: number,
  shift: { x: number; y: number } = { x: 0, y: 0 },
): number {
  const size = Math.abs(Math.log(target.area / source.area));
  const distance =
    Math.hypot(target.cx - source.cx - shift.x, target.cy - source.cy - shift.y) /
    Math.max(diagonal, 1e-9);
  const form =
    Math.abs(Math.log(target.spread / source.spread)) + Math.abs(target.stretch - source.stretch);
  return 0.5 * size + 1.5 * distance + 2 * form;
}

/**
 * Hedef alana biçimce en benzeyen kaynak (renkli alanlar). Belirgin değilse — en iyi aday
 * eşikten pahalı ya da başka renkli ikinci aday ona çok yakın — `null`.
 */
export function matchByShape<K>(
  target: RegionShape,
  sources: readonly { readonly shape: RegionShape; readonly key: K }[],
  diagonal: number,
  shift?: { x: number; y: number },
): K | null {
  let best: { cost: number; key: K } | null = null;
  let second = Infinity;
  for (const s of sources) {
    const cost = shapeCost(target, s.shape, diagonal, shift);
    if (!best || cost < best.cost) {
      if (best && best.key !== s.key) second = Math.min(second, best.cost);
      best = { cost, key: s.key };
    } else if (s.key !== best.key) {
      second = Math.min(second, cost);
    }
  }
  if (!best || best.cost > MAX_COST) return null;
  return best.cost <= second * CLEAR_MARGIN ? best.key : null;
}
