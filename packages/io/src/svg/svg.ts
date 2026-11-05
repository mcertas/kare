import {
  createGroupLayer,
  createId,
  createVectorLayer,
  type GradientFill,
  type GroupLayer,
  type PathPoint,
  type Shape,
  type ShapeStyle,
  type VectorLayer,
} from "@kare/core";
import { parsePathData, type Point, type Segment, type Subpath } from "./path-data";
import { parseXml, type XmlElement } from "./xml";

// SVG içe aktarma (v1.12): SVG metni → kare katmanları. Yollar ve temel şekiller kübik
// konturlara, dolgu/çizgi renkleri ve gradyanlar şekil stiline çevrilir. Kök düzeyindeki her
// grup ayrı bir vektör katmanı olur; hepsi dosya adıyla bir grup katmanında toplanır.

/** [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f. */
type Matrix = readonly [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const mul = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

const apply = (m: Matrix, p: Point): Point => ({
  x: m[0] * p.x + m[2] * p.y + m[4],
  y: m[1] * p.x + m[3] * p.y + m[5],
});

export interface SvgImport {
  /** Dosya adıyla grup; içinde vektör katmanları (çizim sırasıyla). */
  readonly layer: GroupLayer;
  /** SVG'nin görüntü alanının boyutu (içe aktarılan koordinatlar bu alanda). */
  readonly width: number;
  readonly height: number;
  /** Atlanan ya da yaklaşık çevrilen şeyler (kullanıcıya gösterilir). */
  readonly warnings: readonly string[];
}

export type SvgImportResult =
  | { readonly ok: true; readonly result: SvgImport }
  | { readonly ok: false; readonly error: string };

/** Dönüşüm listesini ayrıştırır ("translate(10 20) rotate(30)"). */
export function parseTransform(text: string | undefined): Matrix {
  if (!text) return IDENTITY;
  let m = IDENTITY;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  for (let match = re.exec(text); match; match = re.exec(text)) {
    const args = (match[2] ?? "")
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = args;
    let t: Matrix = IDENTITY;
    switch (match[1]) {
      case "matrix":
        t = [a, b, c, d, e, f];
        break;
      case "translate":
        t = [1, 0, 0, 1, a, args.length > 1 ? b : 0];
        break;
      case "scale":
        t = [a, 0, 0, args.length > 1 ? b : a, 0, 0];
        break;
      case "rotate": {
        const r = (a * Math.PI) / 180;
        const rot: Matrix = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
        t = args.length > 2 ? mul(mul([1, 0, 0, 1, b, c], rot), [1, 0, 0, 1, -b, -c]) : rot;
        break;
      }
      case "skewX":
        t = [1, 0, Math.tan((a * Math.PI) / 180), 1, 0, 0];
        break;
      case "skewY":
        t = [1, Math.tan((a * Math.PI) / 180), 0, 1, 0, 0];
        break;
    }
    m = mul(m, t);
  }
  return m;
}

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  lime: "#00ff00",
  blue: "#0000ff",
  yellow: "#ffff00",
  cyan: "#00ffff",
  aqua: "#00ffff",
  magenta: "#ff00ff",
  fuchsia: "#ff00ff",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  maroon: "#800000",
  olive: "#808000",
  navy: "#000080",
  purple: "#800080",
  teal: "#008080",
  orange: "#ffa500",
  pink: "#ffc0cb",
  brown: "#a52a2a",
  gold: "#ffd700",
  darkgray: "#a9a9a9",
  lightgray: "#d3d3d3",
  skyblue: "#87ceeb",
  tan: "#d2b48c",
  beige: "#f5f5dc",
  ivory: "#fffff0",
  coral: "#ff7f50",
  salmon: "#fa8072",
  violet: "#ee82ee",
  indigo: "#4b0082",
};

const hex2 = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0");

