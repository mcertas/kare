import { childrenAt } from "./layer-order";
import { skinChoiceFor, withSkinChoices } from "./skins";
import { physicsBones, physicsOffsets, type KinematicPose, type PhysicsOffset } from "./physics";
import {
  IDENTITY,
  invert,
  multiply,
  scaling,
  transformPoint,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import {
  activeActions,
  applyBoneActions,
  layerActionDeltas,
  pointActionDelta,
  bonesWithOwners,
  driverAngle,
  type ActiveAction,
  type OwnedBone,
} from "./actions";
import { channelValue, evaluateLayerProperties } from "./animation";
import { evaluateBoneValues, restBoneMatrices, type BoneValues } from "./bones";
import { poseBones, type BonePathContext } from "./constraints";
import { cameraMatrix, evaluateCamera, isCameraIdle } from "./camera";
import { NO_COLOR, type CameraSettings } from "./document";
import type {
  TextContent,
  NoteContent,
  FollowPath,
  Channel,
  Animation,
  Bone,
  Contour,
  KareDocument,
  Layer,
  LayerTransform,
  ParticleShape,
  ParticleEmitterShape,
  ParticleSprite,
  Shape,
  ShapeStyle,
  WarpMesh,
  StyleChannels,
  Wobble,
  MaskSettings,
  BlendMode,
  LayerEffects,
} from "./document";
import type { Id } from "./ids";
import { findLayer, layerLocalBounds, layerMatrix, layerPointIds } from "./layers";
import { resolveAutoHandles } from "./path";
import { pathPose, pathSampler, trimContour, type PathSampler } from "./follow";
import { hashSeed, seededRandom } from "./brush";
import {
  autoWeights,
  blendDeforms,
  normalizeWeights,
  weightSegments,
  type BoneWeights,
} from "./weights";
import { warpAffine, warpField, type WarpField } from "./warp";
import {
  findSymbol,
  SYMBOL_ID_SEPARATOR,
  symbolContentId,
  symbolDocument,
  symbolFrame,
} from "./symbol-view";
import { evaluateLayerEffects } from "./effects";
import { channelBirths, emitterShapeFrom, simulateParticles, type Particle } from "./particles";
import { hiddenBones, keyedVisible, shapeHiddenByBones } from "./visibility";

export interface ResolvedShape {
  readonly id: Id;
  /** Katman koordinatında; `auto` noktaların kolları hesaplanmış olarak. */
  readonly contours: readonly Contour[];
  readonly style: ShapeStyle;
  /**
   * Çizgi açılmasıyla kırpılmış çizgi konturları (v1.5); yoksa çizgi `contours` ile çizilir.
   * Dolgu her zaman `contours`'tan.
   */
  readonly strokeContours?: readonly Contour[];
}

interface ResolvedLayerBase {
  readonly id: Id;
  readonly parentId: Id | null;
  /** Katman ve tüm üst grupları görünürse `true`. */
  readonly visible: boolean;
  /**
   * Taslak (v1.14): katman ya da üst gruplarından biri taslak katmanı. Renderer çıktıda ve onion
   * skin'de çizmez, editörde soluk çizer.
   */
  readonly guide: boolean;
  /** Üst grupların saydamlığıyla çarpılmış. */
  readonly opacity: number;
  /** Bu karedeki kendi saydamlığı (üst gruplarınki ve aksiyon farkları hariç). */
  readonly ownOpacity: number;
  /**
   * Bu karedeki kendi dönüşümü (üst katmana göre), kanallardan; aksiyon farkları hariç.
   * Araçlar bunu yazar; aksiyonların katkısı `matrix`'e dahildir.
   */
  readonly transform: LayerTransform;
  /** Katman koordinatından dünya koordinatına. */
  readonly matrix: Mat2D;
  /**
   * Derinlik düzeltmesi (v1.10): katmanın (ya da üstünün) parallax değeri varsa `matrix`'in başına
   * eklenen dönüşüm (oranlanmış kamera × kameranın tersi). Yoksa alan yok.
   */
  readonly cameraFix?: Mat2D;
  /** Karışım modu ve efektler (v1.4); efekti yoksa `null`. */
  readonly blend: BlendMode;
  readonly effects: LayerEffects | null;
}

export interface ResolvedVectorLayer extends ResolvedLayerBase {
  readonly kind: "vector";
  /** Kemiğe bağlı noktalar kemikle taşınmış olarak. */
  readonly shapes: readonly ResolvedShape[];
  /**
   * Kemiklerden ve üst warp katmanlarından etkilenen noktaların bu karedeki dönüşümü (katman
   * koordinatında: kayıtlı/canlandırılmış konumdan görünen konuma; warp için noktadaki yerel
   * afin yaklaşım). Etkilenen nokta yoksa boş. Araçlar görünen konumu kayda çevirmek için
   * tersini kullanır.
   */
  readonly pointDeforms: ReadonlyMap<Id, Mat2D>;
  /**
   * Kemiklerden etkilenen noktaların ağırlıkları (katı bağlı nokta: kemiğine 1). Editör
   * ağırlıkları göstermek ve boyamak için kullanır; renderer bakmaz.
   */
  readonly boneWeights: ReadonlyMap<Id, BoneWeights>;
  /**
   * Aksiyonların noktalara eklediği konum farkları (katman koordinatında, kemik dönüşümünden
   * önce). Araçlar sürüklenen noktayı kaydederken bunu düşer.
   */
  readonly pointOffsets: ReadonlyMap<Id, Vec2>;
  /** Patch katmanı: şekilleri bir yama alanıdır, kendileri çizilmez. */
  readonly patch: boolean;
  /** Metin (v1.8); `reveal` bu karedeki görünen harf oranı. Metin katmanı değilse `null`. */
  readonly text: (TextContent & { readonly reveal: number }) | null;
  /** Not (v1.9); yalnızca editörde çizilir. Not katmanı değilse `null`. */
  readonly note: NoteContent | null;
}

/**
 * Bükülmüş resim: resmin (0,0)–(width,height) alanını `cols × rows` hücreye bölen ızgaranın
 * köşelerinin bükülmüş konumları (katman koordinatında, satır satır). Renderer her hücreyi iki
 * üçgen olarak dokulu çizer.
 */
export interface ImageMesh {
  readonly cols: number;
  readonly rows: number;
  readonly points: readonly Vec2[];
}

export interface ResolvedImageLayer extends ResolvedLayerBase {
  readonly kind: "image";
  readonly src: string;
  readonly width: number;
  readonly height: number;
  /** Üstünde etkin warp varsa bükülmüş ızgara; yoksa `null` (düz çizilir). */
  readonly mesh: ImageMesh | null;
  /**
   * Esnek bağlıysa (v2.14) ızgara noktalarının kemik ağırlıkları, ızgara sırasıyla (noktaların
   * kimliği `imageGridPointId`); Paint Weights bunları gösterir ve boyar.
   */
  readonly boneWeights?: readonly BoneWeights[];
  /** Raster katmanında (v2.0) görünen çizimin kimliği; resim katmanında alan yok. */
  readonly drawingId?: Id | null;
}

/** İç içe sembollerin en çok derinliği (v2.4); bozuk veride sonsuz iç içeliği de keser. */
export const MAX_SYMBOL_DEPTH = 8;

/** Bükülen resmin bir kenarındaki hücre sayısı (en büyüğü; diğer kenar orantılı). */
export const IMAGE_WARP_CELLS = 24;

/** Grubun kendisi çizilmez; dönüşümü için (ör. dönüştürme aracı) sahnede yer alır. */
export interface ResolvedGroupLayer extends ResolvedLayerBase {
  readonly kind: "group";
  /** Grup en alttaki katmanıyla maskeleniyorsa ayarları; yoksa `null`. */
  readonly mask: MaskSettings | null;
  /** Sembol örneği (v2.0) ise sembolün kimliği; içeriği `<örnek>/<katman>` kimlikleriyle gelir. */
  readonly symbolId?: Id;
}

/** Bir karede çözülmüş kemik. */
export interface ResolvedBone {
  readonly id: Id;
  readonly name: string;
  readonly parentId: Id | null;
  readonly color: string;
  readonly hidden: boolean;
  /** Bu karedeki son değerler (kanallar ve kısıtlar uygulanmış). */
  readonly values: BoneValues;
  /**
   * Kemiğin kendi değerleri (kanallardan ya da kayıttan), kısıtlar uygulanmadan. Araçlar ve
   * panel bunları yazar; kısıtın katkısı yazılan değere eklenmez.
   */
  readonly ownValues: BoneValues;
  /** Kemik koordinatından katman koordinatına, bu karede. */
  readonly matrix: Mat2D;
  /** Aynısı, kayıtlı değerlerle (dinlenme duruşu). */
  readonly restMatrix: Mat2D;
  /** Etkin olmayan kemik setinde (v1.7): gizli ve etkisiz. */
  readonly inactive?: boolean;
}

/** Kemikler çıktıda çizilmez; editör ve (ileride) bağlı şekiller için sahnede yer alır. */
export interface ResolvedBoneLayer extends ResolvedLayerBase {
  readonly kind: "bone";
  readonly bones: readonly ResolvedBone[];
}

/** Switch katmanının kendisi çizilmez; yalnızca seçili alt katmanı görünür. */
export interface ResolvedSwitchLayer extends ResolvedLayerBase {
  readonly kind: "switch";
  /** Bu karede görünen alt katman; alt katman yoksa `null`. */
  readonly activeChildId: Id | null;
}

/** Warp katmanının kendisi çizilmez; ızgarası editörde gösterilir ve düzenlenir. */
export interface ResolvedWarpLayer extends ResolvedLayerBase {
  readonly kind: "warp";
  /** Izgara, noktaları bu karedeki görünen konumlarında (kanallar ve aksiyonlarla). */
  readonly mesh: WarpMesh;
  /** Aksiyonların ızgara noktalarına eklediği konum farkları (araçlar kaydederken düşer). */
  readonly pointOffsets: ReadonlyMap<Id, Vec2>;
}

/** Parçacık katmanı (v2.24): bu karede yaşayan parçacıklar, katman koordinatında. */
export interface ResolvedParticleLayer extends ResolvedLayerBase {
  readonly kind: "particles";
  readonly shape: ParticleShape;
  readonly particles: readonly Particle[];
  /**
   * Çizim parçacık (v2.25): her parçacıkta çizilecek şekiller (kaynak katmanın koordinatında, bu
   * karedeki halleriyle), kutularının merkezi ve büyük kenarı. Parçacığın boyutu bu kenara
   * eşlenir: parçacık (x, y)'de, açısıyla döndürülmüş, boyut / kenar ölçekli çizilir.
   */
  readonly sprite?: ResolvedParticleSprite;
}

export interface ResolvedParticleSprite {
  readonly shapes: readonly ResolvedShape[];
  readonly center: Vec2;
  readonly size: number;
}

export type ResolvedLayer =
  | ResolvedVectorLayer
  | ResolvedImageLayer
  | ResolvedGroupLayer
  | ResolvedBoneLayer
  | ResolvedSwitchLayer
  | ResolvedWarpLayer
  | ResolvedParticleLayer;

/**
 * Switch katmanında `frame` karesinde görünen alt katman: kanal varsa kanaldaki, yoksa
 * kayıtlı `current`; bunlar artık yoksa en üstteki alt katman.
 */
export function activeSwitchChild(
  layer: Layer & { type: "switch" },
  animation: Animation,
  frame: number,
): Id | null {
  const channel = animation.switches[layer.id];
  const keyed = channel ? channelValue(channel, frame) : undefined;
  const ids = new Set(layer.children.map((c) => c.id));
  if (keyed !== undefined && ids.has(keyed)) return keyed;
  if (layer.current !== null && ids.has(layer.current)) return layer.current;
  return layer.children.at(-1)?.id ?? null;
}

/**
 * Raster katmanında bu karede görünen çizim (v2.0): kanaldaki, yoksa `current`, o da yoksa
 * ilk çizim. Hiç çizim yoksa `null`.
 */
export function activeRasterDrawing(
  layer: Layer & { type: "raster" },
  animation: Animation,
  frame: number,
): Id | null {
  const channel = animation.switches[layer.id];
  const keyed = channel ? channelValue(channel, frame) : undefined;
  const ids = new Set(layer.drawings.map((d) => d.id));
  if (keyed !== undefined && ids.has(keyed)) return keyed;
  if (layer.current !== null && ids.has(layer.current)) return layer.current;
  return layer.drawings[0]?.id ?? null;
}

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
  /** İçe aktarılmış fırçaların görüntüleri: fırça kimliği → `src` (data URL). */
  readonly brushes: ReadonlyMap<Id, string>;
  /** Doku resimleri: doku kimliği → `src` (data URL). */
  readonly textures: ReadonlyMap<Id, string>;
  /**
   * Hareket bulanıklığı için önceki karelerin sahneleri (v1.4): `trails[k - 1]` = `frame - k`.
   * Yalnızca hareket bulanıklığı olan bir katman varsa doldurulur; 0. kareden öncesi yoktur.
   */
  readonly trails?: readonly ResolvedScene[];
  /** Kameranın bu karedeki değerleri (v1.10). */
  readonly camera: CameraSettings;
  /**
   * Dünyadan sayfaya kamera dönüşümü; kök katmanların üst matrisi. Kamera hareketsizken birim
   * matris.
   */
  readonly cameraMatrix: Mat2D;
}

