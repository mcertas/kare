import { IDENTITY, multiply, type Mat2D } from "@kare/geometry";
import { channelValue, evaluateLayerProperties } from "./animation";
import { evaluateBoneValues, restBoneMatrices, solveBones, type BoneValues } from "./bones";
import type {
  Animation,
  Bone,
  Contour,
  KareDocument,
  Layer,
  LayerTransform,
  Shape,
  ShapeStyle,
} from "./document";
import type { Id } from "./ids";
import { layerMatrix } from "./layers";
import { resolveAutoHandles } from "./path";

export interface ResolvedShape {
  readonly id: Id;
  /** Katman koordinatında; `auto` noktaların kolları hesaplanmış olarak. */
  readonly contours: readonly Contour[];
  readonly style: ShapeStyle;
}

interface ResolvedLayerBase {
  readonly id: Id;
  readonly parentId: Id | null;
  /** Katman ve tüm üst grupları görünürse `true`. */
  readonly visible: boolean;
  /** Üst grupların saydamlığıyla çarpılmış. */
  readonly opacity: number;
  /** Bu karedeki kendi saydamlığı (üst gruplarınki hariç). */
  readonly ownOpacity: number;
  /** Bu karedeki kendi dönüşümü (üst katmana göre). */
  readonly transform: LayerTransform;
  /** Katman koordinatından dünya koordinatına. */
  readonly matrix: Mat2D;
}

export interface ResolvedVectorLayer extends ResolvedLayerBase {
  readonly kind: "vector";
  readonly shapes: readonly ResolvedShape[];
}

export interface ResolvedImageLayer extends ResolvedLayerBase {
  readonly kind: "image";
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

/** Grubun kendisi çizilmez; dönüşümü için (ör. dönüştürme aracı) sahnede yer alır. */
export interface ResolvedGroupLayer extends ResolvedLayerBase {
  readonly kind: "group";
}

/** Bir karede çözülmüş kemik. */
export interface ResolvedBone {
  readonly id: Id;
  readonly name: string;
  readonly parentId: Id | null;
  readonly color: string;
  readonly hidden: boolean;
  /** Bu karedeki değerler (kanallar uygulanmış). */
  readonly values: BoneValues;
  /** Kemik koordinatından katman koordinatına, bu karede. */
  readonly matrix: Mat2D;
  /** Aynısı, kayıtlı değerlerle (dinlenme duruşu). */
  readonly restMatrix: Mat2D;
}

/** Kemikler çıktıda çizilmez; editör ve (ileride) bağlı şekiller için sahnede yer alır. */
export interface ResolvedBoneLayer extends ResolvedLayerBase {
  readonly kind: "bone";
  readonly bones: readonly ResolvedBone[];
}

export type ResolvedLayer =
  ResolvedVectorLayer | ResolvedImageLayer | ResolvedGroupLayer | ResolvedBoneLayer;

/**
 * Belirli bir karede çözülmüş, çizilmeye hazır sahne. Renderer yalnızca bunu görür;
 * doküman modelini ve animasyon kanallarını bilmez.
 */
export interface ResolvedScene {
  readonly frame: number;
  readonly width: number;
  readonly height: number;
  /** Katman ağacı düzleştirilmiş, çizim sırasıyla (grup, alt katmanlarından önce gelir). */
  readonly layers: readonly ResolvedLayer[];
}

/** Canlandırılmış nokta konumlarını uygular; değişmeyen konturlar aynı nesne kalır. */
function animateContour(contour: Contour, animation: Animation, frame: number): Contour {
  let changed = false;
  const points = contour.points.map((p) => {
    const channel = animation.points[p.id];
    const position = channel && channelValue(channel, frame);
    if (!position || (position.x === p.x && position.y === p.y)) return p;
    changed = true;
    return { ...p, x: position.x, y: position.y };
  });
  return changed ? { ...contour, points } : contour;
}

function resolveShapes(
  shapes: readonly Shape[],
  animation: Animation,
  frame: number,
): readonly ResolvedShape[] {
  return shapes.map((shape) => {
    // Önce konumlar canlandırılır, sonra otomatik kollar yeni konumlardan hesaplanır.
    const contours = shape.contours.map((c) =>
      resolveAutoHandles(animateContour(c, animation, frame)),
    );
    // Değişen kontur yoksa aynı nesneyi kullan (gereksiz kopya yapma).
    return contours.every((c, i) => c === shape.contours[i]) ? shape : { ...shape, contours };
  });
}

function resolveBones(
  bones: readonly Bone[],
  animation: Animation,
  frame: number,
): readonly ResolvedBone[] {
  const values = new Map(bones.map((b) => [b.id, evaluateBoneValues(animation, b, frame)]));
  const matrices = solveBones(
    bones,
    (b) => values.get(b.id) ?? evaluateBoneValues(animation, b, frame),
  );
  const rest = restBoneMatrices(bones);
  return bones.map((bone) => ({
    id: bone.id,
    name: bone.name,
    parentId: bone.parentId,
    color: bone.color,
    hidden: bone.hidden,
    values: values.get(bone.id) ?? evaluateBoneValues(animation, bone, frame),
    matrix: matrices.get(bone.id) ?? IDENTITY,
    restMatrix: rest.get(bone.id) ?? IDENTITY,
  }));
}

interface ParentState {
  id: Id | null;
  matrix: Mat2D;
  opacity: number;
  visible: boolean;
}

function resolveLayers(
  layers: readonly Layer[],
  parent: ParentState,
  animation: Animation,
  frame: number,
  out: ResolvedLayer[],
): void {
  for (const layer of layers) {
    const { transform, opacity } = evaluateLayerProperties(animation, layer, frame);
    const base = {
      id: layer.id,
      parentId: parent.id,
      visible: parent.visible && layer.visible,
      opacity: parent.opacity * opacity,
      ownOpacity: opacity,
      transform,
      matrix: multiply(parent.matrix, layerMatrix(transform)),
    };
    switch (layer.type) {
      case "vector":
        out.push({
          ...base,
          kind: "vector",
          shapes: resolveShapes(layer.shapes, animation, frame),
        });
        break;
      case "image": {
        const { src, width, height } = layer;
        out.push({ ...base, kind: "image", src, width, height });
        break;
      }
      case "group":
        out.push({ ...base, kind: "group" });
        resolveLayers(layer.children, base, animation, frame, out);
        break;
      case "bone":
        out.push({ ...base, kind: "bone", bones: resolveBones(layer.bones, animation, frame) });
        resolveLayers(layer.children, base, animation, frame, out);
        break;
    }
  }
}

/**
 * Saf fonksiyon: aynı doküman ve kare her zaman aynı sahneyi verir. Kanallar bu karedeki
 * değerlerine çözülür, katman dönüşümleri birleştirilir ve otomatik kollar hesaplanır.
 * Kare tam sayı olmak zorunda değildir (ara değer).
 */
export function evaluate(doc: KareDocument, frame: number): ResolvedScene {
  const layers: ResolvedLayer[] = [];
  const root: ParentState = { id: null, matrix: IDENTITY, opacity: 1, visible: true };
  resolveLayers(doc.layers, root, doc.animation, frame, layers);
  return { frame, width: doc.meta.width, height: doc.meta.height, layers };
}
