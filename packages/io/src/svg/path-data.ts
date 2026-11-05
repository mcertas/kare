// SVG path verisi ("d") → kübik parçalardan oluşan alt yollar. Doğru, kuadratik ve yay
// parçaları kübiğe çevrilir (yay en çok 90°'lik parçalarla yaklaşık).

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Kübik parça: önceki noktadan `c1`, `c2` kollarıyla `to`'ya. Doğruda kollar uçlardadır. */
export interface Segment {
  readonly c1: Point;
  readonly c2: Point;
  readonly to: Point;
}

export interface Subpath {
  readonly start: Point;
  readonly segments: readonly Segment[];
  readonly closed: boolean;
}

const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;

/** "d" metnini komut + sayı belirteçlerine böler. */
function tokenize(d: string): (string | number)[] {
  const out: (string | number)[] = [];
  let i = 0;
  while (i < d.length) {
    const c = d[i] ?? "";
    if (/[\s,]/.test(c)) {
      i++;
    } else if (/[MmLlHhVvCcSsQqTtAaZz]/.test(c)) {
      out.push(c);
      i++;
    } else {
      NUMBER.lastIndex = i;
      const m = NUMBER.exec(d);
      if (!m) throw new Error(`Bad path data near "${d.slice(i, i + 10)}"`);
      out.push(Number(m[0]));
      i = NUMBER.lastIndex;
    }
  }
  return out;
}

const line = (from: Point, to: Point): Segment => ({ c1: from, c2: to, to });