/** SVG rengi → "#rrggbb"; "none" → null; tanınmayan → undefined. */
export function parseColor(text: string | undefined): string | null | undefined {
  if (text === undefined) return undefined;
  const v = text.trim().toLowerCase();
  if (v === "none" || v === "transparent") return null;
  if (v === "currentcolor") return "#000000";
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  if (/^#[0-9a-f]{8}$/.test(v)) return v.slice(0, 7);
  const rgb = /^rgba?\(([^)]*)\)$/.exec(v);
  if (rgb) {
    const parts = (rgb[1] ?? "").split(/[\s,/]+/).filter(Boolean);
    const channel = (p: string | undefined) =>
      p === undefined ? 0 : p.endsWith("%") ? (parseFloat(p) * 255) / 100 : parseFloat(p);
    return `#${hex2(channel(parts[0]))}${hex2(channel(parts[1]))}${hex2(channel(parts[2]))}`;
  }
  return NAMED_COLORS[v];
}

/** "10px", "2.5" → sayı; yüzde ya da geçersizse `fallback`. */
function length(text: string | undefined, fallback: number, percentOf?: number): number {
  if (text === undefined) return fallback;
  const v = parseFloat(text);
  if (!Number.isFinite(v)) return fallback;
  if (text.trim().endsWith("%")) return percentOf === undefined ? fallback : (v / 100) * percentOf;
  return v;
}

/** Kalıtılan sunum özellikleri. */
type Style = Readonly<Record<string, string>>;

const INHERITED = new Set([
  "fill",
  "stroke",
  "stroke-width",
  "fill-rule",
  "visibility",
  "fill-opacity",
  "stroke-opacity",
  "color",
]);

/** `style="a:b; c:d"` → kayıt. */
function parseDeclarations(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of text.split(";")) {
    const colon = part.indexOf(":");
    if (colon < 0) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    const value = part
      .slice(colon + 1)
      .replace(/!important/i, "")
      .trim();
    if (key) out[key] = value;
  }
  return out;
}

interface CssRule {
  readonly selector: string;
  readonly declarations: Record<string, string>;
}

/** <style> içeriğinden basit kurallar (.sınıf, #kimlik, etiket; virgülle ayrılmış). */
function parseCss(text: string): CssRule[] {
  const rules: CssRule[] = [];
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const re = /([^{}]+)\{([^}]*)\}/g;
  for (let m = re.exec(clean); m; m = re.exec(clean)) {
    const declarations = parseDeclarations(m[2] ?? "");
    for (const selector of (m[1] ?? "").split(",")) {
      const s = selector.trim();
      if (/^[.#]?[\w-]+$/.test(s)) rules.push({ selector: s, declarations });
    }
  }
  return rules;
}

const PRESENTATION = [
  "fill",
  "stroke",
  "stroke-width",
  "fill-rule",
  "display",
  "visibility",
  "opacity",
  "fill-opacity",
  "stroke-opacity",
  "color",
];

interface Context {
  readonly rules: readonly CssRule[];
  readonly ids: ReadonlyMap<string, XmlElement>;
  readonly warnings: Set<string>;
}

/** Öğenin kendi stili: nitelikler < CSS kuralları < `style` niteliği. */
function ownStyle(el: XmlElement, ctx: Context): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of PRESENTATION) {
    const v = el.attributes[key];
    if (v !== undefined) out[key] = v;
  }
  const classes = (el.attributes["class"] ?? "").split(/\s+/).filter(Boolean);
  for (const rule of ctx.rules) {
    const s = rule.selector;
    const match =
      (s.startsWith(".") && classes.includes(s.slice(1))) ||
      (s.startsWith("#") && el.attributes["id"] === s.slice(1)) ||
      s === el.name;
    if (match) Object.assign(out, rule.declarations);
  }
  if (el.attributes["style"]) Object.assign(out, parseDeclarations(el.attributes["style"]));
  return out;
}

function inherit(parent: Style, own: Record<string, string>): Style {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parent)) if (INHERITED.has(k)) out[k] = v;
  for (const [k, v] of Object.entries(own)) if (v !== "inherit") out[k] = v;
  return out;
}

/** Alt yolları dünya matrisiyle dönüştürür (afin dönüşüm bezier'i bozmaz). */
function transformSubpaths(subpaths: readonly Subpath[], m: Matrix): Subpath[] {
  return subpaths.map((s) => ({
    start: apply(m, s.start),
    closed: s.closed,
    segments: s.segments.map((seg) => ({
      c1: apply(m, seg.c1),
      c2: apply(m, seg.c2),
      to: apply(m, seg.to),
    })),
  }));
}

