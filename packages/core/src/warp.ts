import type { Mat2D, Vec2 } from "@kare/geometry";
import type { WarpMesh, WarpPoint } from "./document";
import { netAffine, netField, type NetField } from "./warp-net";

// Warp ızgarası (Smart Warp). Dinlenme ızgarası düzgündür; noktaların dinlenme köşelerinden
// farkları (yer değiştirmeler) Catmull-Rom bikübik olarak ara değerlenir. Böylece büküm hücre
// sınırlarında kırılmaz (eğimi süreklidir) ve dinlenmedeki ızgara hiçbir şeyi değiştirmez.
// Izgaranın dışındaki noktalar en yakın kenarın yer değiştirmesini alır (yırtılma olmaz).

/** Bükümü taşıyan noktalar: çizilen ağınkiler, yoksa ızgaranın köşeleri. */
export const warpPoints = (mesh: WarpMesh | undefined): readonly WarpPoint[] =>
  mesh?.net?.points ?? mesh?.points ?? [];

/** Noktaları yerlerine koyulmuş ızgara ya da ağ (`points`, `warpPoints` sırasıyla). */
export function withWarpPoints(mesh: WarpMesh, points: readonly WarpPoint[]): WarpMesh {
  const { net } = mesh;
  if (!net) return { ...mesh, points };
  return {
    ...mesh,
    net: {
      ...net,
      points: net.points.map((p, i) => ({ ...p, x: points[i]?.x ?? p.x, y: points[i]?.y ?? p.y })),
    },
  };
}

/** Noktaların dinlenme yerleri, `warpPoints` sırasıyla. */
export const warpRestPoints = (mesh: WarpMesh): Vec2[] =>
  mesh.net
    ? mesh.net.points.map((p) => ({ x: p.restX, y: p.restY }))
    : mesh.points.map((_, k) =>
        warpRestPoint(mesh, k % (mesh.cols + 1), Math.floor(k / (mesh.cols + 1))),
      );

/** Bir karede çözülmüş büküm: ızgara ya da çizilen ağ. */
export type WarpField = GridField | NetField;

/** Çözülmüş ızgara: dinlenme dikdörtgeni ve köşelerin yer değiştirmeleri. */
export interface GridField {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly cols: number;
  readonly rows: number;
  /**
   * Köşe yer değiştirmeleri, satır satır, her yanda bir köşe payla: `(i, j)` köşesi
   * `(j + 1) · (cols + 3) + i + 1` konumundadır (i, j ∈ −1..cols+1, −1..rows+1). Paydaki
   * köşeler kenardan doğrusal uzatılır (2·kenar − içteki); böylece kenar hücreleri de düzgün
   * kalır ve doğrusal bükümler (kaydırma, eğme) aynen korunur.
   */
  readonly dx: Float64Array;
  readonly dy: Float64Array;
}

/** Yer değiştirmeleri paylı diziye yazar ve payı kenarlardan doğrusal uzatır. */
function padded(values: Float64Array, cols: number, rows: number): Float64Array {
  const stride = cols + 3;
  const out = new Float64Array(stride * (rows + 3));
  const at = (i: number, j: number) => (j + 1) * stride + i + 1;
  const get = (i: number, j: number) => out[at(i, j)] ?? 0;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) out[at(i, j)] = values[j * (cols + 1) + i] ?? 0;
    out[at(-1, j)] = 2 * get(0, j) - get(1, j);
    out[at(cols + 1, j)] = 2 * get(cols, j) - get(cols - 1, j);
  }
  for (let i = -1; i <= cols + 1; i++) {
    out[at(i, -1)] = 2 * get(i, 0) - get(i, 1);
    out[at(i, rows + 1)] = 2 * get(i, rows) - get(i, rows - 1);
  }
  return out;
}

/** `(i, j)` köşesinin dinlenme konumu. */
export function warpRestPoint(mesh: WarpMesh, i: number, j: number): Vec2 {
  return { x: mesh.x + (mesh.width * i) / mesh.cols, y: mesh.y + (mesh.height * j) / mesh.rows };
}

