import { defaultPerspective, horizonDirection, type PerspectiveGuide } from "@kare/core";
import { add, distance, scale, sub, type Vec2 } from "@kare/geometry";
import type { Tool, ToolPointerEvent } from "../tool";

/** Kaçış noktası ve ufuk tutma payı, ekran pikseli. */
const GRAB_PX = 10;

/** Tutulan parça: kaçış noktasının sırası ya da ufuk (-1). */
type Part = number;

interface Drag {
  readonly part: Part;
  readonly start: Vec2;
  readonly base: PerspectiveGuide;
  readonly transaction: string;
}

/** `p` noktasının `guide` üzerindeki tutulabilir parçası (en yakın kaçış noktası, sonra ufuk). */
export function perspectivePartAt(
  guide: PerspectiveGuide,
  p: Vec2,
  pixelSize: number,
): Part | null {
  const grab = GRAB_PX * pixelSize;
  let best: Part | null = null;
  let bestDistance = grab;
  guide.vanishing.slice(0, guide.kind).forEach((vp, i) => {
    const d = distance(vp, p);
    if (d <= bestDistance) {
      bestDistance = d;
      best = i;
    }
  });
  if (best !== null) return best;
  const dir = horizonDirection(guide);
  const rel = sub(p, guide.vanishing[0]);
  const off = Math.abs(rel.x * dir.y - rel.y * dir.x);
  return off <= grab ? -1 : null;
}

/** Sürüklemenin kılavuza etkisi. */
export function dragPerspective(base: PerspectiveGuide, part: Part, delta: Vec2): PerspectiveGuide {
  const [a, b, c] = base.vanishing;
  if (part === -1) {
    // Ufuk kendi doğrultusuna dik kayar; yandaki iki nokta onunla gider, üçüncü yerinde kalır.
    const h = horizonDirection(base);
    const normal = { x: -h.y, y: h.x };
    const shift = scale(normal, delta.x * normal.x + delta.y * normal.y);
    return {
      ...base,
      vanishing: [add(a, shift), base.kind === 1 ? b : add(b, shift), c],
    };
  }
  const moved = base.vanishing.map((v, i) => (i === part ? add(v, delta) : v));
  return { ...base, vanishing: [moved[0] ?? a, moved[1] ?? b, moved[2] ?? c] };
}

/**
 * Perspektif kılavuzu (v2.26, ADR 0077): kaçış noktalarını ve ufku sürükleyerek yerleştirir.
 * Kılavuz yoksa tıklanan yerde tek kaçış noktalı kılavuz oluşur. Türü (1, 2, 3 nokta) seçenek
 * çubuğundan seçilir. Kılavuz sahneye kaydedilir; yalnızca editörde görünür.
 */
export function createPerspectiveTool(): Tool {
  let drag: Drag | null = null;
  let hot: Part | null = null;

  return {
    id: "perspective",
    label: "Perspective",
    shortcut: "9",
    cursor: "crosshair",
    showsPoints: false,
    editsPerspective: true,
    hint: "Drag a vanishing point or the horizon to place the perspective guide; click to add a guide if there is none. Choose 1, 2 or 3 points in the options bar. Shift: move straight across or up and down. With View → Snap to Perspective, Pencil, Paint Brush and Raster Eraser lines follow the guide (Alt: draw freely).",

    pointerDown(e, ctx) {
      const guide = ctx.perspective();
      if (guide === undefined) {
        ctx.notify("The perspective guide belongs to the scene: leave the symbol to edit it.");
        return;
      }
      const transaction = ctx.beginTransaction();
      if (!guide) {
        const fresh = defaultPerspective(1, ctx.scene());
        const placed: PerspectiveGuide = {
          ...fresh,
          vanishing: [e.worldPoint, fresh.vanishing[1], fresh.vanishing[2]],
        };
        ctx.setPerspective(placed, "Add perspective", transaction);
        drag = { part: 0, start: e.worldPoint, base: placed, transaction };
        hot = 0;
        return;
      }
      const part = perspectivePartAt(guide, e.worldPoint, e.worldPixelSize);
      drag = part === null ? null : { part, start: e.worldPoint, base: guide, transaction };
    },

    pointerMove(e, ctx) {
      if (!drag) {
        const guide = ctx.perspective();
        const next = guide ? perspectivePartAt(guide, e.worldPoint, e.worldPixelSize) : null;
        if (next !== hot) {
          hot = next;
          ctx.invalidate();
        }
        return;
      }
      ctx.setPerspective(dragged(drag, e), "Edit perspective", drag.transaction);
    },

    pointerUp() {
      drag = null;
    },

    pointerLeave(ctx) {
      if (drag || hot === null) return;
      hot = null;
      ctx.invalidate();
    },

    overlay() {
      return { perspectiveHot: drag ? drag.part : hot };
    },

    deactivate() {
      drag = null;
      hot = null;
    },
  };
}

function dragged(drag: Drag, e: ToolPointerEvent): PerspectiveGuide {
  let delta = sub(e.worldPoint, drag.start);
  if (e.shiftKey)
    delta = Math.abs(delta.x) >= Math.abs(delta.y) ? { x: delta.x, y: 0 } : { x: 0, y: delta.y };
  return dragPerspective(drag.base, drag.part, delta);
}
