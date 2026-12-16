/** Uzun basma süresi (milisaniye) ve parmağın kıpırdayabileceği uzaklık (piksel). */
export const LONG_PRESS_MS = 550;
const MOVE_PX = 10;

/** Uzun basmanın kendi anlamı olan ya da tarayıcının menüsü kalması gereken yerler. */
const IGNORED = "input, textarea, select, [contenteditable=true], .context-menu";

/**
 * Dokunmatikte uzun basma = sağ tık (ADR 0083). iPad Safari uzun basınca `contextmenu` olayı
 * üretmez; Android üretir. Tek parmak kıpırdamadan beklerse olay burada üretilir; tarayıcı
 * kendisi üretirse ikincisi gönderilmez. Dönen işlev dinleyicileri kaldırır.
 */
export function createLongPress(root: Window): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let start: { id: number; x: number; y: number; target: Element } | null = null;

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    start = null;
  };
  const down = (e: PointerEvent) => {
    // İkinci parmak (yakınlaştırma) uzun basmayı bozar.
    const busy = start !== null;
    cancel();
    if (busy || e.pointerType !== "touch" || !(e.target instanceof Element)) return;
    if (e.target.closest(IGNORED)) return;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target };
    timer = setTimeout(() => {
      const press = start;
      cancel();
      if (!press?.target.isConnected) return;
      press.target.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: press.x,
          clientY: press.y,
          button: 2,
        }),
      );
    }, LONG_PRESS_MS);
  };
  const move = (e: PointerEvent) => {
    if (start?.id === e.pointerId && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_PX)
      cancel();
  };
  const up = (e: PointerEvent) => {
    if (start?.id === e.pointerId) cancel();
  };
  // Yakalama evresinde: tuval olayları durdursa da görülür.
  root.addEventListener("pointerdown", down, true);
  root.addEventListener("pointermove", move, true);
  root.addEventListener("pointerup", up, true);
  root.addEventListener("pointercancel", up, true);
  root.addEventListener("contextmenu", cancel, true);
  return () => {
    cancel();
    root.removeEventListener("pointerdown", down, true);
    root.removeEventListener("pointermove", move, true);
    root.removeEventListener("pointerup", up, true);
    root.removeEventListener("pointercancel", up, true);
    root.removeEventListener("contextmenu", cancel, true);
  };
}