/** Yay parçası (SVG uç nokta parametreleri) → kübikler. */
function arc(
  from: Point,
  rxIn: number,
  ryIn: number,
  angle: number,
  large: boolean,
  sweep: boolean,
  to: Point,
): Segment[] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || (from.x === to.x && from.y === to.y)) return [line(from, to)];
  const phi = (angle * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (from.x - to.x) / 2;
  const dy = (from.y - to.y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  // Yarıçaplar yetmiyorsa büyütülür.
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  let coef = Math.sqrt(Math.max(0, num / den));
  if (large === sweep) coef = -coef;
  const cx1 = (coef * rx * y1) / ry;
  const cy1 = (-coef * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from.x + to.x) / 2;
  const cy = sin * cx1 + cos * cy1 + (from.y + to.y) / 2;
  const angleOf = (ux: number, uy: number) => Math.atan2(uy, ux);
  const t1 = angleOf((x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = angleOf((-x1 - cx1) / rx, (-y1 - cy1) / ry) - t1;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  else if (!sweep && dt > 0) dt -= 2 * Math.PI;
  const count = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9));
  const step = dt / count;
  const k = (4 / 3) * Math.tan(step / 4);
  const at = (t: number): Point => {
    const ex = rx * Math.cos(t);
    const ey = ry * Math.sin(t);
    return { x: cx + cos * ex - sin * ey, y: cy + sin * ex + cos * ey };
  };
  const tangent = (t: number): Point => {
    const ex = -rx * Math.sin(t);
    const ey = ry * Math.cos(t);
    return { x: cos * ex - sin * ey, y: sin * ex + cos * ey };
  };
  const out: Segment[] = [];
  let a = t1;
  let p = from;
  for (let s = 0; s < count; s++) {
    const b = a + step;
    const q = s === count - 1 ? to : at(b);
    const ta = tangent(a);
    const tb = tangent(b);
    out.push({
      c1: { x: p.x + k * ta.x, y: p.y + k * ta.y },
      c2: { x: q.x - k * tb.x, y: q.y - k * tb.y },
      to: q,
    });
    a = b;
    p = q;
  }
  return out;
}

/** "d" verisini alt yollara çevirir. Bozuk veride hata atar. */
export function parsePathData(d: string): Subpath[] {
  const tokens = tokenize(d);
  const subpaths: Subpath[] = [];
  let i = 0;
  let command = "";
  let current: Point = { x: 0, y: 0 };
  let start: Point = current;
  let segments: Segment[] = [];
  let closed = false;
  let open = false;
  // Yansıtılan kol (S ve T için): önceki parçanın son kolu.
  let lastCubic: Point | null = null;
  let lastQuad: Point | null = null;

  const finish = () => {
    if (open) subpaths.push({ start, segments, closed });
    segments = [];
    closed = false;
    open = false;
  };
  const num = (): number => {
    const t = tokens[i++];
    if (typeof t !== "number") throw new Error("Expected a number in path data");
    return t;
  };
  const flag = (): boolean => num() !== 0;

  while (i < tokens.length) {
    const t = tokens[i];
    if (typeof t === "string") {
      command = t;
      i++;
    } else if (command === "") {
      throw new Error("Path data must start with a command");
    }
    const rel = command === command.toLowerCase();
    const ox = rel ? current.x : 0;
    const oy = rel ? current.y : 0;
    const upper = command.toUpperCase();
    let cubicHandle: Point | null = null;
    let quadHandle: Point | null = null;
    // Z'den sonra M'siz gelen çizim komutu, kapanan alt yolun başından yeni alt yol açar.
    if (upper !== "M" && upper !== "Z" && !open) {
      open = true;
      start = current;
    }
    switch (upper) {
      case "M": {
        finish();
        current = { x: ox + num(), y: oy + num() };
        start = current;
        open = true;
        // Ardından gelen çiftler L sayılır.
        command = rel ? "l" : "L";
        break;
      }
      case "Z": {
        if (open) {
          closed = true;
          // Z'den sonra yeni komut gelmezse aynı başlangıçtan devam edilir.
          subpaths.push({ start, segments, closed });
          segments = [];
          closed = false;
          open = false;
        }
        current = start;
        command = "";
        break;
      }
      case "L": {
        const to = { x: ox + num(), y: oy + num() };
        segments.push(line(current, to));
        current = to;
        break;
      }
      case "H": {
        const to = { x: (rel ? current.x : 0) + num(), y: current.y };
        segments.push(line(current, to));
        current = to;
        break;
      }
      case "V": {
        const to = { x: current.x, y: (rel ? current.y : 0) + num() };
        segments.push(line(current, to));
        current = to;
        break;
      }
      case "C": {
        const c1 = { x: ox + num(), y: oy + num() };
        const c2 = { x: ox + num(), y: oy + num() };
        const to = { x: ox + num(), y: oy + num() };
        segments.push({ c1, c2, to });
        cubicHandle = c2;
        current = to;
        break;
      }
      case "S": {
        const c1 = lastCubic
          ? { x: 2 * current.x - lastCubic.x, y: 2 * current.y - lastCubic.y }
          : current;
        const c2 = { x: ox + num(), y: oy + num() };
        const to = { x: ox + num(), y: oy + num() };
        segments.push({ c1, c2, to });
        cubicHandle = c2;
        current = to;
        break;
      }
      case "Q":
      case "T": {
        const q: Point =
          upper === "Q"
            ? { x: ox + num(), y: oy + num() }
            : lastQuad
              ? { x: 2 * current.x - lastQuad.x, y: 2 * current.y - lastQuad.y }
              : current;
        const to = { x: ox + num(), y: oy + num() };
        segments.push({
          c1: {
            x: current.x + (2 / 3) * (q.x - current.x),
            y: current.y + (2 / 3) * (q.y - current.y),
          },
          c2: { x: to.x + (2 / 3) * (q.x - to.x), y: to.y + (2 / 3) * (q.y - to.y) },
          to,
        });
        quadHandle = q;
        current = to;
        break;
      }
      case "A": {
        const rx = num();
        const ry = num();
        const angle = num();
        const large = flag();
        const sweep = flag();
        const to = { x: ox + num(), y: oy + num() };
        segments.push(...arc(current, rx, ry, angle, large, sweep, to));
        current = to;
        break;
      }
      default:
        throw new Error(`Unknown path command: ${command}`);
    }
    lastCubic = cubicHandle;
    lastQuad = quadHandle;
  }
  finish();
  return subpaths;
}