/** Noktanın bu karedeki konumu: kanal varsa kanaldan, yoksa kayıttan; aksiyon farkıyla. */
function animatedPosition(
  p: { readonly id: Id; readonly x: number; readonly y: number },
  animation: Animation,
  frame: number,
  offsets: ReadonlyMap<Id, Vec2>,
): Vec2 {
  const channel = animation.points[p.id];
  const base = (channel && channelValue(channel, frame, `point:${p.id}`)) ?? p;
  const offset = offsets.get(p.id);
  return offset ? { x: base.x + offset.x, y: base.y + offset.y } : base;
}

/** Canlandırılmış nokta konumlarını uygular; değişmeyen konturlar aynı nesne kalır. */
function animateContour(
  contour: Contour,
  animation: Animation,
  frame: number,
  offsets: ReadonlyMap<Id, Vec2>,
): Contour {
  let changed = false;
  const points = contour.points.map((p) => {
    const position = animatedPosition(p, animation, frame, offsets);
    if (position.x === p.x && position.y === p.y) return p;
    changed = true;
    return { ...p, x: position.x, y: position.y };
  });
  return changed ? { ...contour, points } : contour;
}

/** Katmandaki (şekil ya da ızgara) noktalara aksiyonların eklediği konum farkları. */
function pointOffsetsFor(layer: Layer, actives: readonly ActiveAction[]): ReadonlyMap<Id, Vec2> {
  const out = new Map<Id, Vec2>();
  if (actives.length === 0) return out;
  for (const id of layerPointIds(layer)) {
    const d = pointActionDelta(actives, id);
    if (d) out.set(id, d);
  }
  return out;
}

/** Matrisin doğrusal kısmı (kollar gibi bağıl vektörler için). */
function linear(m: Mat2D, v: Vec2): Vec2 {
  return { x: m[0] * v.x + m[2] * v.y, y: m[1] * v.x + m[3] * v.y };
}

/** Kemiğe bağlı noktaları taşır; kolları da döndürür. Değişmeyen kontur aynı nesne kalır. */
function deformContour(contour: Contour, deforms: ReadonlyMap<Id, Mat2D>): Contour {
  if (deforms.size === 0) return contour;
  let changed = false;
  const points = contour.points.map((p) => {
    const m = deforms.get(p.id);
    if (!m) return p;
    changed = true;
    return {
      ...p,
      ...transformPoint(m, p),
      handleIn: linear(m, p.handleIn),
      handleOut: linear(m, p.handleOut),
    };
  });
  return changed ? { ...contour, points } : contour;
}

/** Stil kanallarının bu karedeki değerleri; kanalı olmayan özellik kayıtlı değerinde. */
function animatedStyle(
  style: ShapeStyle,
  channels: StyleChannels | undefined,
  frame: number,
  shapeId: Id,
) {
  if (!channels) return style;
  // Noise tohumu kanalın adresi: her şeklin titremesi ayrı, eğri düzenleyicideki gibi.
  const seed = (property: keyof StyleChannels) => `style:${shapeId}:${property}`;
  const color = (channel: StyleChannels["fill"], base: string | null) => {
    const value = channel && channelValue(channel, frame);
    return value === undefined ? base : value === NO_COLOR ? null : value;
  };
  const width =
    channels.strokeWidth && channelValue(channels.strokeWidth, frame, seed("strokeWidth"));
  const fraction = (
    channel: Channel<number> | undefined,
    base: number | undefined,
    property: keyof StyleChannels,
  ) => {
    const value = channel && channelValue(channel, frame, seed(property));
    return value === undefined ? base : Math.min(1, Math.max(0, value));
  };
  const strokeStart = fraction(channels.strokeStart, style.strokeStart, "strokeStart");
  const strokeEnd = fraction(channels.strokeEnd, style.strokeEnd, "strokeEnd");
  return {
    ...style,
    fill: color(channels.fill, style.fill),
    stroke: color(channels.stroke, style.stroke),
    strokeWidth: width === undefined ? style.strokeWidth : Math.max(0, width),
    ...(strokeStart !== undefined ? { strokeStart } : {}),
    ...(strokeEnd !== undefined ? { strokeEnd } : {}),
  };
}

/**
 * Vektör titremesi: her nokta, karenin titreme dilimine ve kendi kimliğine bağlı tohumla en çok
 * `amount` kadar kayar. Otomatik kollar kaydırılmış konumlardan hesaplanır, eğri yumuşak kalır.
 */
function wobbleContour(contour: Contour, wobble: Wobble, frame: number): Contour {
  if (wobble.amount <= 0) return contour;
  const slice = Math.floor(frame / Math.max(1, Math.round(wobble.every)));
  return {
    ...contour,
    points: contour.points.map((p) => {
      const random = seededRandom(hashSeed(`${p.id}@${slice}`));
      const angle = random() * 2 * Math.PI;
      const distance = Math.sqrt(random()) * wobble.amount;
      return { ...p, x: p.x + Math.cos(angle) * distance, y: p.y + Math.sin(angle) * distance };
    }),
  };
}

