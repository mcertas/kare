import { multiply, type Mat2D } from "@kare/geometry";
import { channelValue } from "./animation";
import {
  CAMERA_PROPERTIES,
  DEFAULT_CAMERA,
  type CameraProperty,
  type CameraSettings,
  type DocumentMeta,
  type KareDocument,
} from "./document";

// Sahne kamerası (v1.10). Kamera sayfa boyutunda bir çerçevedir; editör, oynatıcı ve dışa
// aktarma kameranın gördüğünü gösterir. Kamera doküman geneldir: katman zamanından etkilenmez.

/** Kameranın kayıtlı değerleri (kanalı olmayan özellikler bunlarda kalır). */
export function cameraBase(doc: KareDocument): CameraSettings {
  return doc.camera ?? DEFAULT_CAMERA;
}

/** Kameranın `frame` karesindeki değerleri. */
export function evaluateCamera(doc: KareDocument, frame: number): CameraSettings {
  const base = cameraBase(doc);
  const channels = doc.animation.camera;
  if (!channels) return base;
  const out: Record<CameraProperty, number> = { ...base };
  for (const property of CAMERA_PROPERTIES) {
    const channel = channels[property];
    const value = channel && channelValue(channel, frame, `camera:${property}`);
    if (value !== undefined) out[property] = value;
  }
  // Sıfır ya da negatif yakınlık görüntüyü yok eder; çok küçük bir değerde tutulur.
  return { ...out, zoom: Math.max(0.01, out.zoom) };
}

/** Kamera hiç hareket etmiyor mu (kayıtlı değerler varsayılan, kanal yok)? */
export function isCameraIdle(doc: KareDocument): boolean {
  const base = cameraBase(doc);
  const channels = doc.animation.camera;
  return (
    (!channels || Object.keys(channels).length === 0) &&
    base.x === 0 &&
    base.y === 0 &&
    base.zoom === 1 &&
    base.rotation === 0
  );
}

/**
 * Dünyadan (katmanların ortak koordinatı) sayfaya: kameranın merkezi sayfanın ortasına gelir,
 * kamera dönükse sahne ters yöne döner, yakınlık kadar büyür.
 */
export function cameraMatrix(
  meta: Pick<DocumentMeta, "width" | "height">,
  camera: CameraSettings,
): Mat2D {
  const cx = meta.width / 2;
  const cy = meta.height / 2;
  const r = (-camera.rotation * Math.PI) / 180;
  const cos = Math.cos(r) * camera.zoom;
  const sin = Math.sin(r) * camera.zoom;
  const toOrigin: Mat2D = [1, 0, 0, 1, -(cx + camera.x), -(cy + camera.y)];
  const turnAndZoom: Mat2D = [cos, sin, -sin, cos, cx, cy];
  return multiply(turnAndZoom, toOrigin);
}
