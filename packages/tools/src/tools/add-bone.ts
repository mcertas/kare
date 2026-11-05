import { PIN_STRENGTH, addBone, createBone, localValuesFor, matrixAngle } from "@kare/core";
import { IDENTITY, distance, multiply, rotation, translation, type Vec2 } from "@kare/geometry";
import { angleOf, toBoneLayer, worldBones } from "../bones";
import type { Tool, ToolContext } from "../tool";

/** Bundan kısa sürükleme tıklama sayılır, ekran pikseli. */
const MIN_DRAG_PX = 4;
/** Tıklamayla eklenen kemiğin boyu, ekran pikseli. */
const CLICK_LENGTH_PX = 80;

interface Draft {
  readonly start: Vec2;
  end: Vec2;
  /** Alt ile tıklandı: pin kemik. */
  readonly pin: boolean;
}

/**
 * Kemik katmanında sürükleyerek kemik çizer: başlangıçtan uca. Seçili kemik varsa yeni kemik
 * onun çocuğu olur; yeni kemik seçilir, böylece art arda çizilen kemikler zincir oluşturur.
 * Yeni bir zincire başlamak için önce Esc ile seçimi kaldırın.
 */
export function createAddBoneTool(): Tool {
  let draft: Draft | null = null;

  const finish = (ctx: ToolContext, pixelSize: number) => {
    const layer = ctx.activeBoneLayer();
    const resolved = ctx.resolvedBoneLayer();
    if (!draft || !layer || !resolved) return;
    const { start } = draft;
    let end = draft.end;
    const parentId = ctx.selectedBone();
    const click = distance(start, end) < MIN_DRAG_PX * pixelSize;
    if (click && draft.pin) {
      addPin(ctx, start, parentId);
      return;
    }
    // Tıklama: ebeveyninin (yoksa sağa doğru) yönünde sabit boyda kemik.
    if (click) {
      const parent = worldBones(ctx).find((wb) => wb.bone.id === parentId);
      const direction = parent ? (matrixAngle(parent.matrix) * Math.PI) / 180 : 0;
      const length = CLICK_LENGTH_PX * pixelSize;
      end = {
        x: start.x + Math.cos(direction) * length,
        y: start.y + Math.sin(direction) * length,
      };
    }
    const a = toBoneLayer(ctx, start);
    const b = toBoneLayer(ctx, end);
    if (!a || !b) return;

    // İstenen kemik matrisi (katman koordinatında): başlangıca taşı, uca doğru döndür.
    // Kemik ebeveyninin ölçeğini devralır; kendi ölçeği 1, boyu bunu telafi eder.
    const parent = resolved.bones.find((bone) => bone.id === parentId);
    const parentMatrix = parent?.matrix ?? IDENTITY;
    const target = multiply(translation(a.x, a.y), rotation((angleOf(a, b) * Math.PI) / 180));
    const { x, y, angle } = localValuesFor(target, parentMatrix);
    const parentScale = Math.hypot(parentMatrix[0], parentMatrix[1]) || 1;
    const bone = createBone({
      name: `Bone ${layer.bones.length + 1}`,
      parentId: parent ? parent.id : null,
      x,
      y,
      angle,
      length: distance(a, b) / parentScale,
    });
    ctx.execute(addBone(ctx.doc(), layer.id, bone));
    ctx.setSelectedBone(bone.id);
  };

  /** Boyu olmayan pin kemik; seçili kemiğin çocuğu olur ama yeni kemik seçilmez (pin zinciri olmaz). */
  const addPin = (ctx: ToolContext, at: Vec2, parentId: string | null) => {
    const layer = ctx.activeBoneLayer();
    const resolved = ctx.resolvedBoneLayer();
    const a = toBoneLayer(ctx, at);
    if (!layer || !resolved || !a) return;
    const parent = resolved.bones.find((bone) => bone.id === parentId);
    const parentMatrix = parent?.matrix ?? IDENTITY;
    const { x, y, angle } = localValuesFor(translation(a.x, a.y), parentMatrix);
    const parentScale = Math.hypot(parentMatrix[0], parentMatrix[1]) || 1;
    const pins = layer.bones.filter((b) => b.pin).length;
    const bone = createBone({
      name: `Pin ${pins + 1}`,
      parentId: parent ? parent.id : null,
      x,
      y,
      angle,
      length: 0,
      pin: true,
      strength: PIN_STRENGTH / parentScale,
    });
    ctx.execute(addBone(ctx.doc(), layer.id, bone));
  };

  return {
    id: "add-bone",
    label: "Add Bone",
    shortcut: "n",
    cursor: "crosshair",
    showsPoints: false,
    hint: "On a bone layer, drag to draw a bone. A new bone is attached to the selected bone; press Esc first to start a new chain. Alt+click: add a pin bone (no length) to hold and move points.",

    pointerDown(e, ctx) {
      if (!ctx.activeBoneLayer()) return;
      const start = ctx.snap(e.worldPoint, e);
      draft = { start, end: start, pin: e.altKey };
      ctx.invalidate();
    },

    pointerMove(e, ctx) {
      if (!draft) return;
      draft.end = draft.pin ? draft.start : ctx.snap(e.worldPoint, e);
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      if (!draft) return;
      draft.end = ctx.snap(e.worldPoint, e);
      finish(ctx, e.worldPixelSize);
      draft = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      if (e.key !== "Escape" || !draft) return false;
      draft = null;
      ctx.invalidate();
      return true;
    },

    overlay() {
      return draft && !draft.pin ? { previewBone: { origin: draft.start, tip: draft.end } } : {};
    },

    deactivate() {
      draft = null;
    },
  };
}
