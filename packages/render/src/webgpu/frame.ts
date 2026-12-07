// WebGPU çizicisinin çizim listesi (renderer.ts'ten ayrıldı): sahne her karede boyalar,
// şablon/kaplama geometrisi, resim ve damga örnekleri, efekt kayıtları ve işlem listesine (ops)
// çevrilir; Canvas2D'deki drawScene'in karşılığı. Tamponlar ve dokular çizicinin kendisinden
// (`FrameEnv`) gelir; `render()` listeyi kodlar.

import type { BrushImage } from "../brushes";
import type { Label } from "./textures";
import {
  particleMatrix,
  hasVariableWidth,
  hasColorEffects,
  noteBoxSize,
  strokeOutline,
  strokeRuns,
  type Contour,
  type NoteContent,
  type ResolvedLayer,
  type ResolvedScene,
  type ResolvedShape,
  type ShapeStyle,
  type TextContent,
} from "@kare/core";
import {
  invert,
  multiply,
  rotation,
  scaling,
  translation,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import { shapeDualStamps, shapeStamps } from "../brushes";
import { drawBrushStamps, type GrainImages } from "../grain";

/** Nesneye kalıcı bir numara (önbellek anahtarı için; nesne değişince numara da değişir). */
const objectKeys = new WeakMap<object, number>();
let nextObjectKey = 1;
function objectKey(value: object): number {
  let key = objectKeys.get(value);
  if (key === undefined) {
    key = nextObjectKey++;
    objectKeys.set(value, key);
  }
  return key;
}
import { drawNote, drawText, textFont, withGuides, type Canvas2DTheme } from "../canvas2d";

import { type Viewport } from "../viewport";
import { parseColor, type RGBA } from "./color";
import type { FloatList } from "./geometry";
import {
  boundsOf,
  FLATTEN_TOLERANCE,
  flattenContour,
  flattenInLayer,
  matrixScale,
  pushFan,
  strokePolyline,
  transformPolygon,
  type Box,
} from "./geometry";
import { FX_FLOATS, PAINT_FLOATS } from "./shaders";
import { PARTICLE_FLOATS } from "./pipelines";
import { type TextureEntry } from "./textures";
import { type Op, MAX_BLUR_TAPS, PARTICLE_KIND, isContainer, BLEND } from "./ops";

/** createFrameBuilder'ın kullandığı, çizicinin kendi değerleri. */
export interface FrameEnv {
  readonly paints: FloatList;
  readonly imageTexture: (src: string, repeat: boolean) => TextureEntry | null;
  readonly stops: FloatList;
  readonly coverVerts: FloatList;
  readonly stencilVerts: FloatList;
  readonly ops: Op[];
  readonly imageVerts: FloatList;
  readonly fxData: FloatList;
  readonly surface: () => { width: number; height: number };
  readonly brushes: {
    tip: (id: string) => BrushImage | null;
    tinted(id: string, color: string): BrushImage | null;
    forget(id: string): void;
  };
  /** Fırça dokularının maskeleri (v2.26). */
  readonly grains: GrainImages;
  readonly tipTexture: (image: BrushImage) => TextureEntry;
  readonly stampVerts: FloatList;
  readonly measure: OffscreenCanvasRenderingContext2D | null;
  readonly label: (
    key: string,
    box: { x: number; y: number; w: number; h: number },
    s: number,
    paint: (ctx: OffscreenCanvasRenderingContext2D) => void,
  ) => Label | null;
  readonly particleVerts: FloatList;
  readonly output: boolean;
  readonly theme: Canvas2DTheme;
}

export function createFrameBuilder(env: FrameEnv) {
  const {
    paints,
    imageTexture,
    stops,
    coverVerts,
    stencilVerts,
    ops,
    imageVerts,
    fxData,
    surface,
    brushes,
    grains,
    tipTexture,
    stampVerts,
    measure,
    label,
    particleVerts,
    output,
    theme,
  } = env;
  // --- Boyalar ---
  /** Boya kaydı ekler, sırasını döndürür. */
  const addPaint = (values: {
    color?: RGBA;
    kind?: number;
    firstStop?: number;
    stopCount?: number;
    opacity: number;
    inv?: Mat2D;
    size?: readonly [number, number];
    geo?: readonly [number, number, number, number];
    sigma?: number;
  }): number => {
    const c = values.color ?? [0, 0, 0, 1];
    const inv = values.inv ?? [1, 0, 0, 1, 0, 0];
    const geo = values.geo ?? [0, 0, 0, 0];
    const sz = values.size ?? [1, 1];
    paints.push(
      c[0],
      c[1],
      c[2],
      c[3] * values.opacity,
      values.kind ?? 0,
      values.firstStop ?? 0,
      values.stopCount ?? 0,
      values.opacity,
      inv[0],
      inv[1],
      inv[2],
      inv[3],
      inv[4],
      inv[5],
      sz[0],
      sz[1],
      geo[0],
      geo[1],
      geo[2],
      geo[3],
      values.sigma ?? 0,
      0,
      0,
      0,
    );
    return paints.length / PAINT_FLOATS - 1;
  };
  const solid = (color: string, opacity: number) => addPaint({ color: parseColor(color), opacity });

  /** Şeklin dolgu boyası (doku → gradyan → düz renk, Canvas2D'deki `fillPaint` sırası). */
  const fillPaint = (
    style: ShapeStyle,
    fill: string,
    m: Mat2D,
    opacity: number,
    scene: ResolvedScene,
  ): { paint: number; texture: GPUBindGroup | null } => {
    const texture = style.fillTexture;
    const src = texture && scene.textures.get(texture.textureId);
    const entry = src ? imageTexture(src, true) : null;
    if (texture && entry) {
      const pattern = multiply(
        multiply(
          translation(texture.x ?? 0, texture.y ?? 0),
          rotation((texture.angle * Math.PI) / 180),
        ),
        scaling(texture.scale),
      );
      const inv = invert(multiply(m, pattern));
      if (inv) {
        return {
          paint: addPaint({ kind: 3, opacity, inv, size: [entry.width, entry.height] }),
          texture: entry.group,
        };
      }
    }
    const gradient = style.fillGradient;
    const inv = invert(m);
    if (gradient && gradient.stops.length >= 2 && inv) {
      const firstStop = stops.length / 8;
      for (const stop of gradient.stops) {
        const c = parseColor(stop.color);
        stops.push(c[0], c[1], c[2], c[3], Math.min(1, Math.max(0, stop.offset)), 0, 0, 0);
      }
      const { from, to } = gradient;
      const radial = gradient.type === "radial";
      return {
        paint: addPaint({
          kind: radial ? 2 : 1,
          firstStop,
          stopCount: gradient.stops.length,
          opacity,
          inv,
          geo: radial
            ? [from.x, from.y, Math.hypot(to.x - from.x, to.y - from.y), 0]
            : [from.x, from.y, to.x, to.y],
        }),
        texture: null,
      };
    }
    return { paint: solid(fill, opacity), texture: null };
  };

  /** Kutunun kaplama dörtgeni (iki üçgen); ilk köşenin sırası. */
  const coverQuad = (box: Box, paint: number, pad = 1): number => {
    const first = coverVerts.length / 3;
    const x0 = box.minX - pad;
    const y0 = box.minY - pad;
    const x1 = box.maxX + pad;
    const y1 = box.maxY + pad;
    coverVerts.push(
      x0,
      y0,
      paint,
      x1,
      y0,
      paint,
      x0,
      y1,
      paint,
      x1,
      y0,
      paint,
      x1,
      y1,
      paint,
      x0,
      y1,
      paint,
    );
    return first;
  };

  /** Şablon geometrisi `[from, stencilVerts.length)` için dolgu işlemi ekler. */
  const addFill = (
    pipeline: "nonzero" | "evenodd" | "union",
    from: number,
    paint: { paint: number; texture: GPUBindGroup | null },
  ) => {
    const box = boundsOf(stencilVerts, from, stencilVerts.length);
    if (!box) return;
    ops.push({
      kind: "fill",
      pipeline,
      first: from / 2,
      count: (stencilVerts.length - from) / 2,
      cover: coverQuad(box, paint.paint),
      texture: paint.texture,
    });
  };

  /** Dokulu dörtgen (katman koordinatındaki kutu `m` ile). */
  const addQuad = (
    m: Mat2D,
    box: { x: number; y: number; w: number; h: number },
    alpha: number,
    texture: GPUBindGroup,
  ) => {
    const first = imageVerts.length / 5;
    const put = (x: number, y: number, u: number, v: number) =>
      imageVerts.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], u, v, alpha);
    const { x, y, w, h } = box;
    put(x, y, 0, 0);
    put(x + w, y, 1, 0);
    put(x, y + h, 0, 1);
    put(x + w, y, 1, 0);
    put(x + w, y + h, 1, 1);
    put(x, y + h, 0, 1);
    ops.push({ kind: "image", first, count: 6, texture });
  };

  // --- Efekt kayıtları ---
  const fxSlot = (
    a: readonly number[],
    b: readonly number[],
    c: readonly number[] = [0, 0, 0, 0],
    d: readonly number[] = [0, 0, 0, 0],
  ) => {
    const slot = fxData.length / FX_FLOATS;
    fxData.push(...a, ...b, ...c, ...d);
    while (fxData.length < (slot + 1) * FX_FLOATS) fxData.push(0);
    return slot;
  };
  /** Bulanıklığın iki geçişi (yatay, dikey); çok küçükse `null`. */
  const blurSlots = (sigma: number): readonly [number, number] | null => {
    if (!(sigma >= 0.3)) return null;
    const taps = Math.min(MAX_BLUR_TAPS, Math.ceil(3 * sigma));
    const step = (3 * sigma) / taps;
    const b = [step, 0, surface().width, surface().height];
    return [fxSlot([1, 0, sigma, taps], b), fxSlot([0, 1, sigma, taps], b)];
  };

  // --- Sahneden çizim listesine ---
  const outlineCache = new WeakMap<Contour, { width: number; polygons: Vec2[][] }>();
  const outlineOf = (contour: Contour, width: number) => {
    const hit = outlineCache.get(contour);
    if (hit && hit.width === width) return hit.polygons;
    const polygons = strokeOutline(contour, width);
    outlineCache.set(contour, { width, polygons });
    return polygons;
  };

  const drawShape = (
    shape: ResolvedShape,
    m: Mat2D,
    opacity: number,
    scene: ResolvedScene,
    fillsOnly: boolean,
    tint: string | null,
  ) => {
    const { fill, stroke, strokeWidth, fillRule } = shape.style;
    const closed = shape.contours.filter((c) => c.closed && c.points.length > 1);
    if (fill !== null && closed.length > 0) {
      const from = stencilVerts.length;
      for (const contour of closed) {
        pushFan(stencilVerts, flattenContour(contour, m, FLATTEN_TOLERANCE));
      }
      addFill(
        fillRule === "evenodd" ? "evenodd" : "nonzero",
        from,
        tint
          ? { paint: solid(tint, opacity), texture: null }
          : fillPaint(shape.style, fill, m, opacity, scene),
      );
    }
    // Yamanın altında yalnızca dolgular yeniden çizilir.
    if (fillsOnly || stroke === null || strokeWidth <= 0) return;

    const brush = shape.style.brush;
    // Dokulu ya da ikili fırçalı çizgi (v2.26): bütün çizgiyi maskeleyen işlemler; Canvas2D ile bir
    // görüntüye basılır (çizgi değişmedikçe önbellekte kalır) ve dokulu dörtgen olarak çizilir.
    if (brush && (brush.settings.grain || brush.settings.dual)) {
      const settings = brush.settings;
      const color = tint ?? stroke;
      const image = settings.tint || tint ? brushes.tinted(brush.id, color) : brushes.tip(brush.id);
      if (image) {
        const stamps = shapeStamps(shape, scene.frame);
        if (stamps.length === 0) return;
        const dual = settings.dual;
        const dualImage = dual ? brushes.tinted(dual.brushId, "#000000") : null;
        const dualStamps = dual ? shapeDualStamps(shape, scene.frame) : [];
        // Doku resmi henüz yüklenmediyse maskesiz basılır; yüklenince anahtar değişir.
        const grainReady = !settings.grain || grains.mask(settings.grain) !== null;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const s of stamps) {
          const r = s.size * 0.75;
          minX = Math.min(minX, s.x - r);
          minY = Math.min(minY, s.y - r);
          maxX = Math.max(maxX, s.x + r);
          maxY = Math.max(maxY, s.y + r);
        }
        const box = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
        const key = [
          "brush",
          objectKey(stamps),
          objectKey(dualStamps),
          objectKey(settings),
          color,
          settings.tint || tint ? 1 : 0,
          grainReady ? 1 : 0,
          dualImage ? 1 : 0,
        ].join("|");
        const made = label(key, box, matrixScale(m), (ctx) =>
          drawBrushStamps(ctx, stamps, image, 1, {
            grain: settings.grain,
            grains,
            dual:
              dual && dualImage ? { stamps: dualStamps, image: dualImage, mode: dual.mode } : null,
          }),
        );
        if (made) addQuad(m, made, opacity, made.entry.group);
        return;
      }
    }
    if (brush) {
      const image = brushes.tip(brush.id);
      if (image) {
        const stamps = shapeStamps(shape, scene.frame);
        if (stamps.length === 0) return;
        const entry = tipTexture(image);
        const paint = addPaint({
          color: parseColor(tint ?? stroke),
          kind: brush.settings.tint || tint ? 1 : 0,
          opacity: 1,
        });
        const longest = Math.max(entry.width, entry.height) || 1;
        const kx = entry.width / longest;
        const ky = entry.height / longest;
        const first = stampVerts.length / 8;
        stampVerts.reserve(stamps.length * 8);
        const d = stampVerts.data;
        for (const s of stamps) {
          const cos = Math.cos(s.angle);
          const sin = Math.sin(s.angle);
          const w = s.size * kx;
          const h = s.size * ky;
          d[stampVerts.length++] = m[0] * s.x + m[2] * s.y + m[4];
          d[stampVerts.length++] = m[1] * s.x + m[3] * s.y + m[5];
          d[stampVerts.length++] = (m[0] * cos + m[2] * sin) * w;
          d[stampVerts.length++] = (m[1] * cos + m[3] * sin) * w;
          d[stampVerts.length++] = (m[0] * -sin + m[2] * cos) * h;
          d[stampVerts.length++] = (m[1] * -sin + m[3] * cos) * h;
          d[stampVerts.length++] = opacity * s.opacity;
          d[stampVerts.length++] = paint;
        }
        ops.push({ kind: "stamps", first, count: stamps.length, texture: entry.group });
        return;
      }
    }

    const runs = (shape.strokeContours ?? shape.contours).flatMap(strokeRuns);
    const paint = { paint: solid(tint ?? stroke, opacity), texture: null };
    const plain = runs.filter((c) => !hasVariableWidth(c));
    if (plain.length > 0) {
      const from = stencilVerts.length;
      const tolerance = FLATTEN_TOLERANCE / matrixScale(m);
      for (const contour of plain) {
        strokePolyline(
          stencilVerts,
          flattenInLayer(contour, m, FLATTEN_TOLERANCE),
          contour.closed,
          strokeWidth,
          m,
          tolerance,
        );
      }
      addFill("union", from, paint);
    }
    if (plain.length < runs.length) {
      const from = stencilVerts.length;
      for (const contour of runs) {
        if (plain.includes(contour)) continue;
        for (const polygon of outlineOf(contour, strokeWidth)) {
          pushFan(stencilVerts, transformPolygon(polygon, m));
        }
      }
      addFill("nonzero", from, paint);
    }
  };

  const drawImageLayer = (layer: ResolvedLayer & { kind: "image" }, m: Mat2D, opacity: number) => {
    const entry = imageTexture(layer.src, false);
    if (!entry) return;
    const { width: w, height: h, mesh } = layer;
    if (!mesh) {
      addQuad(m, { x: 0, y: 0, w, h }, opacity, entry.group);
      return;
    }
    const first = imageVerts.length / 5;
    const put = (x: number, y: number, u: number, v: number) =>
      imageVerts.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], u, v, opacity);
    const { cols, rows, points } = mesh;
    const at = (i: number, j: number) => points[j * (cols + 1) + i];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const p00 = at(i, j);
        const p10 = at(i + 1, j);
        const p01 = at(i, j + 1);
        const p11 = at(i + 1, j + 1);
        if (!p00 || !p10 || !p01 || !p11) continue;
        const u0 = i / cols;
        const u1 = (i + 1) / cols;
        const v0 = j / rows;
        const v1 = (j + 1) / rows;
        put(p00.x, p00.y, u0, v0);
        put(p10.x, p10.y, u1, v0);
        put(p01.x, p01.y, u0, v1);
        put(p10.x, p10.y, u1, v0);
        put(p11.x, p11.y, u1, v1);
        put(p01.x, p01.y, u0, v1);
      }
    }
    const count = imageVerts.length / 5 - first;
    if (count > 0) ops.push({ kind: "image", first, count, texture: entry.group });
  };

  /** Metin: Canvas2D ile katman koordinatındaki kutusuna basılır, dokulu dörtgen olarak çizilir. */
  const drawTextLayer = (
    text: TextContent & { readonly reveal: number },
    m: Mat2D,
    alpha: number,
    tint: string | null,
  ) => {
    if (!measure) return;
    const lines = text.content.split("\n");
    const total = lines.reduce((n, l) => n + [...l].length, 0);
    if (Math.round(total * text.reveal) <= 0) return;
    measure.font = textFont(text);
    const widest = Math.max(0, ...lines.map((l) => measure.measureText(l).width));
    const pad = text.size * 0.6;
    const left =
      text.align === "left"
        ? text.x
        : text.align === "center"
          ? text.x - widest / 2
          : text.x - widest;
    const box = {
      x: left - pad,
      y: text.y - pad,
      w: widest + 2 * pad,
      h: lines.length * text.size * text.lineHeight + 2 * pad,
    };
    const made = label(JSON.stringify(["text", text, tint]), box, matrixScale(m), (ctx) =>
      drawText(ctx, text, tint ?? undefined),
    );
    if (made) addQuad(m, made, alpha, made.entry.group);
  };

  const drawNoteLayer = (note: NoteContent, m: Mat2D, alpha: number) => {
    const { width, height } = noteBoxSize(note);
    const pad = note.size;
    const box = { x: note.x - pad, y: note.y - pad, w: width + 2 * pad, h: height + 2 * pad };
    const made = label(JSON.stringify(["note", note]), box, matrixScale(m), (ctx) =>
      drawNote(ctx, note),
    );
    if (made) addQuad(m, made, alpha, made.entry.group);
  };

  /**
   * Parçacık katmanı (v2.24): Canvas2D'deki `drawParticles` ile aynı biçimler (nokta dolu
   * daire, kare kendi açısıyla, çizgi yuvarlak uçlu), her biri bir örnek dörtgen. `tint`: onion
   * skin rengi.
   */
  const drawParticleLayer = (
    layer: ResolvedLayer & { kind: "particles" },
    m: Mat2D,
    opacity: number,
    tint: string | null,
  ) => {
    const kind = PARTICLE_KIND[layer.shape];
    const lin = (x: number, y: number): [number, number] => [
      m[0] * x + m[2] * y,
      m[1] * x + m[3] * y,
    ];
    const scaleOf = matrixScale(m);
    const RAD = Math.PI / 180;
    const first = particleVerts.length / PARTICLE_FLOATS;
    let count = 0;
    particleVerts.reserve(layer.particles.length * PARTICLE_FLOATS);
    const d = particleVerts.data;
    for (const p of layer.particles) {
      const alpha = opacity * p.alpha;
      if (alpha <= 0 || p.size <= 0) continue;
      const color = parseColor(tint ?? p.color);
      let cx = p.x;
      let cy = p.y;
      let u: [number, number];
      let v: [number, number];
      if (kind === 0) {
        const r = p.size / 2;
        u = lin(r, 0);
        v = lin(0, r);
      } else if (kind === 1) {
        const h = p.size / 2;
        const c = Math.cos(p.angle * RAD);
        const s = Math.sin(p.angle * RAD);
        u = lin(h * c, h * s);
        v = lin(-h * s, h * c);
      } else {
        // Çizgi parçacığın arkasına uzanır: (x, y) − yön · uzunluk → (x, y).
        const hx = (Math.cos(p.angle * RAD) * p.length) / 2;
        const hy = (Math.sin(p.angle * RAD) * p.length) / 2;
        cx -= hx;
        cy -= hy;
        u = lin(hx, hy);
        v = [(p.size / 2) * scaleOf, 0];
      }
      d[particleVerts.length++] = m[0] * cx + m[2] * cy + m[4];
      d[particleVerts.length++] = m[1] * cx + m[3] * cy + m[5];
      d[particleVerts.length++] = u[0];
      d[particleVerts.length++] = u[1];
      d[particleVerts.length++] = v[0];
      d[particleVerts.length++] = v[1];
      d[particleVerts.length++] = kind;
      d[particleVerts.length++] = 0;
      d[particleVerts.length++] = color[0];
      d[particleVerts.length++] = color[1];
      d[particleVerts.length++] = color[2];
      d[particleVerts.length++] = color[3] * alpha;
      count++;
    }
    if (count > 0) ops.push({ kind: "particles", first, count });
  };

  /**
   * Sahneyi çizim listesine çevirir: Canvas2D'deki `drawScene`'in birebir karşılığı (aynı sıra,
   * aynı yalıtım kuralları). `tint`: onion skin hayaleti (tek renk, soluk; efektsiz).
   */
  const buildScene = (
    input: ResolvedScene,
    view: Mat2D,
    tint: { readonly color: string; readonly opacity: number } | null,
  ) => {
    const scene = withGuides(input, output || tint !== null);
    const scale = Math.sqrt(Math.abs(view[0] * view[3] - view[1] * view[2])) || 1;
    const tintColor = tint?.color ?? null;
    let alphaBase = 1;
    let tintFactor = tint?.opacity ?? 1;
    let inTrail = false;

    const treeOf = (s: ResolvedScene) => {
      const map = new Map<string | null, ResolvedLayer[]>();
      for (const layer of s.layers) {
        const list = map.get(layer.parentId);
        if (list) list.push(layer);
        else map.set(layer.parentId, [layer]);
      }
      return map;
    };
    let children = treeOf(scene);
    const trailTrees = new Map<number, Map<string | null, ResolvedLayer[]>>();

    const drawLeaf = (layer: ResolvedLayer, fillsOnly: boolean) => {
      if (isContainer(layer)) return;
      const m = multiply(view, layer.matrix);
      const alpha = (layer.opacity / alphaBase) * tintFactor;
      if (layer.kind === "image") {
        drawImageLayer(layer, m, alpha);
        return;
      }
      if (layer.kind === "particles") {
        if (fillsOnly) return;
        if (layer.sprite) {
          // Çizim parçacık (v2.25): her parçacıkta kaynak katmanın şekilleri.
          const { center, size, shapes } = layer.sprite;
          for (const p of layer.particles) {
            if (p.alpha <= 0 || p.size <= 0) continue;
            const pm = multiply(m, particleMatrix(p, center, size));
            for (const shape of shapes)
              drawShape(shape, pm, alpha * p.alpha, scene, false, tintColor);
          }
          return;
        }
        drawParticleLayer(layer, m, alpha, tintColor);
        return;
      }
      if (layer.kind !== "vector") return;
      if (layer.text && !fillsOnly) drawTextLayer(layer.text, m, alpha, tintColor);
      if (layer.note && !output && !fillsOnly && !tint && !inTrail) {
        drawNoteLayer(layer.note, m, alpha);
      }
      for (const shape of layer.shapes) drawShape(shape, m, alpha, scene, fillsOnly, tintColor);
    };

    /** Katmanın (kapsa altındakilerin) dolu alanı şablona (maske ve yama için). */
    const pushArea = (layer: ResolvedLayer) => {
      if (!layer.visible) return;
      if (isContainer(layer)) {
        for (const child of children.get(layer.id) ?? []) pushArea(child);
        return;
      }
      const m = multiply(view, layer.matrix);
      if (layer.kind === "image") {
        const { width: w, height: h } = layer;
        pushFan(
          stencilVerts,
          transformPolygon(
            [
              { x: 0, y: 0 },
              { x: w, y: 0 },
              { x: w, y: h },
              { x: 0, y: h },
            ],
            m,
          ),
        );
        return;
      }
      if (layer.kind !== "vector") return;
      for (const shape of layer.shapes) {
        if (shape.style.fill === null) continue;
        for (const contour of shape.contours) {
          if (contour.closed && contour.points.length > 1) {
            pushFan(stencilVerts, flattenContour(contour, m, FLATTEN_TOLERANCE));
          }
        }
      }
    };
    const area = (layer: ResolvedLayer) => {
      const from = stencilVerts.length;
      pushArea(layer);
      addFill("nonzero", from, {
        paint: addPaint({ color: [1, 1, 1, 1], opacity: 1 }),
        texture: null,
      });
    };

    /** İçerik ayrı çizilir, alanın içinde kalan kısmı (maske/yama) yerine konur. */
    const clipped = (draw: () => void, clip: () => void) => {
      ops.push({ kind: "push" });
      draw();
      ops.push({ kind: "pop" });
      ops.push({ kind: "push" });
      clip();
      ops.push({ kind: "pop" });
      ops.push({
        kind: "composite",
        slot: fxSlot([1, 0, 1, 0], [0, 0, surface().width, surface().height]),
        mode: 0,
        masked: true,
        blur: null,
        shadow: null,
      });
    };

    const needsIsolation = (layer: ResolvedLayer) =>
      layer.blend !== "normal" ||
      hasColorEffects(layer.effects) ||
      !!layer.effects?.shadow ||
      (layer.effects?.blur ?? 0) > 0 ||
      (isContainer(layer) && layer.opacity / alphaBase < 0.999);

    const isolate = (layer: ResolvedLayer, draw: () => void, fade = 1) => {
      const parentBase = alphaBase;
      const parentTint = tintFactor;
      ops.push({ kind: "push" });
      alphaBase = layer.opacity;
      tintFactor = 1;
      draw();
      alphaBase = parentBase;
      tintFactor = parentTint;
      ops.push({ kind: "pop" });
      const opacity = (layer.opacity / parentBase) * parentTint * fade;
      const effects = layer.effects;
      const shadow = effects?.shadow;
      const shadowColor = shadow ? parseColor(shadow.color) : null;
      // Renk efektleri (v2.24): renklendirme, ton, doygunluk, parlaklık bir geçişte.
      const tintAmount = Math.min(1, effects?.tint?.amount ?? 0);
      const hue = effects?.hue ?? 0;
      const saturation = Math.max(0, effects?.saturation ?? 1);
      const brightness = Math.max(0, effects?.brightness ?? 1);
      const tintColor = effects?.tint && tintAmount > 0 ? parseColor(effects.tint.color) : null;
      const colorSlot =
        tintColor || hue % 360 !== 0 || saturation !== 1 || brightness !== 1
          ? fxSlot(
              [hue, saturation, brightness, tintColor ? tintAmount : 0],
              [0, 0, surface().width, surface().height],
              tintColor ? [tintColor[0], tintColor[1], tintColor[2], 1] : [0, 0, 0, 0],
            )
          : null;
      const glowEffect = effects?.glow && effects.glow.opacity > 0 ? effects.glow : null;
      const glowColor = glowEffect ? parseColor(glowEffect.color) : null;
      ops.push({
        kind: "composite",
        slot: fxSlot(
          [opacity, BLEND[layer.blend], 0, shadow ? 1 : 0],
          [(shadow?.x ?? 0) * scale, (shadow?.y ?? 0) * scale, surface().width, surface().height],
          shadowColor
            ? [shadowColor[0], shadowColor[1], shadowColor[2], shadow?.opacity ?? 1]
            : [0, 0, 0, 0],
          glowColor && glowEffect
            ? [glowColor[0], glowColor[1], glowColor[2], Math.min(1, glowEffect.opacity)]
            : [0, 0, 0, 0],
        ),
        color: colorSlot,
        // Canvas2D gölgesi gibi: shadowBlur = b · ölçek, Gauss sapması bunun yarısı.
        glow: glowEffect ? { blur: blurSlots((glowEffect.blur * scale) / 2) } : null,
        mode: BLEND[layer.blend],
        masked: false,
        blur: blurSlots((layer.effects?.blur ?? 0) * scale),
        // Canvas2D gölgesi: shadowBlur = b · ölçek, Gauss sapması bunun yarısı.
        shadow: shadow ? { blur: blurSlots((shadow.blur * scale) / 2) } : null,
      });
    };

    const drawTrails = (layer: ResolvedLayer) => {
      const trails = scene.trails ?? [];
      const depth = Math.min(layer.effects?.motionBlur ?? 0, trails.length);
      const current = children;
      inTrail = true;
      for (let k = depth; k >= 1; k--) {
        const past = trails[k - 1];
        const ghost = past?.layers.find((l) => l.id === layer.id);
        if (!past || !ghost || !ghost.visible || ghost.opacity <= 0) continue;
        let tree = trailTrees.get(k);
        if (!tree) {
          // `scene.trails` taslak düzeltmesini withGuides'tan almış durumda.
          tree = treeOf(past);
          trailTrees.set(k, tree);
        }
        children = tree;
        isolate(ghost, () => drawOne([ghost], ghost, 0, false), 1 - k / (depth + 1));
      }
      children = current;
      inTrail = false;
    };

    const drawList = (list: readonly ResolvedLayer[], fillsOnly: boolean) => {
      list.forEach((layer, index) => {
        if (!layer.visible || layer.opacity <= 0) return;
        if (!fillsOnly && !tint && !inTrail && (layer.effects?.motionBlur ?? 0) > 0) {
          drawTrails(layer);
        }
        if (
          !fillsOnly &&
          !tint &&
          !(layer.kind === "vector" && layer.patch) &&
          needsIsolation(layer)
        ) {
          isolate(layer, () => drawOne(list, layer, index, fillsOnly));
          return;
        }
        drawOne(list, layer, index, fillsOnly);
      });
    };

    function drawOne(
      list: readonly ResolvedLayer[],
      layer: ResolvedLayer,
      index: number,
      fillsOnly: boolean,
    ) {
      if (layer.kind === "vector" && layer.patch) {
        if (fillsOnly) return;
        // Yama alanında alttaki kardeşlerin dolguları çizgisiz yeniden çizilir.
        clipped(
          () => drawList(list.slice(0, index), true),
          () => area({ ...layer, patch: false }),
        );
        return;
      }
      if (!isContainer(layer)) {
        drawLeaf(layer, fillsOnly);
        return;
      }
      const kids = children.get(layer.id) ?? [];
      const [maskLayer, ...rest] = kids;
      if (layer.kind !== "group" || !layer.mask || !maskLayer || !maskLayer.visible) {
        drawList(kids, fillsOnly);
        return;
      }
      // Grup maskesi: en alttaki katmanın dolu alanı diğerlerini kırpar.
      if (layer.mask.show) drawList([maskLayer], fillsOnly);
      clipped(
        () => drawList(rest, fillsOnly),
        () => area(maskLayer),
      );
    }

    drawList(children.get(null) ?? [], false);
  };

  /** Kağıt (editör): gölge, beyaz sayfa ve ince kenar. */
  const buildPaper = (scene: ResolvedScene, view: Mat2D, viewport: Viewport) => {
    const dpr = viewport.pixelRatio;
    if (view[1] !== 0 || view[2] !== 0) {
      // Döndürülmüş görünüm (v2.11): sayfa eğik dörtgen olarak şablonla doldurulur; gölge
      // gölgelendiricisi eksene hizalı kutu bildiğinden gölge çizilmez.
      const fillFrom = stencilVerts.length;
      pushFan(
        stencilVerts,
        transformPolygon(
          [
            { x: 0, y: 0 },
            { x: scene.width, y: 0 },
            { x: scene.width, y: scene.height },
            { x: 0, y: scene.height },
          ],
          view,
        ),
      );
      addFill("nonzero", fillFrom, { paint: solid(theme.paper, 1), texture: null });
      paperBorder(scene, view, viewport);
      return;
    }
    const x0 = view[4];
    const y0 = view[5];
    const x1 = view[0] * scene.width + view[4];
    const y1 = view[3] * scene.height + view[5];
    const sigma = (24 * dpr) / 2;
    const dy = 4 * dpr;
    const shadow = addPaint({
      color: parseColor(theme.paperShadow),
      kind: 4,
      opacity: 1,
      geo: [x0, y0 + dy, x1, y1 + dy],
      sigma,
    });
    ops.push({
      kind: "paint",
      cover: coverQuad(
        {
          minX: x0 - 3 * sigma,
          minY: y0 + dy - 3 * sigma,
          maxX: x1 + 3 * sigma,
          maxY: y1 + dy + 3 * sigma,
        },
        shadow,
        0,
      ),
      texture: null,
    });
    ops.push({
      kind: "paint",
      cover: coverQuad({ minX: x0, minY: y0, maxX: x1, maxY: y1 }, solid(theme.paper, 1), 0),
      texture: null,
    });
    paperBorder(scene, view, viewport);
  };

  /** Sayfanın ince kenarı (bir ekran pikseli). */
  const paperBorder = (scene: ResolvedScene, view: Mat2D, viewport: Viewport) => {
    const from = stencilVerts.length;
    const w = scene.width;
    const h = scene.height;
    strokePolyline(
      stencilVerts,
      [0, 0, w, 0, w, h, 0, h],
      true,
      1 / viewport.zoom,
      view,
      FLATTEN_TOLERANCE,
    );
    addFill("union", from, { paint: solid(theme.paperBorder, 1), texture: null });
  };

  return { addPaint, solid, coverQuad, fxSlot, buildScene, buildPaper };
}