// Kıpırdamayan çizimlerin önbelleği (kare kare paketi): uzun bir switch'in yüzlerce çizimi her
// karede yeniden çözülüyordu (240 çizimde kare başına 45 ms). Doküman verisi değiştirilemez
// olduğu için sonuç girdi nesnesine bağlı saklanabilir; girdi değişince yeni nesne gelir.

/** Otomatik kolları çözülmüş konturlar. */
const resolvedContours = new WeakMap<Contour, Contour>();

function cachedAutoHandles(contour: Contour): Contour {
  let resolved = resolvedContours.get(contour);
  if (!resolved) {
    resolved = resolveAutoHandles(contour);
    resolvedContours.set(contour, resolved);
  }
  return resolved;
}

/** Konturun canlandırılmış noktası var mı; `animation.points` nesnesi değişince yeniden bakılır. */
const animatedContours = new WeakMap<
  Contour,
  { readonly channels: Animation["points"]; readonly animated: boolean }
>();

function hasAnimatedPoints(contour: Contour, animation: Animation): boolean {
  const hit = animatedContours.get(contour);
  if (hit?.channels === animation.points) return hit.animated;
  const animated = contour.points.some((p) => animation.points[p.id] !== undefined);
  animatedContours.set(contour, { channels: animation.points, animated });
  return animated;
}

/** Hiç değişmeden çözülen şekillerin çözülmüş hali (her karede aynı nesne). */
const resolvedStaticShapes = new WeakMap<Shape, ResolvedShape>();

function resolveShapes(
  shapes: readonly Shape[],
  animation: Animation,
  frame: number,
  deforms: ReadonlyMap<Id, Mat2D>,
  offsets: ReadonlyMap<Id, Vec2>,
): readonly ResolvedShape[] {
  return shapes.map((shape) => {
    // Önce konumlar canlandırılır (aksiyon farklarıyla), kemiklerle taşınır ve titrer, sonra
    // otomatik kollar yeni konumlardan hesaplanır.
    const wobble = shape.style.wobble;
    let unchanged = !wobble;
    const contours = shape.contours.map((c) => {
      const animated =
        offsets.size > 0 || hasAnimatedPoints(c, animation)
          ? animateContour(c, animation, frame, offsets)
          : c;
      const moved = deformContour(animated, deforms);
      if (moved === c && !wobble) return cachedAutoHandles(c);
      unchanged = false;
      return resolveAutoHandles(wobble ? wobbleContour(moved, wobble, frame) : moved);
    });
    const style = animatedStyle(shape.style, animation.shapes?.[shape.id], frame, shape.id);
    const start = style.strokeStart ?? 0;
    const end = style.strokeEnd ?? 1;
    // Çizgi açılması: çizgi konturları uzunluk oranıyla kırpılır, dolgu tam kalır.
    const strokeContours =
      start > 0 || end < 1
        ? contours.flatMap((c) => {
            const trimmed = trimContour(c, start, end);
            return trimmed ? [trimmed] : [];
          })
        : undefined;
    // Değişen kontur ya da stil yoksa aynı nesneyi kullan (gereksiz kopya yapma).
    if (
      !strokeContours &&
      style === shape.style &&
      contours.every((c, i) => c === shape.contours[i])
    ) {
      return shape;
    }
    if (unchanged && !strokeContours && style === shape.style) {
      const hit = resolvedStaticShapes.get(shape);
      if (hit) return hit;
      const resolved: ResolvedShape = { ...shape, contours };
      resolvedStaticShapes.set(shape, resolved);
      return resolved;
    }
    return { ...shape, contours, style, ...(strokeContours ? { strokeContours } : {}) };
  });
}

const liveEmitters = new WeakMap<
  ParticleEmitterShape,
  { shapes: readonly ResolvedShape[]; matrix: Mat2D; shape: ParticleEmitterShape }
>();

/**
 * Canlı şekil yayıcı (v2.25): bağlı şekiller bu karedeki halleriyle, kaynak katmanın koordinatından
 * parçacık katmanınınkine (ikisinin kayıtlı dönüşümleriyle) çevrilerek. Bağ yoksa, kaynak
 * bulunamazsa kayıtlı kopya. Şekiller ve dönüşüm değişmedikçe aynı nesne döner (örnekleyici
 * önbellekte kalır).
 */
function liveEmitterShape(
  doc: KareDocument,
  layer: Layer & { type: "particles" },
  animation: Animation,
  frame: number,
): ParticleEmitterShape | undefined {
  const stored = layer.particles.emitterShape;
  const link = stored?.source;
  if (!stored || !link) return stored;
  const source = findLayer(doc, link.layerId);
  if (source?.type !== "vector") return stored;
  const ids = new Set(link.shapeIds);
  const shapes = source.shapes.filter((s) => ids.has(s.id));
  if (shapes.length === 0) return stored;
  const resolved = resolveShapes(shapes, animation, frame, new Map(), new Map());
  const inverse = invert(layerMatrix(layer.transform)) ?? IDENTITY;
  const matrix = multiply(inverse, layerMatrix(source.transform));
  const hit = liveEmitters.get(stored);
  if (
    hit &&
    sameMatrix(hit.matrix, matrix) &&
    hit.shapes.length === resolved.length &&
    hit.shapes.every((s, i) => s === resolved[i])
  ) {
    return hit.shape;
  }
  const made = emitterShapeFrom(resolved, matrix);
  if (!made) return stored;
  const shape: ParticleEmitterShape = { ...made, mode: stored.mode, source: link };
  liveEmitters.set(stored, { shapes: resolved, matrix, shape });
  return shape;
}

/**
 * Çizim parçacığın şekilleri (v2.25): kaynak vektör katmanının şekilleri bu karedeki halleriyle
 * (nokta ve stil anahtarları: kanat çırpan kuş). Katman yoksa, vektör değilse ya da boşsa
 * `null` (parçacıklar biçimleriyle çizilir).
 */
function particleSprite(
  doc: KareDocument,
  sprite: ParticleSprite | undefined,
  animation: Animation,
  frame: number,
): ResolvedParticleSprite | null {
  if (!sprite) return null;
  const source = findLayer(doc, sprite.layerId);
  if (source?.type !== "vector" || source.shapes.length === 0) return null;
  const shapes = resolveShapes(source.shapes, animation, frame, new Map(), new Map());
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const shape of shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      }
    }
  }
  const size = Math.max(maxX - minX, maxY - minY);
  if (!(size > 0)) return null;
  return { shapes, center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, size };
}

/**
 * Bütün noktaları gizli kemiklere bağlı şekilleri çıkarır (v2.23). Kayıtlı şekillerin noktaları
 * kullanılır (çözülmüş konturlar aynı noktaları taşır).
 */
function withoutHiddenShapes(
  resolved: readonly ResolvedShape[],
  shapes: readonly Shape[],
  rig: Rig | null,
): readonly ResolvedShape[] {
  if (!rig || rig.hidden.size === 0) return resolved;
  const hidden = new Set(
    shapes.filter((s) => shapeHiddenByBones(s, rig, rig.hidden)).map((s) => s.id),
  );
  return hidden.size === 0 ? resolved : resolved.filter((s) => !hidden.has(s.id));
}

/** Kemik katmanının bu karedeki etkin seti (kanal, kayıt ya da ilk set); set yoksa `null`. */
export function activeBoneSet(
  layer: Layer & { type: "bone" },
  animation: Animation,
  frame: number,
): string | null {
  const sets = [...new Set(layer.bones.flatMap((b) => (b.set ? [b.set] : [])))];
  if (sets.length === 0) return null;
  const channel = animation.switches[layer.id];
  const keyed = channel ? channelValue(channel, frame) : undefined;
  if (keyed !== undefined && sets.includes(keyed)) return keyed;
  if (layer.activeSet !== undefined && sets.includes(layer.activeSet)) return layer.activeSet;
  return sets[0] ?? null;
}

/** Kemiklerin bu karedeki ebeveynleri (canlandırılmış ebeveyn kanalıyla). */
export function bonesAtFrame(bones: readonly Bone[], animation: Animation, frame: number): Bone[] {
  const parents = animation.boneParents;
  if (!parents) return [...bones];
  const ids = new Set(bones.map((b) => b.id));
  return bones.map((bone) => {
    const channel = parents[bone.id];
    const value = channel && channelValue(channel, frame);
    if (value === undefined) return bone;
    const parentId = value === "" || !ids.has(value) || value === bone.id ? null : value;
    return parentId === bone.parentId ? bone : { ...bone, parentId };
  });
}

/** Kemiklerin aksiyonlu kendi değerleri (kısıtlardan önce). */
function ownWithActions(
  bones: readonly Bone[],
  animation: Animation,
  frame: number,
  actives: readonly ActiveAction[],
): { own: Map<Id, BoneValues>; withActions: Map<Id, BoneValues> } {
  const own = new Map(bones.map((b) => [b.id, evaluateBoneValues(animation, b, frame)]));
  const withActions =
    actives.length === 0
      ? own
      : new Map([...own].map(([id, v]) => [id, applyBoneActions(actives, id, v)]));
  return { own, withActions };
}