const KAPPA = 0.5522847498;

/** Elips (ya da daire) dört kübikle. */
function ellipse(cx: number, cy: number, rx: number, ry: number): Subpath {
  const p = (x: number, y: number): Point => ({ x, y });
  const kx = rx * KAPPA;
  const ky = ry * KAPPA;
  return {
    start: p(cx + rx, cy),
    closed: true,
    segments: [
      { c1: p(cx + rx, cy + ky), c2: p(cx + kx, cy + ry), to: p(cx, cy + ry) },
      { c1: p(cx - kx, cy + ry), c2: p(cx - rx, cy + ky), to: p(cx - rx, cy) },
      { c1: p(cx - rx, cy - ky), c2: p(cx - kx, cy - ry), to: p(cx, cy - ry) },
      { c1: p(cx + kx, cy - ry), c2: p(cx + rx, cy - ky), to: p(cx + rx, cy) },
    ],
  };
}

const lineSeg = (from: Point, to: Point): Segment => ({ c1: from, c2: to, to });

function polyline(points: Point[], closed: boolean): Subpath | null {
  const first = points[0];
  if (!first || points.length < 2) return null;
  const segments: Segment[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) segments.push(lineSeg(a, b));
  }
  return { start: first, segments, closed };
}

function numbers(text: string | undefined): number[] {
  return (text ?? "")
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number)
    .filter(Number.isFinite);
}

/** Temel şekil ya da path öğesinin geometrisi (kendi koordinatında). */
function geometry(el: XmlElement): Subpath[] | null {
  const a = el.attributes;
  const num = (key: string, fallback = 0) => length(a[key], fallback);
  switch (el.name) {
    case "path":
      return parsePathData(a["d"] ?? "");
    case "rect": {
      const x = num("x");
      const y = num("y");
      const w = num("width");
      const h = num("height");
      if (!(w > 0 && h > 0)) return [];
      let rx = a["rx"] !== undefined ? num("rx") : num("ry");
      let ry = a["ry"] !== undefined ? num("ry") : rx;
      rx = Math.min(rx, w / 2);
      ry = Math.min(ry, h / 2);
      if (!(rx > 0 && ry > 0)) {
        const rect = polyline(
          [
            { x, y },
            { x: x + w, y },
            { x: x + w, y: y + h },
            { x, y: y + h },
          ],
          true,
        );
        return rect ? [rect] : [];
      }
      return parsePathData(
        `M${x + rx},${y} H${x + w - rx} A${rx},${ry} 0 0 1 ${x + w},${y + ry} V${y + h - ry} ` +
          `A${rx},${ry} 0 0 1 ${x + w - rx},${y + h} H${x + rx} A${rx},${ry} 0 0 1 ${x},${y + h - ry} ` +
          `V${y + ry} A${rx},${ry} 0 0 1 ${x + rx},${y} Z`,
      );
    }
    case "circle": {
      const r = num("r");
      return r > 0 ? [ellipse(num("cx"), num("cy"), r, r)] : [];
    }
    case "ellipse": {
      const rx = num("rx");
      const ry = num("ry");
      return rx > 0 && ry > 0 ? [ellipse(num("cx"), num("cy"), rx, ry)] : [];
    }
    case "line": {
      const l = polyline(
        [
          { x: num("x1"), y: num("y1") },
          { x: num("x2"), y: num("y2") },
        ],
        false,
      );
      return l ? [l] : [];
    }
    case "polyline":
    case "polygon": {
      const v = numbers(a["points"]);
      const pts: Point[] = [];
      for (let i = 0; i + 1 < v.length; i += 2) pts.push({ x: v[i] ?? 0, y: v[i + 1] ?? 0 });
      const p = polyline(pts, el.name === "polygon");
      return p ? [p] : [];
    }
    default:
      return null;
  }
}

const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const isZero = (v: Point) => Math.abs(v.x) < 1e-9 && Math.abs(v.y) < 1e-9;

