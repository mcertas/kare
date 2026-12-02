/**
 * Işık masası (v2.22): kare kare çizimde önceki ya da sonraki çizime geçiş. Kısa basış o çizime
 * gider ve orada kalır; basılı tutunca o çizim görünür, bırakınca çalışılan kareye dönülür
 * (Toon Boom ve TVPaint'teki "flip" gibi). Klavye tuşu ve zaman çizelgesi düğmesi aynı
 * denetleyiciyi kullanır.
 */

/** Bu kadar uzun basılı tutulan geçiş bırakınca geri döner, milisaniye. */
export const PEEK_HOLD_MS = 300;

export interface FlipDeps {
  frame(): number;
  setFrame(frame: number): void;
  /** Yöndeki çizimin karesi; yoksa `null`. */
  target(direction: -1 | 1): number | null;
  now?: () => number;
}

export interface Flip {
  /** Bas: o yöndeki çizime git. Gidecek çizim yoksa `false`. */
  press(direction: -1 | 1): boolean;
  /** Bırak: uzun basıldıysa başlangıç karesine dön. */
  release(): void;
  /** Basılı bir geçiş var mı? */
  held(): boolean;
}

export function createFlip({
  frame,
  setFrame,
  target,
  now = () => performance.now(),
}: FlipDeps): Flip {
  let hold: { origin: number; at: number } | null = null;
  return {
    press(direction) {
      const to = target(direction);
      if (to === null) return false;
      hold ??= { origin: frame(), at: now() };
      setFrame(to);
      return true;
    },
    release() {
      if (!hold) return;
      const { origin, at } = hold;
      hold = null;
      if (now() - at >= PEEK_HOLD_MS) setFrame(origin);
    },
    held: () => hold !== null,
  };
}
