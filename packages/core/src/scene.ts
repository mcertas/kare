import { childrenAt } from "./layer-order";
import { skinChoiceFor, withSkinChoices } from "./skins";

import { IDENTITY, invert, multiply, transformPoint, type Mat2D } from "@kare/geometry";
import {
  activeActions,
  layerActionDeltas,
  bonesWithOwners,
  driverAngle,
  type ActiveAction,
  type OwnedBone,
} from "./actions";
import { channelValue, evaluateLayerProperties } from "./animation";

import { cameraMatrix, evaluateCamera, isCameraIdle } from "./camera";
import { type CameraSettings } from "./document";
import type { FollowPath, Animation, KareDocument, Layer, LayerTransform } from "./document";
import type { Id } from "./ids";
import { layerLocalBounds, layerMatrix } from "./layers";

import { pathPose } from "./follow";

import { warpField, warpPoints, withWarpPoints } from "./warp";
import {
  findSymbol,
  SYMBOL_ID_SEPARATOR,
  symbolContentId,
  symbolDocument,
  symbolFrame,
} from "./symbol-view";
import { evaluateLayerEffects } from "./effects";
import { channelBirths, simulateParticles } from "./particles";
import { hiddenBones, keyedVisible } from "./visibility";
import {
  type ResolvedVectorLayer,
  MAX_SYMBOL_DEPTH,
  type ResolvedLayer,
  type ResolvedScene,
} from "./scene-types";
export { MAX_SYMBOL_DEPTH, IMAGE_WARP_CELLS } from "./scene-types";
export type {
  ResolvedShape,
  ResolvedVectorLayer,
  ImageMesh,
  ResolvedImageLayer,
  ResolvedGroupLayer,
  ResolvedBone,
  ResolvedBoneLayer,
  ResolvedSwitchLayer,
  ResolvedWarpLayer,
  ResolvedParticleLayer,
  ResolvedParticleSprite,
  ResolvedLayer,
  ResolvedScene,
} from "./scene-types";
import {
  animatedPosition,
  pointOffsetsFor,
  resolveShapes,
  withoutHiddenShapes,
} from "./scene-shapes";
import { liveEmitterShape, particleSprite } from "./scene-particles";
import { activeBoneSet, resolveBones, hasBonePaths, bonePathContext } from "./scene-bones";
export { activeBoneSet, bonesAtFrame, bonePhysicsAt, bonePathContextAt } from "./scene-bones";
import {
  type ParentState,
  withWarps,
  imageMesh,
  imageBoneDeforms,
  worldDeform,
  createRig,
  pointDeformsFor,
} from "./scene-deform";
export { imageGridPointId } from "./scene-deform";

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
        const stored = warpPoints(layer.mesh);
        const points = stored.map((p) => {
          const position = animatedPosition(p, animation, frame, pointOffsets);
          return position.x === p.x && position.y === p.y ? p : { ...p, ...position };
        });
        const mesh = points.every((p, i) => p === stored[i])
          ? layer.mesh
          : withWarpPoints(layer.mesh, points);
        out.push({ ...base, kind: "warp", mesh, pointOffsets });
        const field = warpField(layer.mesh, points);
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