/** Kollar aynı doğrultuda ve zıt yöndeyse nokta "smooth", yoksa "corner". */
function modeOf(handleIn: Point, handleOut: Point): PathPoint["mode"] {
  if (isZero(handleIn) || isZero(handleOut)) return "corner";
  const cross = handleIn.x * handleOut.y - handleIn.y * handleOut.x;
  const dot = handleIn.x * handleOut.x + handleIn.y * handleOut.y;
  const scale = Math.hypot(handleIn.x, handleIn.y) * Math.hypot(handleOut.x, handleOut.y);
  return dot < 0 && Math.abs(cross) <= scale * 1e-3 ? "smooth" : "corner";
}

/** Alt yol → kare konturu (göreli kollu noktalar). */
function toContour(s: Subpath) {
  type Draft = { pos: Point; handleIn: Point; handleOut: Point };
  const drafts: Draft[] = [{ pos: s.start, handleIn: { x: 0, y: 0 }, handleOut: { x: 0, y: 0 } }];
  for (const seg of s.segments) {
    const prev = drafts.at(-1);
    if (!prev) continue;
    prev.handleOut = sub(seg.c1, prev.pos);
    drafts.push({ pos: seg.to, handleIn: sub(seg.c2, seg.to), handleOut: { x: 0, y: 0 } });
  }
  // Kapalı yolun son noktası başlangıçla aynıysa birleşir (kapanış parçası eğri olabilir).
  const first = drafts[0];
  const last = drafts.at(-1);
  if (s.closed && first && last && drafts.length > 2 && isZero(sub(last.pos, first.pos))) {
    first.handleIn = last.handleIn;
    drafts.pop();
  }
  const points: PathPoint[] = drafts.map((d) => ({
    id: createId("pt"),
    x: d.pos.x,
    y: d.pos.y,
    mode: modeOf(d.handleIn, d.handleOut),
    handleIn: d.handleIn,
    handleOut: d.handleOut,
  }));
  return { id: createId("ctr"), points, closed: s.closed };
}

/** Gradyan öğesinin (href ile kalıtılan) nitelikleri ve durakları. */
function gradient(
  id: string,
  ctx: Context,
  bounds: { x: number; y: number; w: number; h: number },
  world: Matrix,
): GradientFill | null {
  const chain: XmlElement[] = [];
  let el = ctx.ids.get(id);
  while (el && chain.length < 8 && !chain.includes(el)) {
    chain.push(el);
    const href = el.attributes["href"] ?? el.attributes["xlink:href"];
    el = href?.startsWith("#") ? ctx.ids.get(href.slice(1)) : undefined;
  }
  const head = chain[0];
  if (!head || (head.name !== "linearGradient" && head.name !== "radialGradient")) return null;
  const attr = (key: string) => chain.find((e) => e.attributes[key] !== undefined)?.attributes[key];
  const stopsOwner = chain.find((e) => e.children.some((c) => c.name === "stop"));
  const stops = (stopsOwner?.children ?? [])
    .filter((c) => c.name === "stop")
    .map((c) => {
      const style = { ...c.attributes, ...parseDeclarations(c.attributes["style"] ?? "") };
      const o = style["offset"] ?? "0";
      const offset = o.trim().endsWith("%") ? parseFloat(o) / 100 : parseFloat(o);
      const color = parseColor(style["stop-color"] ?? "black") ?? "#000000";
      return { offset: Math.min(1, Math.max(0, Number.isFinite(offset) ? offset : 0)), color };
    })
    .sort((a, b) => a.offset - b.offset);
  if (stops.length === 0) return null;
  const allStops = stops.length === 1 && stops[0] ? [stops[0], { ...stops[0], offset: 1 }] : stops;
  const userSpace = attr("gradientUnits") === "userSpaceOnUse";
  // Sınır kutusu biriminde (varsayılan) değerler kutuya göre oranlanır.
  const unit = (key: string, fallback: string, horizontal: boolean) => {
    const text = attr(key) ?? fallback;
    const v = parseFloat(text);
    const value = Number.isFinite(v) ? (text.trim().endsWith("%") ? v / 100 : v) : 0;
    if (userSpace) return value;
    return horizontal ? bounds.x + value * bounds.w : bounds.y + value * bounds.h;
  };
  const local = parseTransform(attr("gradientTransform"));
  const place = (p: Point) => apply(world, apply(local, p));
  if (head.name === "linearGradient") {
    return {
      type: "linear",
      from: place({ x: unit("x1", "0%", true), y: unit("y1", "0%", false) }),
      to: place({ x: unit("x2", "100%", true), y: unit("y2", "0%", false) }),
      stops: allStops,
    };
  }
  const cx = unit("cx", "50%", true);
  const cy = unit("cy", "50%", false);
  const rText = attr("r") ?? "50%";
  const rv = parseFloat(rText);
  const r = userSpace
    ? rv
    : (rText.trim().endsWith("%") ? rv / 100 : rv) * Math.max(bounds.w, bounds.h);
  return {
    type: "radial",
    from: place({ x: cx, y: cy }),
    to: place({ x: cx + r, y: cy }),
    stops: allStops,
  };
}

