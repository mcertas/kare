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
