// Perspektif kılavuzu (v2.26, ADR 0077; editor.ts'ten ayrı): kaplaması ve çizgilerin kılavuz
// doğrularına yapışması. Yapışma editörde olur, araçlar yalnızca düzeltilmiş olayı görür: çizim
// başlayıp imleç biraz yol alınca, ilk hareketin yönüne en yakın kılavuz doğrusu seçilir ve
// çizginin kalanı o doğruya izdüşürülür.

import {
  nearestPerspectiveDirection,
  perspectiveLines,
  projectOnLine,
  type KareDocument,
  type OverlayPerspective,
  type PerspectiveGuide,
} from "@kare/core";
import { add, distance, scale, type Vec2 } from "@kare/geometry";
import type { EditorState } from "./editor-types";
import type { EditorPointerEvent, Tool } from "./tool";

/** Yön seçilmeden önce imlecin başlangıçtan uzaklaşması gereken yol, ekran pikseli. */
export const PERSPECTIVE_LOCK_PX = 8;

export interface PerspectiveEnv {
  readonly getState: () => EditorState;
  /** Ana dokümanın etkin sahnesi (sembol görünümü değil). */
  readonly mainDoc: () => KareDocument;
  readonly page: () => { readonly width: number; readonly height: number };
  readonly activeTool: () => Tool;
}

interface Lock {
  readonly start: Vec2;
  direction: Vec2 | null;
  /** Alt basılıyken başlayan çizgi serbesttir. */
  free: boolean;
}

export function createPerspective(env: PerspectiveEnv) {
  let lock: Lock | null = null;
  let cached: {
    guide: PerspectiveGuide;
    width: number;
    height: number;
    lines: ReturnType<typeof perspectiveLines>;
  } | null = null;

  /** Kullanılan kılavuz; sembol düzenlenirken (başka koordinat) yok. */
  const guide = (): PerspectiveGuide | null =>
    env.getState().symbolId === null ? (env.mainDoc().perspective ?? null) : null;

  const lines = (g: PerspectiveGuide) => {
    const { width, height } = env.page();
    if (!cached || cached.guide !== g || cached.width !== width || cached.height !== height) {
      cached = { guide: g, width, height, lines: perspectiveLines(g, { width, height }) };
    }
    return cached.lines;
  };

  /** Olayın noktalarını kilitli doğruya izdüşürür. */
  const project = (e: EditorPointerEvent, l: Lock): EditorPointerEvent => {
    const d = l.direction;
    if (!d) return e;
    return {
      ...e,
      point: projectOnLine(l.start, d, e.point),
      ...(e.predicted ? { predicted: e.predicted.map((p) => projectOnLine(l.start, d, p)) } : {}),
    };
  };

  return {
    /** Çizim başlıyor: yapışma açıksa ve araç destekliyorsa kilit hazırlanır. */
    begin(e: EditorPointerEvent): void {
      const g = guide();
      const { show, snap } = env.getState().perspective;
      lock =
        g && snap && show && env.activeTool().perspectiveSnap === true
          ? { start: e.point, direction: null, free: e.altKey }
          : null;
    },

    /**
     * Sürükleme olayı: yön henüz seçilmediyse yeterli yol alınınca seçer; sonra izdüşürür. Yön
     * seçilene kadar `null`: araç bu olayları görmez (çizginin başı doğrudan sapmasın).
     */
    move(e: EditorPointerEvent): EditorPointerEvent | null {
      const l = lock;
      const g = guide();
      if (!l || !g || l.free) return e;
      if (!l.direction) {
        if (distance(l.start, e.point) < PERSPECTIVE_LOCK_PX * e.pixelSize) return null;
        if (e.altKey) {
          l.free = true;
          return e;
        }
        l.direction = nearestPerspectiveDirection(g, l.start, e.point);
      }
      return project(e, l);
    },

    /** Bırakma olayı; kilit kalkar. */
    end(e: EditorPointerEvent): EditorPointerEvent {
      const l = lock;
      lock = null;
      return l && !l.free ? project(e, l) : e;
    },

    cancel(): void {
      lock = null;
    },

    /** Kaplama: kılavuz görünürse ya da Perspective aracı seçiliyse. */
    overlay(hot: number | null): OverlayPerspective | null {
      const g = guide();
      if (!g) return null;
      const tool = env.activeTool();
      const editable = tool.editsPerspective === true;
      if (!editable && !env.getState().perspective.show) return null;
      const { horizon, rays } = lines(g);
      const { width, height } = env.page();
      const reach = Math.hypot(width, height) * 4;
      const l = lock;
      const d = l?.direction;
      return {
        horizon,
        rays,
        vanishing: g.vanishing.slice(0, g.kind),
        editable,
        hot: editable ? hot : null,
        lock:
          l && d ? { a: add(l.start, scale(d, -reach)), b: add(l.start, scale(d, reach)) } : null,
      };
    },
  };
}