/** Alt yolların sınır kutusu (kendi koordinatında; gradyanın kutu birimi için). */
function boundsOf(subpaths: readonly Subpath[]) {
  const pts = subpaths.flatMap((s) => [s.start, ...s.segments.flatMap((g) => [g.c1, g.c2, g.to])]);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x || 1, h: Math.max(...ys) - y || 1 };
}

/** Öğeyi (alt öğeleriyle) şekillere çevirir; şekiller `out`'a çizim sırasıyla eklenir. */
function collect(
  el: XmlElement,
  parentStyle: Style,
  parentMatrix: Matrix,
  ctx: Context,
  out: Shape[],
) {
  const own = ownStyle(el, ctx);
  if (own["display"] === "none") return;
  const style = inherit(parentStyle, own);
  const matrix = mul(parentMatrix, parseTransform(el.attributes["transform"]));
  switch (el.name) {
    case "g":
    case "a":
    case "switch":
      for (const child of el.children) collect(child, style, matrix, ctx, out);
      return;
    case "defs":
    case "style":
    case "title":
    case "desc":
    case "metadata":
    case "symbol":
    case "linearGradient":
    case "radialGradient":
    case "clipPath":
    case "mask":
    case "pattern":
    case "filter":
      return;
    case "text":
      ctx.warnings.add("Text in the SVG was skipped (convert it to paths first).");
      return;
    case "image":
      ctx.warnings.add("Images inside the SVG were skipped.");
      return;
    case "use":
      ctx.warnings.add("Reused elements (<use>) were skipped.");
      return;
  }
  const local = geometry(el);
  if (local === null) return;
  if (style["visibility"] === "hidden" || local.length === 0) return;
  if (el.attributes["clip-path"] || el.attributes["mask"] || style["clip-path"]) {
    ctx.warnings.add("Clipping paths and masks were ignored.");
  }
  const subpaths = transformSubpaths(local, matrix);
  const fillText = style["fill"] ?? "black";
  const urlMatch = /url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/.exec(fillText);
  const fillGradient = urlMatch?.[1] ? gradient(urlMatch[1], ctx, boundsOf(local), matrix) : null;
  const fill = fillGradient
    ? (fillGradient.stops[0]?.color ?? "#000000")
    : (parseColor(fillText) ?? null);
  if (urlMatch && !fillGradient) ctx.warnings.add("Some fills (patterns) were replaced by none.");
  const strokeText = style["stroke"];
  const strokeUrl = strokeText && /url\(/.test(strokeText);
  if (strokeUrl) ctx.warnings.add("Gradient lines were drawn with a plain color.");
  const stroke = strokeUrl ? "#000000" : (parseColor(strokeText ?? "none") ?? null);
  // Çizgi kalınlığı dönüşümün ölçeğiyle büyür.
  const scale = Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]));
  const strokeWidth = length(style["stroke-width"], 1) * scale;
  if (
    [style["opacity"], style["fill-opacity"], style["stroke-opacity"]].some(
      (v) => v !== undefined && parseFloat(v) < 1,
    )
  ) {
    ctx.warnings.add("Transparency of single shapes was ignored.");
  }
  const shapeStyle: ShapeStyle = {
    fill,
    stroke,
    strokeWidth: stroke === null ? 0 : strokeWidth,
    fillRule: style["fill-rule"] === "evenodd" ? "evenodd" : "nonzero",
    ...(fillGradient ? { fillGradient } : {}),
  };
  // Dolgusuz açık çizgi kapanmaz; dolgulu açık yollar SVG'deki gibi dolar ama kare yalnızca
  // kapalı konturları doldurur: dolgulu açık yol kapalı sayılır, çizgisi açık kalmaz.
  const contours = subpaths
    .filter((s) => s.segments.length > 0)
    .map((s) =>
      toContour(fill !== null && !s.closed && s.segments.length > 1 ? { ...s, closed: true } : s),
    );
  if (contours.length === 0) return;
  out.push({ id: createId("shp"), contours, style: shapeStyle });
}

