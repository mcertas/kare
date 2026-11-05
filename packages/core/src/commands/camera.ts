import { autoKey, withChannel } from "../animation";
import { cameraBase } from "../camera";
import type { Command } from "../command";
import {
  DEFAULT_CAMERA,
  type CameraProperty,
  type CameraSettings,
  type KareDocument,
} from "../document";
import { DEFAULT_INTERPOLATION } from "../interpolation";
import { patchDocument } from "./animation";

export type CameraValues = Partial<CameraSettings>;

/**
 * Kamerayı `frame` karesinde ayarlar (otomatik anahtar, katman değerleri gibi): kanalı yoksa
 * 0. karede kayıtlı değer değişir, başka karede kanal açılır.
 */
export function setCameraValues(
  doc: KareDocument,
  values: CameraValues,
  frame: number,
  label = "Move camera",
  interpolation = DEFAULT_INTERPOLATION,
): Command {
  let animation = doc.animation;
  let base = cameraBase(doc);
  for (const [property, value] of Object.entries(values) as [CameraProperty, number][]) {
    if (!Number.isFinite(value)) throw new Error(`Invalid camera ${property}: ${value}`);
    if (property === "zoom" && !(value > 0)) throw new Error(`Invalid camera zoom: ${value}`);
    const current = animation.camera?.[property];
    const keyed = autoKey(current, base[property], frame, value, interpolation);
    if (keyed) animation = withChannel(animation, { kind: "camera", property }, keyed);
    else base = { ...base, [property]: value };
  }
  return patchDocument(doc, label, {
    ...(animation !== doc.animation ? { animation } : {}),
    ...(base !== cameraBase(doc) ? { camera: base } : {}),
  });
}

/** Kamerayı sıfırlar: kanallar kalkar, kayıtlı değerler varsayılana döner (tek undo adımı). */
export function resetCamera(doc: KareDocument): Command {
  const { camera: _channels, ...animation } = doc.animation;
  void _channels;
  return patchDocument(doc, "Reset camera", { animation, camera: DEFAULT_CAMERA });
}
