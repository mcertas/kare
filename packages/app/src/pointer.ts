import { vec2, type Vec2 } from "@kare/geometry";
import { screenToWorld, type Viewport } from "@kare/render";
import type { EditorPointerEvent, PointerKind } from "@kare/tools";

// Tarayıcının işaretçi olayından editörün olayına (v2.9: kalem). Tarayıcıdan bağımsız alanlarla
// çalışır; böylece hem gerçek olaylar hem testteki düz nesneler çevrilebilir.

/** Olayın kullanılan alanları (PointerEvent'in bir alt kümesi). */
export interface PointerLike {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerType: string;
  readonly pressure: number;
  readonly tiltX?: number;
  readonly tiltY?: number;
  /** Kalemin kâğıtla açısı, radyan (π/2 dik); yeni tarayıcılarda. */
  readonly altitudeAngle?: number;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

/**
 * Kalemi tutarken doğal eğim (dikeyden derece): bunun altı "dik" sayılır, yazarken çizgi
 * kalınlaşmasın. Kalem bu kadar daha yatınca yatıklık 1 olur.
 */
const NATURAL_TILT_DEG = 40;
const FULL_TILT_RANGE_DEG = 40;

/** Kalemin dikeyden sapması, derece; bilinmiyorsa `null`. */
function tiltDegrees(e: PointerLike): number | null {
  if (typeof e.altitudeAngle === "number" && Number.isFinite(e.altitudeAngle)) {
    return 90 - (e.altitudeAngle * 180) / Math.PI;
  }
  if (typeof e.tiltX !== "number" || typeof e.tiltY !== "number") return null;
  const tx = Math.tan((e.tiltX * Math.PI) / 180);
  const ty = Math.tan((e.tiltY * Math.PI) / 180);
  return (Math.atan(Math.hypot(tx, ty)) * 180) / Math.PI;
}

/** Kalemin yatıklığı: 0 dik (doğal tutuş dahil), 1 kâğıda yatık. Kalem değilse `undefined`. */
export function penTilt(e: PointerLike): number | undefined {
  if (e.pointerType !== "pen") return undefined;
  const degrees = tiltDegrees(e);
  if (degrees === null) return undefined;
  return Math.min(1, Math.max(0, (degrees - NATURAL_TILT_DEG) / FULL_TILT_RANGE_DEG));
}

const KINDS: readonly PointerKind[] = ["mouse", "pen", "touch"];

/** Tuvale göre (`rect` sol üst köşe) ekran olayını editör olayına çevirir. */
export function toEditorEvent(
  e: PointerLike,
  rect: { readonly left: number; readonly top: number },
  viewport: Viewport,
  predicted: readonly PointerLike[] = [],
): EditorPointerEvent {
  const world = (p: PointerLike): Vec2 =>
    screenToWorld(viewport, vec2(p.clientX - rect.left, p.clientY - rect.top));
  const tilt = penTilt(e);
  const kind = KINDS.find((k) => k === e.pointerType);
  return {
    point: world(e),
    pixelSize: 1 / viewport.zoom,
    shiftKey: e.shiftKey,
    altKey: e.altKey,
    modKey: e.ctrlKey || e.metaKey,
    ...(kind ? { pointerType: kind } : {}),
    // Yalnızca kalemde: farenin basıncı sabittir (basılıyken 0.5) ve anlam taşımaz.
    ...(e.pointerType === "pen" ? { pressure: e.pressure } : {}),
    ...(tilt === undefined ? {} : { tilt }),
    ...(predicted.length > 0 ? { predicted: predicted.map(world) } : {}),
  };
}

/** Tarayıcının bu olayda biriktirdiği ara olaylar (son olay hariç); desteklenmiyorsa boş. */
export function coalescedBefore(e: PointerEvent): PointerEvent[] {
  if (typeof e.getCoalescedEvents !== "function") return [];
  const all = e.getCoalescedEvents();
  return all.length > 1 ? all.slice(0, -1) : [];
}

/** Tarayıcının tahmin ettiği sonraki olaylar; desteklenmiyorsa boş. */
export function predictedAfter(e: PointerEvent): PointerEvent[] {
  return typeof e.getPredictedEvents === "function" ? e.getPredictedEvents() : [];
}

/**
 * Bir basışın tuvalde ne yapacağı (v2.9 2. bölüm):
 * - `tool`: etkin araç çalışır.
 * - `eraser`: kalemin silgi ucu; araç basış boyunca silgiye geçer.
 * - `pan`: tuval kaydırılır (farenin orta tuşu, kalemin yan düğmesi).
 * - `gesture` (v2.10): dokunma hareketi (kaydır, yakınlaştır, dokunuşla geri al). Kalem
 *   kullanıldıktan sonra her dokunuş harekettir, çizmez (avuç içi reddi); kalem yokken tek
 *   parmak çizer, ikinci parmak değince harekete dönülür.
 * - `ignore`: yok sayılır.
 */
export type PointerRole = "tool" | "eraser" | "pan" | "gesture" | "ignore";

/** `button`: basılan tuş (0 sol/uç, 1 orta, 2 sağ/yan düğme, 5 silgi); `buttons`: basılı olanlar. */
export function pointerRole(
  e: { readonly pointerType: string; readonly button: number; readonly buttons: number },
  penSeen: boolean,
): PointerRole {
  if (e.button === 1) return "pan";
  if (e.pointerType === "pen") {
    // Silgi ucu: tuş 5 ya da basılı tuşlarda 32 (Pointer Events "eraser button").
    if (e.button === 5 || (e.buttons & 32) !== 0) return "eraser";
    if (e.button === 2) return "pan";
    return e.button === 0 ? "tool" : "ignore";
  }
  if (e.pointerType === "touch" && penSeen) return "gesture";
  return e.button === 0 ? "tool" : "ignore";
}

/** Silgi ucunun kullanacağı araç: raster katmanda Raster Eraser, değilse Erase. */
export function eraserTool(activeLayerType: string | undefined): string {
  return activeLayerType === "raster" ? "raster-eraser" : "erase";
}