/** Katman adı: Inkscape etiketi, kimlik ya da sıradan ad. */
function layerName(el: XmlElement, fallback: string): string {
  return el.attributes["inkscape:label"] ?? el.attributes["id"] ?? fallback;
}

/**
 * SVG metnini kare katmanlarına çevirir. `name` grup katmanının adıdır (genellikle dosya adı).
 * Koordinatlar SVG'nin görüntü alanının pikselleridir (viewBox uygulanmış).
 */
export function importSvg(source: string, name: string): SvgImportResult {
  let root: XmlElement;
  try {
    root = parseXml(source);
  } catch (error) {
    return { ok: false, error: `Not a valid SVG file: ${(error as Error).message}` };
  }
  if (root.name !== "svg") return { ok: false, error: "Not an SVG file (no <svg> element)." };
  const ids = new Map<string, XmlElement>();
  const styles: string[] = [];
  const index = (el: XmlElement) => {
    const id = el.attributes["id"];
    if (id) ids.set(id, el);
    if (el.name === "style") styles.push(el.text);
    el.children.forEach(index);
  };
  index(root);
  const ctx: Context = { rules: parseCss(styles.join("\n")), ids, warnings: new Set() };

  const viewBox = numbers(root.attributes["viewBox"]);
  const vb = viewBox.length === 4 ? viewBox : null;
  const width = length(root.attributes["width"], vb?.[2] ?? 300, vb?.[2]);
  const height = length(root.attributes["height"], vb?.[3] ?? 150, vb?.[3]);
  // viewBox → görüntü alanı (preserveAspectRatio varsayılanı: ortala, sığdır).
  let base: Matrix = IDENTITY;
  if (vb && vb[2] && vb[3] && vb[2] > 0 && vb[3] > 0) {
    const s = Math.min(width / vb[2], height / vb[3]);
    const tx = (width - vb[2] * s) / 2 - (vb[0] ?? 0) * s;
    const ty = (height - vb[3] * s) / 2 - (vb[1] ?? 0) * s;
    base = [s, 0, 0, s, tx, ty];
  }
  const rootStyle = inherit({}, ownStyle(root, ctx));

  // Kök düzeyindeki her grup ayrı katman; aradaki şekiller "Shapes" katmanlarında toplanır.
  const layers: VectorLayer[] = [];
  let loose: Shape[] = [];
  const flushLoose = () => {
    if (loose.length > 0) {
      layers.push({ ...createVectorLayer(`Shapes ${layers.length + 1}`), shapes: loose });
      loose = [];
    }
  };
  for (const child of root.children) {
    if (child.name === "g") {
      flushLoose();
      const shapes: Shape[] = [];
      collect(child, rootStyle, base, ctx, shapes);
      if (shapes.length > 0) {
        layers.push({
          ...createVectorLayer(layerName(child, `Layer ${layers.length + 1}`)),
          shapes,
        });
      }
    } else {
      collect(child, rootStyle, base, ctx, loose);
    }
  }
  flushLoose();
  if (layers.length === 0) return { ok: false, error: "The SVG has no shapes kare can import." };
  return {
    ok: true,
    result: { layer: createGroupLayer(name, layers), width, height, warnings: [...ctx.warnings] },
  };
}
