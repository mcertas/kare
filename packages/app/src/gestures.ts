import type { Vec2 } from "@kare/geometry";

// Dokunma hareketleri (v2.10). Parmakların ekran konumlarından (tuvale göre CSS pikseli) görünüm
// değişikliği ve dokunuşlar çıkarılır; tarayıcıdan bağımsızdır, testte düz sayılarla sürülür.
//
// - İki (ya da daha çok) parmakla sürükleme kaydırır, açıp kapamak yakınlaştırır (ilk iki parmak).
// - İki parmağı çevirmek görünümü döndürür (v2.11); yakınlaştırırken kazara dönmesin diye
//   parmaklar `ROTATE_START` kadar dönünce başlar.
// - `panWithOneFinger` açıkken (kalem görüldükten sonra parmaklar çizmez) tek parmak da kaydırır.
// - Kısa ve kıpırdamadan biten bir dokunuş, en çok kaç parmakla yapıldıysa o sayıyı bildirir:
//   2 parmak geri al, 3 parmak yinele (çağıran karar verir).

/** Dokunuş sayılması için parmakların en çok bu kadar kıpırdayabileceği mesafe, CSS pikseli. */
export const TAP_SLOP_PX = 12;
/** Dokunuşun en uzun süresi, ms. */
export const TAP_MAX_MS = 350;
/** Döndürmenin başlaması için iki parmağın birlikte dönmesi gereken açı, radyan (10°). */
export const ROTATE_START = (10 * Math.PI) / 180;

/**
 * Görünüme uygulanacak değişiklik: önce `pan` kadar kaydır, sonra `center` çevresinde `zoom`
 * kat yakınlaştır ve `rotate` radyan döndür (ekranda saat yönü pozitif).
 */
export interface ViewChange {
  readonly pan: Vec2;
  readonly zoom: number;
  readonly rotate: number;
  readonly center: Vec2;
}

/** İki açı arasındaki en kısa fark, (-π, π]. */
function angleDelta(from: number, to: number): number {
  let d = (to - from) % (2 * Math.PI);
  if (d <= -Math.PI) d += 2 * Math.PI;
  if (d > Math.PI) d -= 2 * Math.PI;
  return d;
}

interface Finger {
  readonly start: Vec2;
  current: Vec2;
}

export function createGestureTracker(options: { panWithOneFinger: () => boolean }) {
  const fingers = new Map<number, Finger>();
  let startTime = 0;
  let most = 0;
  let moved = false;
  /** Bu harekette parmakların toplam dönüşü ve döndürmenin başlayıp başlamadığı. */
  let twist = 0;
  let rotating = false;

  /** İlk iki parmağın ortası ve aralarındaki uzaklık (tek parmakta uzaklık 0). */
  const shape = (pick: (f: Finger) => Vec2) => {
    const [a, b] = [...fingers.values()];
    if (!a) return null;
    const pa = pick(a);
    if (!b) return { center: pa, distance: 0, angle: null };
    const pb = pick(b);
    return {
      center: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 },
      distance: Math.hypot(pb.x - pa.x, pb.y - pa.y),
      angle: Math.atan2(pb.y - pa.y, pb.x - pa.x),
    };
  };

  return {
    /** Kaç parmak dokunuyor. */
    count: () => fingers.size,

    down(id: number, p: Vec2, time: number) {
      if (fingers.size === 0) {
        startTime = time;
        most = 0;
        moved = false;
        twist = 0;
        rotating = false;
      }
      fingers.set(id, { start: p, current: p });
      most = Math.max(most, fingers.size);
    },

    /** Parmak kıpırdadı; görünüm değişmesi gerekiyorsa değişikliği döndürür. */
    move(id: number, p: Vec2): ViewChange | null {
      const finger = fingers.get(id);
      if (!finger) return null;
      const before = shape((f) => f.current);
      finger.current = p;
      if (Math.hypot(p.x - finger.start.x, p.y - finger.start.y) > TAP_SLOP_PX) moved = true;
      const after = shape((f) => f.current);
      if (!before || !after) return null;
      if (fingers.size === 1 && !options.panWithOneFinger()) return null;
      const zoom = before.distance > 0 && after.distance > 0 ? after.distance / before.distance : 1;
      let rotate = 0;
      if (before.angle !== null && after.angle !== null) {
        const delta = angleDelta(before.angle, after.angle);
        twist += delta;
        if (rotating) rotate = delta;
        else if (Math.abs(twist) >= ROTATE_START) rotating = true;
      }
      return {
        pan: { x: after.center.x - before.center.x, y: after.center.y - before.center.y },
        zoom,
        rotate,
        center: after.center,
      };
    },

    /**
     * Parmak kalktı. Son parmak da kalktığında hareket kısa ve kıpırdamadan bittiyse, kullanılan
     * en çok parmak sayısını döndürür (dokunuş); değilse `null`.
     */
    up(id: number, time: number): number | null {
      if (!fingers.delete(id) || fingers.size > 0) return null;
      const tapped = !moved && time - startTime <= TAP_MAX_MS;
      return tapped ? most : null;
    },

    /** Tarayıcı hareketi kesti (ör. sistem hareketi): dokunuş sayılmaz. */
    cancel(id: number) {
      fingers.delete(id);
      moved = true;
    },
  };
}

export type GestureTracker = ReturnType<typeof createGestureTracker>;
