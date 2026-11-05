import { setCameraValues, type CameraSettings, type CameraValues } from "@kare/core";
import { sub, type Vec2 } from "@kare/geometry";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";

type Mode = "track" | "zoom" | "roll";

interface Drag {
  readonly mode: Mode;
  /** Sayfa koordinatında başlangıç noktası (kamera değişse de sabit kalan görünüm koordinatı). */
  readonly start: Vec2;
  readonly base: CameraSettings;
  readonly frame: number;
  readonly transaction: string;
}

/** Sürüklemede yakınlığın ikiye katlandığı dikey mesafe (sayfa birimi, ekran pikseline göre). */
const ZOOM_DOUBLE_PX = 200;

const LABELS: Record<Mode, string> = {
  track: "Move camera",
  zoom: "Zoom camera",
  roll: "Turn camera",
};

/** Sürüklemenin kameraya etkisi: sahne fareyi izler (kamera ters yöne gider). */
function cameraFor(drag: Drag, e: ToolPointerEvent, ctx: ToolContext): CameraValues {
  const d = sub(e.worldPoint, drag.start);
  const { base } = drag;
  switch (drag.mode) {
    case "track": {
      // Sayfadaki kayma dünyaya: kameranın dönüşü ve yakınlığı geri alınır.
      const r = (base.rotation * Math.PI) / 180;
      const wx = (Math.cos(r) * d.x - Math.sin(r) * d.y) / base.zoom;
      const wy = (Math.sin(r) * d.x + Math.cos(r) * d.y) / base.zoom;
      return { x: base.x - wx, y: base.y - wy };
    }
    case "zoom": {
      // Yukarı sürüklemek yaklaştırır; ekranda sabit mesafe, görünüm yakınlığından bağımsız.
      const px = d.y / ctx.viewPixelSize();
      return { zoom: base.zoom * 2 ** (-px / ZOOM_DOUBLE_PX) };
    }
    case "roll": {
      const scene = ctx.scene();
      const c = { x: scene.width / 2, y: scene.height / 2 };
      const a0 = Math.atan2(drag.start.y - c.y, drag.start.x - c.x);
      const a1 = Math.atan2(e.worldPoint.y - c.y, e.worldPoint.x - c.x);
      let turn = ((a1 - a0) * 180) / Math.PI;
      if (e.shiftKey) turn = Math.round(turn / 15) * 15;
      return { rotation: base.rotation - turn };
    }
  }
}

/**
 * Sahne kamerası (v1.10): sürüklemek kamerayı kaydırır (sahne fareyi izler), Alt ile yukarı/aşağı
 * sürüklemek yaklaştırıp uzaklaştırır, Ctrl ile sürüklemek sayfanın ortası çevresinde döndürür.
 * 0 dışındaki karede anahtar oluşturur.
 */
export function createCameraTool(): Tool {
  let drag: Drag | null = null;

  return {
    id: "camera",
    label: "Camera",
    shortcut: "4",
    cursor: "grab",
    showsPoints: false,
    hint: "Drag: move the camera (the scene follows the mouse). Alt+drag up/down: zoom in/out. Ctrl+drag: turn the camera around the page center (Shift: 15° steps). Makes keys on frames after 0, like layers.",

    pointerDown(e, ctx) {
      const frame = ctx.cameraFrame();
      if (frame === null) return;
      const mode: Mode = e.altKey ? "zoom" : e.modKey ? "roll" : "track";
      drag = {
        mode,
        start: e.worldPoint,
        base: ctx.scene().camera,
        frame,
        transaction: ctx.beginTransaction(),
      };
    },

    pointerMove(e, ctx) {
      if (!drag) return;
      const values = cameraFor(drag, e, ctx);
      ctx.execute(
        setCameraValues(ctx.doc(), values, drag.frame, LABELS[drag.mode], ctx.interpolation()),
        drag.transaction,
      );
    },

    pointerUp() {
      drag = null;
    },

    deactivate() {
      drag = null;
    },
  };
}
