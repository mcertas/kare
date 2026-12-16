// Açılır menünün ekrandaki yeri: düğmenin altına sığıyorsa aşağı, sığmıyorsa yukarı açılır;
// iki yön de yetmezse geniş tarafa açılır ve menü kendi içinde kayar. Sağ kenara taşmaz.

/** Menünün sabit konumu (pencere koordinatında, piksel) ve en büyük yüksekliği. */
export interface MenuPlacement {
  readonly top: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly direction: "down" | "up";
}

/** Menü ile düğme ve pencere kenarları arasındaki boşluk. */
const GAP = 4;
const MARGIN = 8;

export function menuPlacement(
  anchor: { readonly top: number; readonly bottom: number; readonly left: number },
  menu: { readonly width: number; readonly height: number },
  viewport: { readonly width: number; readonly height: number },
): MenuPlacement {
  const below = viewport.height - anchor.bottom - GAP - MARGIN;
  const above = anchor.top - GAP - MARGIN;
  const down = menu.height <= below || below >= above;
  const room = Math.max(0, down ? below : above);
  const height = Math.min(menu.height, room);
  const left = Math.max(MARGIN, Math.min(anchor.left, viewport.width - menu.width - MARGIN));
  return {
    top: down ? anchor.bottom + GAP : anchor.top - GAP - height,
    left,
    maxHeight: room,
    direction: down ? "down" : "up",
  };
}

/**
 * Alt menünün yeri: satırın sağında, sığmazsa solunda; aşağı taşıyorsa yukarı kayar. İki yan da
 * dar kalırsa (tablet) pencerenin içinde kalacak kadar kayar.
 */
export function submenuPlacement(
  anchor: { readonly top: number; readonly left: number; readonly right: number },
  menu: { readonly width: number; readonly height: number },
  viewport: { readonly width: number; readonly height: number },
): { readonly top: number; readonly left: number; readonly maxHeight: number } {
  const maxHeight = Math.max(0, viewport.height - 2 * MARGIN);
  const height = Math.min(menu.height, maxHeight);
  const rightFits = anchor.right + menu.width <= viewport.width - MARGIN;
  const leftFits = anchor.left - menu.width >= MARGIN;
  const wanted = rightFits || !leftFits ? anchor.right : anchor.left - menu.width;
  return {
    // Menünün iç boşluğu kadar yukarıda başlar: ilk satır üst satırla hizalı.
    top: Math.max(MARGIN, Math.min(anchor.top - GAP, viewport.height - MARGIN - height)),
    left: Math.max(MARGIN, Math.min(wanted, viewport.width - menu.width - MARGIN)),
    maxHeight,
  };
}