/**
 * Gecikmeli takip: kemik, üst kemiklerinin önceki karelerdeki hareketini izler. Kemiğin ucu
 * (gecikmesiz duruştaki) son `frames` karedeki ortalama yerine doğru `amount` oranında
 * döndürülür; böylece hem dönme hem taşıma arkada iz bırakır. Önceki kareler aksiyonsuz ve
 * gecikmesiz hesaplanır (döngü olmaz).
 */
function applyDelays(
  source: readonly Bone[],
  animation: Animation,
  frame: number,
  values: Map<Id, BoneValues>,
  matrices: ReadonlyMap<Id, Mat2D>,
): Map<Id, BoneValues> | null {
  const delayed = source.filter((b) => b.delay && b.delay.frames > 0 && b.delay.amount > 0);
  if (delayed.length === 0) return null;
  const past = new Map<number, ReadonlyMap<Id, Mat2D>>();
  const poseAt = (f: number) => {
    let known = past.get(f);
    if (!known) {
      const bones = bonesAtFrame(source, animation, f);
      known = poseBones(bones, ownWithActions(bones, animation, f, []).own).matrices;
      past.set(f, known);
    }
    return known;
  };
  const next = new Map(values);
  for (const bone of delayed) {
    const delay = bone.delay;
    const matrix = matrices.get(bone.id);
    const v = next.get(bone.id);
    if (!delay || !matrix || !v) continue;
    const n = Math.round(delay.frames);
    let x = 0;
    let y = 0;
    let count = 0;
    for (let k = 1; k <= n; k++) {
      const m = poseAt(Math.max(0, frame - k)).get(bone.id);
      if (!m) continue;
      const tip = transformPoint(m, { x: v.length, y: 0 });
      x += tip.x;
      y += tip.y;
      count++;
    }
    if (count === 0) continue;
    const origin = transformPoint(matrix, { x: 0, y: 0 });
    const now = Math.atan2(matrix[1], matrix[0]);
    const wanted = Math.atan2(y / count - origin.y, x / count - origin.x);
    let diff = wanted - now;
    diff -= 2 * Math.PI * Math.round(diff / (2 * Math.PI));
    const amount = Math.min(1, Math.max(0, delay.amount));
    next.set(bone.id, { ...v, angle: v.angle + ((diff * 180) / Math.PI) * amount });
  }
  return next;
}

/** Fizik farklarını kemik değerlerine ekler: açı ve konum toplanır, ölçek çarpılır (v2.23). */
function withPhysics(
  values: ReadonlyMap<Id, BoneValues>,
  offsets: ReadonlyMap<Id, PhysicsOffset>,
): ReadonlyMap<Id, BoneValues> {
  if (offsets.size === 0) return values;
  return new Map(
    [...values].map(([id, v]) => {
      const o = offsets.get(id);
      if (!o) return [id, v];
      return [
        id,
        { ...v, angle: v.angle + o.angle, x: v.x + o.x, y: v.y + o.y, scale: v.scale * o.scale },
      ];
    }),
  );
}

/**
 * Fizik (v2.13) için kinematik duruş: `f` karesinde aksiyonsuz kendi değerler, verilen açı
 * farklarıyla; matrisler kemik katmanının üstünün koordinatında (katmanın kendi hareketi de
 * kemikleri sallasın).
 */
function kinematicPose(
  source: readonly Bone[],
  animation: Animation,
  layer: Layer & { type: "bone" },
): KinematicPose {
  return (f, offsets) => {
    const bones = bonesAtFrame(source, animation, f);
    const own = ownWithActions(bones, animation, f, []).own;
    const shifted = withPhysics(own, offsets);
    const { values, matrices } = poseBones(bones, shifted);
    const outer = layerMatrix(evaluateLayerProperties(animation, layer, f).transform);
    const parentOf = new Map(bones.map((b) => [b.id, b.parentId]));
    return new Map(
      [...matrices].map(([id, m]) => {
        const parentId = parentOf.get(id) ?? null;
        const parentMatrix = parentId === null ? undefined : matrices.get(parentId);
        return [
          id,
          {
            matrix: multiply(outer, m),
            length: values.get(id)?.length ?? 0,
            parent: parentMatrix ? multiply(outer, parentMatrix) : outer,
          },
        ];
      }),
    );
  };
}

/**
 * Kemik katmanındaki fizikli kemiklerin `frame` (katmanın kendi karesi) karesindeki açı
 * farkları, derece (v2.13). Pişirme ve araçlar için.
 */
export function bonePhysicsAt(
  layer: Layer & { type: "bone" },
  animation: Animation,
  frame: number,
): ReadonlyMap<Id, PhysicsOffset> {
  if (physicsBones(layer.bones).length === 0) return new Map();
  return physicsOffsets(
    layer,
    animation,
    layer.bones,
    frame,
    kinematicPose(layer.bones, animation, layer),
  );
}

function resolveBones(
  source: readonly Bone[],
  animation: Animation,
  frame: number,
  actives: readonly ActiveAction[],
  activeSet: string | null = null,
  layer?: Layer & { type: "bone" },
  paths?: BonePathContext,
): readonly ResolvedBone[] {
  // Canlandırılmış ebeveynler bu kareye uygulanır; dinlenme duruşu kayıtlı ebeveynlerle.
  const bones = bonesAtFrame(source, animation, frame);
  const { own, withActions } = ownWithActions(bones, animation, frame, actives);
  // Aksiyon farkları kemiğin kendi değerlerine eklenir; kısıtlar bunların üstüne uygulanır.
  let { values, matrices } = poseBones(bones, withActions, paths);
  const delayed = applyDelays(bones, animation, frame, new Map(withActions), matrices);
  if (delayed) ({ values, matrices } = poseBones(bones, delayed, paths));
  // Fizik (v2.13): sallanan kemiklerin açı farkları, gecikmenin üstüne eklenir.
  if (layer && physicsBones(source).length > 0) {
    const offsets = physicsOffsets(
      layer,
      animation,
      source,
      frame,
      kinematicPose(source, animation, layer),
    );
    if (offsets.size > 0) {
      const shifted = withPhysics(delayed ?? withActions, offsets);
      ({ values, matrices } = poseBones(bones, shifted, paths));
    }
  }
  // Dinlenme duruşu kayıtlı değerlerdir; kısıtlar kurulum duruşunu değiştirmez.
  const rest = restBoneMatrices(source);
  return bones.map((bone) => ({
    id: bone.id,
    name: bone.name,
    parentId: bone.parentId,
    color: bone.color,
    // Etkin olmayan setin kemikleri gizlidir ve çizimleri oynatmaz.
    hidden: bone.hidden || (activeSet !== null && !!bone.set && bone.set !== activeSet),
    inactive: activeSet !== null && !!bone.set && bone.set !== activeSet,
    values: values.get(bone.id) ?? evaluateBoneValues(animation, bone, frame),
    ownValues: own.get(bone.id) ?? evaluateBoneValues(animation, bone, frame),
    matrix: matrices.get(bone.id) ?? IDENTITY,
    restMatrix: rest.get(bone.id) ?? IDENTITY,
  }));
}

/** Kemiklerde yol kısıtı (v2.15) var mı (iç içe katmanlar ve semboller dahil)? */
function hasBonePaths(doc: KareDocument): boolean {
  const visit = (layers: readonly Layer[]): boolean =>
    layers.some(
      (l) =>
        (l.type === "bone" && l.bones.some((b) => b.constraints?.path)) ||
        ("children" in l && visit(l.children)),
    );
  return visit(doc.layers) || (doc.symbols ?? []).some((s) => visit(s.layers));
}

/**
 * Yol kısıtının bağlamı (v2.15): yollar ilk geçişte çözülmüş vektör katmanlarından, kemik
 * katmanının (dünya matrisi `world`) koordinatına taşınarak okunur; konum kanalları bu karede.
 */
function bonePathContext(
  paths: ReadonlyMap<Id, ResolvedVectorLayer>,
  world: Mat2D,
  animation: Animation,
  frame: number,
): BonePathContext {
  const inverse = invert(world) ?? IDENTITY;
  const cache = new Map<string, PathSampler | null>();
  return {
    sampler(layerId, shapeId) {
      const key = `${layerId}/${shapeId}`;
      if (!cache.has(key)) {
        const layer = paths.get(layerId);
        const contour = layer?.shapes.find((s) => s.id === shapeId)?.contours[0];
        cache.set(
          key,
          layer && contour ? pathSampler(contour, multiply(inverse, layer.matrix)) : null,
        );
      }
      return cache.get(key) ?? null;
    },
    position(boneId) {
      const channel = animation.bones[boneId]?.path;
      return channel && channelValue(channel, frame, `bone:${boneId}:path`);
    },
  };
}

/**
 * Kemik katmanının `frame` karesindeki yol kısıtı bağlamı (pişirme için); yol kısıtı yoksa ya
 * da katman bu karede çözülmüyorsa `undefined`.
 */
export function bonePathContextAt(
  doc: KareDocument,
  layerId: Id,
  frame: number,
): BonePathContext | undefined {
  if (!hasBonePaths(doc)) return undefined;
  const scene = evaluate(doc, frame);
  const rig = scene.layers.find((l) => l.id === layerId);
  if (rig?.kind !== "bone") return undefined;
  const paths = new Map<Id, ResolvedVectorLayer>();
  for (const l of scene.layers) if (l.kind === "vector") paths.set(l.id, l);
  return bonePathContext(paths, rig.matrix, doc.animation, frame);
}