/**
 * Izgaranın ya da ağın `positions` (görünen konumlar, `warpPoints` sırasıyla) ile bükümü. Hiçbir
 * köşe yerinden oynamamışsa `null` (büküm etkisiz).
 */
export function warpField(mesh: WarpMesh, positions: readonly Vec2[]): WarpField | null {
  if (mesh.net) return netField(mesh.net, positions);
  const count = (mesh.cols + 1) * (mesh.rows + 1);
  if (positions.length !== count) return null;
  const dx = new Float64Array(count);
  const dy = new Float64Array(count);
  let moved = false;
  for (let j = 0; j <= mesh.rows; j++) {
    for (let i = 0; i <= mesh.cols; i++) {
      const k = j * (mesh.cols + 1) + i;
      const rest = warpRestPoint(mesh, i, j);
      const p = positions[k] ?? rest;
      dx[k] = p.x - rest.x;
      dy[k] = p.y - rest.y;
      if (dx[k] !== 0 || dy[k] !== 0) moved = true;
    }
  }
  if (!moved) return null;
  const { x, y, width, height, cols, rows } = mesh;
  return {
    x,
    y,
    width,
    height,
    cols,
    rows,
    dx: padded(dx, cols, rows),
    dy: padded(dy, cols, rows),
  };
}

/** Catmull-Rom ağırlıkları ve türevleri (`t` ∈ [0, 1], dört komşu köşe için). */
function weights(t: number): [number[], number[]] {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2],
    [
      (-3 * t2 + 4 * t - 1) / 2,
      (9 * t2 - 10 * t) / 2,
      (-9 * t2 + 8 * t + 1) / 2,
      (3 * t2 - 2 * t) / 2,
    ],
  ];
}

/**
 * `p` noktasında (warp katmanı koordinatında) bükümün yerel afin yaklaşımı: noktayı tam olarak
 * bükülmüş konumuna taşır, doğrusal kısmı bükümün o noktadaki türevidir (kollar bununla döner).
 */
export function warpAffine(field: WarpField, p: Vec2): Mat2D {
  if ("triangles" in field) return netAffine(field, p);
  const { cols, rows } = field;
  const su = cols / field.width;
  const sv = rows / field.height;
  const rawU = (p.x - field.x) * su;
  const rawV = (p.y - field.y) * sv;
  // Dışarıda kenara kenetlenir; o yönde büküm sabit olduğundan türev de sıfırdır.
  const u = Math.min(cols, Math.max(0, rawU));
  const v = Math.min(rows, Math.max(0, rawV));
  const du = rawU === u ? su : 0;
  const dv = rawV === v ? sv : 0;
  const i = Math.min(cols - 1, Math.floor(u));
  const j = Math.min(rows - 1, Math.floor(v));
  const [wu, wuD] = weights(u - i);
  const [wv, wvD] = weights(v - j);
  let x = 0;
  let y = 0;
  let xu = 0;
  let yu = 0;
  let xv = 0;
  let yv = 0;
  const stride = cols + 3;
  for (let b = 0; b < 4; b++) {
    // (i − 1, j − 1 + b) köşesi paylı dizide (j + b) · stride + i.
    const row = (j + b) * stride + i;
    for (let a = 0; a < 4; a++) {
      const cx = field.dx[row + a] ?? 0;
      const cy = field.dy[row + a] ?? 0;
      const w = (wu[a] ?? 0) * (wv[b] ?? 0);
      const wU = (wuD[a] ?? 0) * (wv[b] ?? 0);
      const wV = (wu[a] ?? 0) * (wvD[b] ?? 0);
      x += w * cx;
      y += w * cy;
      xu += wU * cx;
      yu += wU * cy;
      xv += wV * cx;
      yv += wV * cy;
    }
  }
  const ma = 1 + xu * du;
  const mb = yu * du;
  const mc = xv * dv;
  const md = 1 + yv * dv;
  return [ma, mb, mc, md, p.x + x - (ma * p.x + mc * p.y), p.y + y - (mb * p.x + md * p.y)];
}

/** `p` noktasının bükülmüş konumu. */
export function warpPoint(field: WarpField, p: Vec2): Vec2 {
  const m = warpAffine(field, p);
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
}
