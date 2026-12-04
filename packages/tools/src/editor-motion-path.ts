// Hareket yolu (editor.ts'ten ayrıldı): etkin katmanın ya da seçili kemiğin karelerdeki yeri,
// kaplaması, yol noktasına tıklama ve noktayı sürükleyerek konum/açı anahtarı yazma. Editörün
// durumunu her çağrıda `getState` ile okur.

import {
  type Command,
  createId,
  layerMatrix,
  evaluate,
  layerTimeMap,
  setBoneValues,
  setLayerValues,
  type MotionPathSample,
  type MotionPathTarget,
  type OverlayMotionPath,
  motionPath,
  motionPathFrames,
  motionPathKeyFrames,
  type KareDocument,
  type Layer,
} from "@kare/core";
import { invert, multiply, transformPoint, type Vec2 } from "@kare/geometry";

import { type EditorState } from "./editor-types";

/** createMotionPath'ın kullandığı, çizicinin kendi değerleri. */
export interface MotionPathEnv {
  readonly activeNode: () => Layer | null;
  readonly getState: () => EditorState;
  readonly viewDoc: () => KareDocument;
  readonly run: (command: Command, transaction?: string) => boolean;
}

export function createMotionPath(env: MotionPathEnv) {
  const { activeNode, getState, viewDoc, run } = env;
  /** Hareket yolu önbelleği: doküman, hedef ve kare aralığı değişmedikçe yeniden çözülmez. */
  let cachedPath: { doc: KareDocument; key: string; samples: MotionPathSample[] } | null = null;

  const motionPathTarget = (): MotionPathTarget | null => {
    const node = activeNode();
    if (!node) return null;
    const { selectedBoneId } = getState();
    if (node.type === "bone" && selectedBoneId !== null) {
      if (node.bones.some((b) => b.id === selectedBoneId)) {
        return { kind: "bone", layerId: node.id, boneId: selectedBoneId };
      }
    }
    return { kind: "layer", layerId: node.id };
  };

  /** Hareket yolunun overlay'i (sayfa koordinatında). */
  const motionPathOverlay = (): OverlayMotionPath | null => {
    const target = motionPathTarget();
    if (!target) return null;
    const doc = viewDoc();
    const frames = motionPathFrames(doc.meta.duration, getState().frame);
    const key = `${JSON.stringify(target)}:${frames[0]}:${frames.length}`;
    if (cachedPath?.doc !== doc || cachedPath.key !== key) {
      cachedPath = { doc, key, samples: motionPath(doc, target, frames) };
    }
    const { samples } = cachedPath;
    if (samples.length < 2) return null;
    const index = new Map(samples.map((s, i) => [s.frame, i]));
    const keys = motionPathKeyFrames(doc, target).flatMap((f) => {
      const i = index.get(f);
      return i === undefined ? [] : [i];
    });
    return {
      points: samples.map((s) => s.point),
      keys,
      current: index.get(Math.round(getState().frame)) ?? null,
    };
  };

  /** Yol noktasının tutulma payı, ekran pikseli. */
  const PATH_HIT_PX = 7;

  /**
   * Görünen hareket yolunda `p` (sayfa koordinatı) noktasının altındaki karenin numarası. Üst
   * üste binen noktalarda (ör. duran nesne) önce geçerli kare, sonra ona en yakın anahtar, sonra
   * ona en yakın kare. Yol kapalıysa ya da nokta yoksa `null`.
   */
  const hitPathFrame = (p: Vec2, pixelSize: number): number | null => {
    if (!getState().showMotionPath) return null;
    const overlay = motionPathOverlay();
    const samples = cachedPath?.samples;
    if (!overlay || !samples) return null;
    const tolerance = PATH_HIT_PX * pixelSize;
    const near = (i: number) => {
      const q = overlay.points[i];
      return q !== undefined && Math.hypot(q.x - p.x, q.y - p.y) <= tolerance;
    };
    const hits = overlay.points.flatMap((_, i) => (near(i) ? [i] : []));
    if (hits.length === 0) return null;
    const keys = new Set(overlay.keys);
    const current = Math.round(getState().frame);
    const frameOf = (i: number) => samples[i]?.frame ?? 0;
    const closest = (list: number[]) =>
      list.reduce((a, b) =>
        Math.abs(frameOf(b) - current) < Math.abs(frameOf(a) - current) ? b : a,
      );
    const atCurrent = hits.find((i) => frameOf(i) === current);
    const keyHits = hits.filter((i) => keys.has(i));
    const best = atCurrent ?? (keyHits.length > 0 ? closest(keyHits) : closest(hits));
    return frameOf(best);
  };

  /**
   * Yol noktasını sürükleme: o karede katmanın konumu (X/Y anahtarı) ya da kemiğin açısı
   * değişir, böylece nokta imleci izler. Katman zamanı kaydırılmışsa katmanın karesine yazılır.
   */
  const beginPathDrag = (frame: number, start: Vec2): ((p: Vec2) => void) | null => {
    const target = motionPathTarget();
    const doc = viewDoc();
    if (!target) return null;
    // Aksiyonun 0. karesi dinlenme duruşudur, değiştirilmez.
    if (getState().actionId !== null && frame === 0) return null;
    const keyFrame = Math.max(0, Math.round(layerTimeMap(doc, target.layerId).toLocal(frame)));
    const at = evaluate(doc, frame);
    const node = at.layers.find((l) => l.id === target.layerId);
    if (!node) return null;
    const transaction = createId("tx");
    if (target.kind === "layer") {
      // Sürükleme sayfada; katmanın konumu üst katmanın koordinatındadır.
      const own = invert(layerMatrix(node.transform));
      const parent = own ? multiply(node.matrix, own) : node.matrix;
      const inverse = invert(parent);
      if (!inverse) return null;
      const { x, y } = node.transform;
      return (p) => {
        const dx = p.x - start.x;
        const dy = p.y - start.y;
        const lx = inverse[0] * dx + inverse[2] * dy;
        const ly = inverse[1] * dx + inverse[3] * dy;
        run(
          setLayerValues(
            viewDoc(),
            target.layerId,
            { x: x + lx, y: y + ly },
            keyFrame,
            "Move on path",
            getState().interpolation,
          ),
          transaction,
        );
      };
    }
    if (node.kind !== "bone") return null;
    const bone = node.bones.find((b) => b.id === target.boneId);
    if (!bone) return null;
    const m = multiply(node.matrix, bone.matrix);
    const origin = transformPoint(m, { x: 0, y: 0 });
    const tip = transformPoint(m, { x: bone.values.length, y: 0 });
    const startAngle = Math.atan2(tip.y - origin.y, tip.x - origin.x);
    // Aynalanmış (ters ölçekli) üstte açı ters yönde artar.
    const sign = m[0] * m[3] - m[1] * m[2] < 0 ? -1 : 1;
    const angle = bone.ownValues.angle;
    return (p) => {
      const now = Math.atan2(p.y - origin.y, p.x - origin.x);
      let turn = ((now - startAngle) * 180) / Math.PI;
      turn = ((((turn + 180) % 360) + 360) % 360) - 180;
      run(
        setBoneValues(
          viewDoc(),
          target.layerId,
          target.boneId,
          { angle: angle + sign * turn },
          keyFrame,
          "Turn on path",
          getState().interpolation,
        ),
        transaction,
      );
    };
  };

  return { motionPathTarget, motionPathOverlay, hitPathFrame, beginPathDrag };
}