/** En yakın üst kemik katmanının bağlama bilgisi. */
interface Rig {
  /** Kemik katmanının dünya matrisi ve tersi. */
  readonly world: Mat2D;
  readonly inverse: Mat2D;
  /** Kemiğin dinlenme duruşundan bu kareye dönüşümü, kemik katmanı koordinatında. */
  readonly deforms: ReadonlyMap<Id, Mat2D>;
  readonly layerBindings: Readonly<Record<Id, Id>>;
  readonly pointBindings: Readonly<Record<Id, Id>>;
  readonly flexiBindings: Readonly<Record<Id, readonly Id[] | null>>;
  readonly pointWeights: Readonly<Record<Id, BoneWeights>>;
  readonly bones: readonly Bone[];
  /** Kemiklerin dinlenme matrisleri (kemik katmanı koordinatında). */
  readonly rest: ReadonlyMap<Id, Mat2D>;
  /** Bu karede görünürlük anahtarıyla gizlenmiş kemikler (v2.23). */
  readonly hidden: ReadonlySet<Id>;
}

interface ParentState {
  id: Id | null;
  matrix: Mat2D;
  opacity: number;
  visible: boolean;
  guide: boolean;
  rig: Rig | null;
  /**
   * Bu katmanın koordinatından en yakın kemik katmanının koordinatına, dinlenme duruşunda
   * (0. karedeki dönüşümlerle). Esnek bağlamanın ağırlıkları bu konumlardan hesaplanır.
   */
  rigRest: Mat2D;
  /** Üst warp katmanlarının bükümleri, dıştan içe. */
  warps: readonly ActiveWarp[];
  /** Yol izleme için ilk geçişte çözülmüş vektör katmanları; yoksa yol izlenmez. */
  paths: ReadonlyMap<Id, ResolvedVectorLayer> | null;
  /** Kemikle sürülen switch katmanlarının bu karedeki alt katmanı. */
  drivenSwitches: ReadonlyMap<Id, Id | null>;
  /** En yakın üst kemik katmanının etkin kemik seti (v1.7); yoksa `null`. */
  boneSet: string | null;
  /** Üst katmanların etkin kostümlerinin seçimleri (v2.12): switch → alt katman. */
  skins: ReadonlyMap<Id, Id>;
  /** Çözülen doküman (sembolün içinde sembol görünümü); semboller buradan bulunur. */
  doc: KareDocument;
  /**
   * İçinden geçilen sembollerin kimlikleri (dıştan içe). İç içe semboller (v2.4) çizilir;
   * bir sembol kendi içinde (döngü) ya da `MAX_SYMBOL_DEPTH`ten derinde çizilmez.
   */
  symbolStack: readonly Id[];
}

/** Bir üst warp katmanının bu karedeki bükümü. */
interface ActiveWarp {
  readonly field: WarpField;
  /** Warp katmanının dünya matrisi ve tersi. */
  readonly world: Mat2D;
  readonly inverse: Mat2D;
}

/**
 * Noktalara üst warp katmanlarının bükümünü ekler: kemik dönüşümünden sonra, içteki warp'tan
 * dıştakine doğru. Her nokta için kemik dönüşümü ve bükümlerin o noktadaki yerel afin
 * yaklaşımı tek matriste birleşir; böylece nokta tam bükülmüş konumuna gider, kolları bükümle
 * döner ve araçlar tersini mevcut kemik dönüşümleri gibi kullanır.
 */
function withWarps(
  layer: Layer & { type: "vector" },
  matrix: Mat2D,
  animation: Animation,
  frame: number,
  offsets: ReadonlyMap<Id, Vec2>,
  deforms: ReadonlyMap<Id, Mat2D>,
  warps: readonly ActiveWarp[],
): ReadonlyMap<Id, Mat2D> {
  const spaces = warpSpaces(matrix, warps);
  if (!spaces) return deforms;
  const out = new Map(deforms);
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        const p = animatedPosition(point, animation, frame, offsets);
        out.set(point.id, warped(spaces, deforms.get(point.id) ?? IDENTITY, p));
      }
    }
  }
  return out;
}

/** Bir üst warp'ın bükümü, katmanın koordinatından warp koordinatına ve geri dönüşümle. */
interface WarpSpace {
  readonly field: WarpField;
  readonly toWarp: Mat2D;
  readonly fromWarp: Mat2D;
}

/** Katman için üst warp'lar, içten dışa; büküm yoksa `null`. */
function warpSpaces(matrix: Mat2D, warps: readonly ActiveWarp[]): WarpSpace[] | null {
  if (warps.length === 0) return null;
  const inverse = invert(matrix);
  if (!inverse) return null;
  return warps
    .map((w) => ({
      field: w.field,
      toWarp: multiply(w.inverse, matrix),
      fromWarp: multiply(inverse, w.world),
    }))
    .reverse();
}

/** `m` dönüşümünden sonra bükümleri ekler; `p` noktasındaki yerel afin yaklaşımla. */
function warped(spaces: readonly WarpSpace[], m: Mat2D, p: Vec2): Mat2D {
  let out = m;
  for (const space of spaces) {
    const q = transformPoint(out, p);
    const local = warpAffine(space.field, transformPoint(space.toWarp, q));
    out = multiply(space.fromWarp, multiply(local, multiply(space.toWarp, out)));
  }
  return out;
}

/** Resmin ızgara boyutu: uzun kenarda `IMAGE_WARP_CELLS` hücre, kısa kenar orantılı. */
function imageGrid(width: number, height: number): { cols: number; rows: number } {
  const longest = Math.max(width, height);
  return {
    cols: Math.max(1, Math.round((IMAGE_WARP_CELLS * width) / longest)),
    rows: Math.max(1, Math.round((IMAGE_WARP_CELLS * height) / longest)),
  };
}

/**
 * Resim ızgarasının `k`. noktasının kimliği (v2.14): boyanmış ağırlıklar
 * `BoneLayer.pointWeights` içinde bu kimlikle durur. Izgara resmin boyutundan çıktığı için
 * resim aynı boyutta kaldıkça kimlikler de aynı kalır.
 */
export function imageGridPointId(layerId: Id, k: number): Id {
  return `${layerId}#${k}`;
}

/** Izgaranın `k`. noktasının resimdeki (katman koordinatındaki) dinlenme yeri. */
function imageGridPoint(width: number, height: number, cols: number, rows: number, k: number) {
  const i = k % (cols + 1);
  const j = Math.floor(k / (cols + 1));
  return { x: (width * i) / cols, y: (height * j) / rows };
}

/**
 * Resmin bükülmüş ızgarası: esnek bağlıysa (v2.3) her ızgara noktası kemiklerin ağırlıklı
 * dönüşümünü izler, üstünde warp varsa ardından bükülür. İkisi de yoksa `null` (düz çizilir).
 */
function imageMesh(
  width: number,
  height: number,
  matrix: Mat2D,
  warps: readonly ActiveWarp[],
  bones: ImageBoneDeforms | null,
): ImageMesh | null {
  const spaces = warpSpaces(matrix, warps);
  if (!spaces && !bones) return null;
  const { cols, rows } = bones ?? imageGrid(width, height);
  const points: Vec2[] = [];
  const count = (cols + 1) * (rows + 1);
  for (let k = 0; k < count; k++) {
    const p = imageGridPoint(width, height, cols, rows, k);
    const deform = bones?.deforms[k] ?? IDENTITY;
    points.push(transformPoint(spaces ? warped(spaces, deform, p) : deform, p));
  }
  return { cols, rows, points };
}

/** Esnek bağlı resmin ızgara noktalarının kemik dönüşümleri, katman koordinatında. */
interface ImageBoneDeforms {
  readonly cols: number;
  readonly rows: number;
  /** Izgara sırasıyla (satır satır); etkilenmeyen nokta için `null`. */
  readonly deforms: readonly (Mat2D | null)[];
  /** Izgara noktalarının ağırlıkları, aynı sırayla. */
  readonly weights: readonly BoneWeights[];
}

interface ImageWeightCache {
  readonly bones: readonly Bone[];
  readonly painted: Readonly<Record<Id, BoneWeights>>;
  readonly ids: readonly Id[] | null;
  readonly rigRest: Mat2D;
  readonly weights: readonly BoneWeights[];
}

/** Esnek bağlı resmin ızgara ağırlıkları dinlenme duruşuna bağlıdır; kareyle değişmez. */
const imageWeightCache = new WeakMap<Layer, ImageWeightCache>();

function imageGridWeights(
  layer: Layer & { width: number; height: number },
  cols: number,
  rows: number,
  rig: Rig,
  ids: readonly Id[] | null,
  rigRest: Mat2D,
): readonly BoneWeights[] {
  const cached = imageWeightCache.get(layer);
  if (
    cached &&
    cached.bones === rig.bones &&
    cached.painted === rig.pointWeights &&
    cached.ids === ids &&
    sameMatrix(cached.rigRest, rigRest)
  ) {
    return cached.weights;
  }
  const segments = weightSegments(rig.bones, rig.rest, ids);
  const weights: BoneWeights[] = [];
  const count = (cols + 1) * (rows + 1);
  for (let k = 0; k < count; k++) {
    // Boyanmış ağırlık (v2.14) otomatiğin yerine geçer.
    const painted = rig.pointWeights[imageGridPointId(layer.id, k)];
    if (painted) {
      weights.push(normalizeWeights(painted));
      continue;
    }
    const p = imageGridPoint(layer.width, layer.height, cols, rows, k);
    weights.push(autoWeights(transformPoint(rigRest, p), segments));
  }
  imageWeightCache.set(layer, {
    bones: rig.bones,
    painted: rig.pointWeights,
    ids,
    rigRest,
    weights,
  });
  return weights;
}

/**
 * Esnek bağlı resim ya da raster katmanının (v2.3) ızgara noktalarının kemik dönüşümleri;
 * vektör noktaları gibi yakındaki kemiklerin uzaklığa göre ağırlıklı karışımı. Bağlı değilse
 * `null`.
 */
function imageBoneDeforms(
  layer: Layer & { width: number; height: number },
  matrix: Mat2D,
  rigRest: Mat2D,
  rig: Rig | null,
): ImageBoneDeforms | null {
  const ids = rig?.flexiBindings[layer.id];
  if (!rig || ids === undefined) return null;
  const inverse = invert(matrix);
  if (!inverse) return null;
  const { cols, rows } = imageGrid(layer.width, layer.height);
  const weights = imageGridWeights(layer, cols, rows, rig, ids, rigRest);
  const perBone = new Map<Id, Mat2D>();
  for (const id of rig.deforms.keys()) {
    const world = worldDeform(rig, id);
    if (world) perBone.set(id, multiply(inverse, multiply(world, matrix)));
  }
  return { cols, rows, deforms: weights.map((w) => blendDeforms(w, perBone)), weights };
}

/** Kemik katmanı koordinatındaki dönüşümü dünya koordinatına taşır: W · D · W⁻¹. */
function worldDeform(rig: Rig, boneId: Id): Mat2D | null {
  const deform = rig.deforms.get(boneId);
  return deform ? multiply(rig.world, multiply(deform, rig.inverse)) : null;
}

/**
 * Esneme ve basılma: kemik koordinatında boy oranı kadar uzama, `volume` kadar dik basılma.
 * Esnemesi kapalı ya da boyu değişmemiş kemikte birim matris.
 */
function squashOf(bone: Bone | undefined, resolved: ResolvedBone): Mat2D {
  if (!bone?.squash || bone.length <= 0) return IDENTITY;
  const stretch = resolved.values.length / bone.length;
  if (!(stretch > 0) || Math.abs(stretch - 1) < 1e-9) return IDENTITY;
  const volume = Math.min(1, Math.max(0, bone.squash.volume));
  return scaling(stretch, stretch ** -volume);
}

function createRig(
  layer: Layer & { type: "bone" },
  world: Mat2D,
  bones: readonly ResolvedBone[],
  hidden: ReadonlySet<Id>,
): Rig {
  const deforms = new Map<Id, Mat2D>();
  const stored = new Map(layer.bones.map((b) => [b.id, b]));
  for (const bone of bones) {
    const restInverse = invert(bone.restMatrix);
    // Etkin olmayan setin kemiği çizimleri oynatmaz (dinlenme duruşunda kalırlar).
    if (!restInverse || bone.inactive) continue;
    deforms.set(
      bone.id,
      multiply(multiply(bone.matrix, squashOf(stored.get(bone.id), bone)), restInverse),
    );
  }
  return {
    world,
    inverse: invert(world) ?? IDENTITY,
    deforms,
    layerBindings: layer.layerBindings ?? {},
    pointBindings: layer.pointBindings ?? {},
    flexiBindings: layer.flexiBindings ?? {},
    pointWeights: layer.pointWeights ?? {},
    bones: layer.bones,
    rest: new Map(bones.map((b) => [b.id, b.restMatrix])),
    hidden,
  };
}

interface AutoWeightCache {
  readonly bones: readonly Bone[];
  readonly ids: readonly Id[] | null;
  readonly rigRest: Mat2D;
  readonly weights: ReadonlyMap<Id, BoneWeights>;
}

/**
 * Esnek bağlı katmanın otomatik ağırlıkları dinlenme duruşuna bağlıdır, kareyle değişmez;
 * katman, kemikler ve dinlenme matrisi aynı kaldıkça yeniden hesaplanmaz. Önbellek sonucu
 * değiştirmez (`evaluate` saf kalır).
 */
const autoWeightCache = new WeakMap<Layer, AutoWeightCache>();

function sameMatrix(a: Mat2D, b: Mat2D): boolean {
  return a.every((v, i) => v === b[i]);
}

function flexiWeights(
  layer: Layer & { type: "vector" },
  rig: Rig,
  ids: readonly Id[] | null,
  rigRest: Mat2D,
): ReadonlyMap<Id, BoneWeights> {
  const cached = autoWeightCache.get(layer);
  if (
    cached &&
    cached.bones === rig.bones &&
    cached.ids === ids &&
    sameMatrix(cached.rigRest, rigRest)
  ) {
    return cached.weights;
  }
  const segments = weightSegments(rig.bones, rig.rest, ids);
  const weights = new Map<Id, BoneWeights>();
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        weights.set(point.id, autoWeights(transformPoint(rigRest, point), segments));
      }
    }
  }
  autoWeightCache.set(layer, { bones: rig.bones, ids, rigRest, weights });
  return weights;
}

interface PointDeforms {
  readonly deforms: ReadonlyMap<Id, Mat2D>;
  readonly weights: ReadonlyMap<Id, BoneWeights>;
}

const NO_DEFORMS: PointDeforms = { deforms: new Map(), weights: new Map() };

/**
 * Vektör katmanındaki kemiklerden etkilenen noktaların katman koordinatındaki dönüşümleri.
 * Öncelik: katı bağlama, sonra boyanmış ağırlıklar, sonra katmanın esnek bağlaması.
 */
function pointDeformsFor(
  layer: Layer & { type: "vector" },
  matrix: Mat2D,
  rigRest: Mat2D,
  rig: Rig | null,
): PointDeforms {
  if (!rig) return NO_DEFORMS;
  const inverse = invert(matrix);
  if (!inverse) return NO_DEFORMS;
  const flexi = rig.flexiBindings[layer.id];
  const auto = flexi === undefined ? null : flexiWeights(layer, rig, flexi, rigRest);
  // Kemik dönüşümleri bu katmanın koordinatında (L⁻¹ · W·D·W⁻¹ · L); gerekince bir kez.
  let perBone: Map<Id, Mat2D> | null = null;
  const layerDeforms = (): Map<Id, Mat2D> => {
    if (perBone) return perBone;
    const built = new Map<Id, Mat2D>();
    for (const id of rig.deforms.keys()) {
      const world = worldDeform(rig, id);
      if (world) built.set(id, multiply(inverse, multiply(world, matrix)));
    }
    perBone = built;
    return built;
  };
  const deforms = new Map<Id, Mat2D>();
  const weights = new Map<Id, BoneWeights>();
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        const rigid = rig.pointBindings[point.id];
        if (rigid !== undefined) {
          const m = layerDeforms().get(rigid);
          if (m) deforms.set(point.id, m);
          weights.set(point.id, { [rigid]: 1 });
          continue;
        }
        const painted = rig.pointWeights[point.id];
        const w = painted ? normalizeWeights(painted) : auto?.get(point.id);
        if (!w) continue;
        weights.set(point.id, w);
        const m = blendDeforms(w, layerDeforms());
        if (m) deforms.set(point.id, m);
      }
    }
  }
  return { deforms, weights };
}

/**
 * Kemikle sürülen switch'in alt katmanı: sürücü kemiğin ana kanallardaki açısı aralıkta
 * alt katmanlardan birini seçer (paneldeki sırayla, üstteki önce). Kemik yoksa `undefined`.
 */
export function drivenSwitchChild(
  doc: KareDocument,
  layer: Layer & { type: "switch" },
  frame: number,
  bones: ReadonlyMap<Id, OwnedBone> = bonesWithOwners(doc.layers),
): Id | null | undefined {
  const driver = layer.driver;
  const owned = driver && bones.get(driver.boneId);
  if (!driver || !owned) return undefined;
  const ordered = [...layer.children].reverse();
  if (ordered.length === 0) return null;
  const angle = driverAngle(doc, owned, frame);
  const span = driver.to - driver.from;
  const t = span === 0 ? 0 : Math.min(1, Math.max(0, (angle - driver.from) / span));
  return ordered[Math.min(ordered.length - 1, Math.floor(t * ordered.length))]?.id ?? null;
}

/** Switch katmanında bu karede görünen alt katman (kemik sürücüsü, kanal ya da kayıt). */
export function switchChildAt(
  doc: KareDocument,
  layer: Layer & { type: "switch" },
  frame: number,
): Id | null {
  const skin = skinChoiceFor(doc, layer.id);
  if (skin !== undefined) return skin;
  const driven = drivenSwitchChild(doc, layer, frame);
  return driven === undefined ? activeSwitchChild(layer, doc.animation, frame) : driven;
}

/** Kemikle sürülen bütün switch katmanlarının bu karedeki alt katmanı. */
function drivenSwitches(doc: KareDocument, frame: number): Map<Id, Id | null> {
  const out = new Map<Id, Id | null>();
  let bones: Map<Id, OwnedBone> | null = null;
  const walk = (layers: readonly Layer[]) => {
    for (const layer of layers) {
      if (layer.type === "switch" && layer.driver) {
        bones ??= bonesWithOwners(doc.layers);
        const child = drivenSwitchChild(doc, layer, frame, bones);
        if (child !== undefined) out.set(layer.id, child);
      }
      if ("children" in layer) walk(layer.children);
    }
  };
  walk(doc.layers);
  return out;
}

/** Katmanların geçerli derinliği: kendi değeri, yoksa en yakın üstününki (yoksa 1). */
function parallaxOf(layers: readonly Layer[], out = new Map<Id, number>(), inherited = 1) {
  for (const layer of layers) {
    const p = layer.parallax ?? inherited;
    out.set(layer.id, p);
    if ("children" in layer) parallaxOf(layer.children, out, p);
  }
  return out;
}

/**
 * Derinliği olan katmanların matrislerine düzeltme ekler: kamera bu katman için oranlanmış
 * gibi görünür (kayma, dönme × oran; yakınlık ^ oran). Düzeltme dünyada katı bir dönüşüm
 * olduğu için kemik, bağ ve warp deformasyonları (katman koordinatında) bozulmaz.
 */
function applyParallax(
  doc: KareDocument,
  camera: CameraSettings,
  view: Mat2D,
  layers: ResolvedLayer[],
) {
  const depth = parallaxOf(doc.layers);
  const inverse = invert(view);
  if (!inverse) return;
  const fixes = new Map<number, Mat2D>();
  const fixFor = (p: number) => {
    let fix = fixes.get(p);
    if (!fix) {
      const scaled = {
        x: camera.x * p,
        y: camera.y * p,
        zoom: camera.zoom ** p,
        rotation: camera.rotation * p,
      };
      fix = multiply(cameraMatrix(doc.meta, scaled), inverse);
      fixes.set(p, fix);
    }
    return fix;
  };
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    // Sembol içeriği örneğin derinliğini alır.
    const owner = layer?.id.split(SYMBOL_ID_SEPARATOR)[0];
    const p = layer ? (depth.get(layer.id) ?? (owner ? depth.get(owner) : undefined) ?? 1) : 1;
    if (!layer || p === 1) continue;
    const cameraFix = fixFor(p);
    layers[i] = { ...layer, matrix: multiply(cameraFix, layer.matrix), cameraFix };
  }
}

/** Kimliği verilen katmanın yol izleme ayarı (ağaçta arar). */
function findFollow(layers: readonly Layer[], id: Id): FollowPath | undefined {
  for (const layer of layers) {
    if (layer.id === id) return layer.followPath;
    if ("children" in layer) {
      const found = findFollow(layer.children, id);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * Yol izleyen katmanın dönüşümü: katmanın çiziminin ortası (kurulum duruşundaki sınır kutusu;
 * çizim yoksa pivot) yol noktasına gelir, kayıtlı X/Y kayma olarak eklenir; `orient` açıksa
 * yolun yönü açıya eklenir. Yol bulunamazsa dönüşüm aynen kalır.
 */
function onPath(
  layer: Layer,
  shown: LayerTransform,
  follow: FollowPath,
  progress: number,
  parent: ParentState,
): LayerTransform {
  const pathLayer = parent.paths?.get(follow.layerId);
  const contour = pathLayer?.shapes.find((s) => s.id === follow.shapeId)?.contours[0];
  if (!pathLayer || !contour) return shown;
  const pose = pathPose(contour, pathLayer.matrix, progress);
  const inverse = invert(parent.matrix);
  if (!pose || !inverse) return shown;
  const local = transformPoint(inverse, pose.point);
  // Üst katmanın dönüşünü çıkar: yön üstün koordinatında ölçülür.
  const [a, b] = parent.matrix;
  const parentAngle = Math.atan2(b, a);
  const rotation = follow.orient
    ? shown.rotation + ((pose.angle - parentAngle) * 180) / Math.PI
    : shown.rotation;
  // Çizimin ortası, pivota göre; katmanın dönüşü ve ölçeğiyle birlikte hesaba katılır.
  const bounds = layerLocalBounds(layer, parent.doc.symbols);
  const anchor = bounds
    ? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
    : { x: shown.pivotX, y: shown.pivotY };
  const vx = (anchor.x - shown.pivotX) * shown.scaleX;
  const vy = (anchor.y - shown.pivotY) * shown.scaleY;
  const r = (rotation * Math.PI) / 180;
  const offset = { x: Math.cos(r) * vx - Math.sin(r) * vy, y: Math.sin(r) * vx + Math.cos(r) * vy };
  return {
    ...shown,
    x: local.x - shown.pivotX - offset.x + shown.x,
    y: local.y - shown.pivotY - offset.y + shown.y,
    rotation,
  };
}

/** Katmanın gördüğü kare: üstün karesi, katmanın zaman kaydırması ve hızıyla. */
export function timedFrame(layer: Layer, parentFrame: number): number {
  const t = layer.timing;
  return t ? (parentFrame - t.offset) * t.speed : parentFrame;
}

function resolveLayers(
  layers: readonly Layer[],
  parent: ParentState,
  animation: Animation,
  parentFrame: number,
  actives: readonly ActiveAction[],
  out: ResolvedLayer[],
): void {
  for (const layer of layers) {
    // Katman zamanı: katman ve altındakiler kendi karelerini görür.
    const frame = timedFrame(layer, parentFrame);
    const {
      transform,
      opacity: ownOpacity,
      path: progress,
      reveal,
    } = evaluateLayerProperties(animation, layer, frame);
    const deltas = actives.length === 0 ? {} : layerActionDeltas(actives, layer.id);
    let shown: LayerTransform = {
      ...transform,
      x: transform.x + (deltas.x ?? 0),
      y: transform.y + (deltas.y ?? 0),
      rotation: transform.rotation + (deltas.rotation ?? 0),
      scaleX: transform.scaleX + (deltas.scaleX ?? 0),
      scaleY: transform.scaleY + (deltas.scaleY ?? 0),
    };
    if (layer.followPath && parent.paths) {
      shown = onPath(layer, shown, layer.followPath, progress + (deltas.path ?? 0), parent);
    }
    const opacity = Math.min(1, Math.max(0, ownOpacity + (deltas.opacity ?? 0)));
    let matrix = multiply(parent.matrix, layerMatrix(shown));
    const rigRest = parent.rig
      ? multiply(
          parent.rigRest,
          layerMatrix(evaluateLayerProperties(animation, layer, 0).transform),
        )
      : IDENTITY;
    // Kemiğe bağlı katman bütün olarak kemikle taşınır.
    const boundTo = parent.rig?.layerBindings[layer.id];
    const deform = boundTo === undefined || !parent.rig ? null : worldDeform(parent.rig, boundTo);
    if (deform) matrix = multiply(deform, matrix);
    // Görünürlük anahtarı (v2.23) ve katmanı taşıyan kemiğin gizlenmesi.
    const hiddenByBone = boundTo !== undefined && parent.rig?.hidden.has(boundTo) === true;
    const base = {
      id: layer.id,
      parentId: parent.id,
      visible:
        parent.visible &&
        layer.visible &&
        !hiddenByBone &&
        keyedVisible(animation, layer.id, frame),
      guide: parent.guide || layer.guide === true,
      opacity: parent.opacity * opacity,
      ownOpacity,
      transform,
      matrix,
      blend: layer.blend ?? "normal",
      effects: evaluateLayerEffects(animation, layer, frame),
    };
    const state: ParentState = {
      ...base,
      rig: parent.rig,
      rigRest,
      warps: parent.warps,
      paths: parent.paths,
      drivenSwitches: parent.drivenSwitches,
      boneSet: parent.boneSet,
      skins: withSkinChoices(parent.skins, layer),
      doc: parent.doc,
      symbolStack: parent.symbolStack,
    };
    switch (layer.type) {
      case "vector": {
        const bound = pointDeformsFor(layer, matrix, rigRest, parent.rig);
        const weights = bound.weights;
        const pointOffsets = pointOffsetsFor(layer, actives);
        const deforms = withWarps(
          layer,
          matrix,
          animation,
          frame,
          pointOffsets,
          bound.deforms,
          parent.warps,
        );
        out.push({
          ...base,
          kind: "vector",
          shapes: withoutHiddenShapes(
            resolveShapes(layer.shapes, animation, frame, deforms, pointOffsets),
            layer.shapes,
            parent.rig,
          ),
          pointDeforms: deforms,
          boneWeights: weights,
          pointOffsets,
          patch: layer.patch === true,
          text: layer.text ? { ...layer.text, reveal: Math.min(1, Math.max(0, reveal)) } : null,
          note: layer.note ?? null,
        });
        break;
      }
      case "image": {
        const { src, width, height } = layer;
        const bones = imageBoneDeforms(layer, matrix, rigRest, parent.rig);
        const mesh = imageMesh(width, height, matrix, parent.warps, bones);
        out.push({
          ...base,
          kind: "image",
          src,
          width,
          height,
          mesh,
          ...(bones ? { boneWeights: bones.weights } : {}),
        });
        break;
      }
      case "particles": {
        // Benzetim katmanın kendi zamanında (katman zamanı ve hızı da uygulanır).
        const fps = Math.max(1, parent.doc.meta.fps);
        // Canlandırılmış sıklık (v2.24): doğumlar sıklığın zaman içindeki toplamını izler.
        const rate = animation.layers[layer.id]?.rate;
        const births = rate
          ? channelBirths(rate, fps, `layer:${layer.id}:rate`, layer.particles)
          : undefined;
        const sprite = particleSprite(parent.doc, layer.particles.sprite, animation, frame);
        // Canlı şekil yayıcı (v2.25): kaynak şekillerin bu karedeki hali.
        const emitterShape = liveEmitterShape(parent.doc, layer, animation, frame);
        const settings =
          emitterShape === layer.particles.emitterShape
            ? layer.particles
            : { ...layer.particles, emitterShape };
        out.push({
          ...base,
          kind: "particles",
          shape: layer.particles.shape,
          particles: simulateParticles(settings, frame / fps, births),
          ...(sprite ? { sprite } : {}),
        });
        break;
      }
      case "raster": {
        // Raster katmanı, görünen çiziminin resmi olarak çözülür; renderer ve dışa aktarma onu
        // resim katmanı gibi çizer (warp bükümü dahil). Boş çizimin resmi yoktur.
        const drawingId = activeRasterDrawing(layer, animation, frame);
        const src = layer.drawings.find((d) => d.id === drawingId)?.src ?? "";
        const { width, height } = layer;
        const bones = imageBoneDeforms(layer, matrix, rigRest, parent.rig);
        const mesh = imageMesh(width, height, matrix, parent.warps, bones);
        out.push({
          ...base,
          kind: "image",
          src,
          width,
          height,
          mesh,
          drawingId,
          ...(bones ? { boneWeights: bones.weights } : {}),
        });
        break;
      }
      case "symbol": {
        // Sembol örneği bir grup gibi çözülür; içeriği sembolün kendi karesinde ve kendi
        // kanallarıyla, kimlikleri örneğe göre öneklenerek (aynı sembolün birden çok örneği
        // olabilir). İç içe semboller (v2.4) aynı biçimde; içteki kimlikler dıştakiyle de
        // öneklenir (`dış/iç/katman`). Kendini içeren sembol çizilmez.
        out.push({ ...base, kind: "group", mask: null, symbolId: layer.symbolId });
        const nestable =
          !parent.symbolStack.includes(layer.symbolId) &&
          parent.symbolStack.length < MAX_SYMBOL_DEPTH;
        const def = nestable ? findSymbol(parent.doc, layer.symbolId) : undefined;
        if (!def) break;
        const local = symbolFrame(frame, def.duration, layer.loop !== false);
        const view = symbolDocument(parent.doc, def);
        const inner: ResolvedLayer[] = [];
        resolveLayers(
          def.layers,
          {
            ...state,
            doc: view,
            symbolStack: [...parent.symbolStack, def.id],
            paths: null,
            boneSet: null,
            drivenSwitches: drivenSwitches(view, local),
          },
          def.animation,
          local,
          [],
          inner,
        );
        for (const l of inner) {
          out.push({
            ...l,
            id: symbolContentId(layer.id, l.id),
            parentId:
              l.parentId === layer.id ? layer.id : symbolContentId(layer.id, l.parentId ?? ""),
          });
        }
        break;
      }
      case "group":
        out.push({ ...base, kind: "group", mask: layer.mask ?? null });
        resolveLayers(childrenAt(layer, animation, frame), state, animation, frame, actives, out);
        break;
      case "switch": {
        // Kemik setiyle aynı adlı alt katman, set değişince kendiliğinden seçilir (Vitruvian).
        const setChild =
          parent.boneSet === null
            ? undefined
            : layer.children.find((c) => c.name === parent.boneSet)?.id;
        // Kostüm (v2.12) her şeyden önce gelir: seçtiği switch anahtarlarını izlemez.
        const skinChild = parent.skins.get(layer.id);
        const activeChildId =
          skinChild !== undefined && layer.children.some((c) => c.id === skinChild)
            ? skinChild
            : parent.drivenSwitches.has(layer.id)
              ? (parent.drivenSwitches.get(layer.id) ?? null)
              : (setChild ?? activeSwitchChild(layer, animation, frame));
        out.push({ ...base, kind: "switch", activeChildId });
        // Seçili olmayan alt katmanlar da çözülür (düzenlenebilsinler) ama görünmez.
        for (const child of layer.children) {
          const visible = state.visible && child.id === activeChildId;
          resolveLayers([child], { ...state, visible }, animation, frame, actives, out);
        }
        break;
      }
      case "warp": {
        const pointOffsets = pointOffsetsFor(layer, actives);
        const points = layer.mesh.points.map((p) => {
          const position = animatedPosition(p, animation, frame, pointOffsets);
          return position.x === p.x && position.y === p.y ? p : { ...p, ...position };
        });
        const mesh = points.every((p, i) => p === layer.mesh.points[i])
          ? layer.mesh
          : { ...layer.mesh, points };
        out.push({ ...base, kind: "warp", mesh, pointOffsets });
        const field = warpField(mesh, mesh.points);
        const warps = field
          ? [...parent.warps, { field, world: matrix, inverse: invert(matrix) ?? IDENTITY }]
          : parent.warps;
        resolveLayers(
          childrenAt(layer, animation, frame),
          { ...state, warps },
          animation,
          frame,
          actives,
          out,
        );
        break;
      }
      case "bone": {
        const activeSet = activeBoneSet(layer, animation, frame);
        const paths =
          parent.paths && layer.bones.some((b) => b.constraints?.path)
            ? bonePathContext(parent.paths, matrix, animation, frame)
            : undefined;
        const bones = resolveBones(layer.bones, animation, frame, actives, activeSet, layer, paths);
        out.push({ ...base, kind: "bone", bones });
        // İç içe kemik katmanında alt katmanlar en yakın iskelete bağlanır.
        const rig = createRig(layer, matrix, bones, hiddenBones(layer, animation, frame));
        resolveLayers(
          childrenAt(layer, animation, frame),
          { ...state, rig, rigRest: IDENTITY, boneSet: activeSet },
          animation,
          frame,
          actives,
          out,
        );
        break;
      }
    }
  }
}

/**
 * Saf fonksiyon: aynı doküman ve kare her zaman aynı sahneyi verir. Kanallar bu karedeki
 * değerlerine çözülür, katman dönüşümleri birleştirilir ve otomatik kollar hesaplanır.
 * Kare tam sayı olmak zorunda değildir (ara değer).
 */
export function evaluate(doc: KareDocument, frame: number): ResolvedScene {
  const scene = evaluateFrame(doc, frame);
  let depth = 0;
  for (const layer of scene.layers) {
    if (layer.visible) depth = Math.max(depth, layer.effects?.motionBlur ?? 0);
  }
  depth = Math.min(depth, Math.floor(frame));
  if (depth <= 0) return scene;
  const trails: ResolvedScene[] = [];
  for (let k = 1; k <= depth; k++) trails.push(evaluateFrame(doc, frame - k));
  return { ...scene, trails };
}

/** Tek karenin sahnesi (hareket bulanıklığı izleri olmadan). */
function evaluateFrame(doc: KareDocument, frame: number): ResolvedScene {
  const layers: ResolvedLayer[] = [];
  // Kamera kök matristir: bütün katmanlar kameranın gördüğü gibi çözülür.
  const camera = evaluateCamera(doc, frame);
  const view = isCameraIdle(doc) ? IDENTITY : cameraMatrix(doc.meta, camera);
  const root: ParentState = {
    id: null,
    matrix: view,
    opacity: 1,
    visible: true,
    guide: false,
    rig: null,
    rigRest: IDENTITY,
    warps: [],
    paths: null,
    drivenSwitches: drivenSwitches(doc, frame),
    boneSet: null,
    skins: new Map(),
    doc,
    symbolStack: [],
  };
  // Aksiyonların karesi bir kez, ana kanallardaki sürücü açılarından hesaplanır.
  const actives = activeActions(doc, frame);
  resolveLayers(doc.layers, root, doc.animation, frame, actives, layers);
  // Yol izleyen katman ya da yol kısıtlı kemik (v2.15) varsa ikinci geçiş: yollar ilk
  // geçişteki hallerinden okunur.
  if (layers.some((l) => findFollow(doc.layers, l.id)) || hasBonePaths(doc)) {
    const paths = new Map<Id, ResolvedVectorLayer>();
    for (const l of layers) if (l.kind === "vector") paths.set(l.id, l);
    layers.length = 0;
    resolveLayers(doc.layers, { ...root, paths }, doc.animation, frame, actives, layers);
  }
  const brushes = new Map(doc.brushes.map((b) => [b.id, b.src]));
  const textures = new Map((doc.textures ?? []).map((t) => [t.id, t.src]));
  if (view !== IDENTITY) applyParallax(doc, camera, view, layers);
  return {
    frame,
    width: doc.meta.width,
    height: doc.meta.height,
    layers,
    brushes,
    textures,
    camera,
    cameraMatrix: view,
  };
}
