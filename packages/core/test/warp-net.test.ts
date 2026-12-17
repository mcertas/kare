import type { Vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  addNetPoint,
  createDocument,
  createImageLayer,
  deleteNetPoints,
  evaluate,
  findLayer,
  layerPointIds,
  linkNetPoints,
  moveNetRest,
  removeWarpNet,
  resetWarpPoints,
  setWarpPointPositions,
  startWarpNet,
  warpField,
  warpPoint,
  wrapInWarpLayer,
  type Command,
  type KareDocument,
  type WarpMesh,
  type WarpNet,
} from "../src";
import { segmentsCross, triangulate } from "../src/warp-net";

const mesh = (net: WarpNet): WarpMesh => ({
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  cols: 1,
  rows: 1,
  points: [],
  net,
});
const net = (points: [number, number][], edges: [number, number][]): WarpNet => ({
  points: points.map(([x, y], i) => ({ id: `p${i}`, x, y, restX: x, restY: y })),
  edges: edges.map(([a, b]) => [`p${a}`, `p${b}`]),
});
const bend = (n: WarpNet, to: Vec2[], p: Vec2) => {
  const field = warpField(mesh(n), to);
  return field ? warpPoint(field, p) : p;
};
const near = (p: Vec2, x: number, y: number, digits = 3) => {
  expect(p.x).toBeCloseTo(x, digits);
  expect(p.y).toBeCloseTo(y, digits);
};

describe("üçgenleme", () => {
  it("alanı boşluksuz kaplar ve çizilen çizgiler üçgen kenarı olur", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let round = 0; round < 20; round++) {
      const points = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        ...Array.from({ length: 12 }, () => ({ x: 5 + random() * 90, y: 5 + random() * 90 })),
      ];
      const at = (i: number) => points[i] as Vec2;
      // Çizgiler birbirini kesmez (komutlar kesişime nokta koyar).
      const free = !segmentsCross(at(0), at(2), at(4), at(5));
      const triangles = triangulate(
        points,
        free
          ? [
              [0, 2],
              [4, 5],
            ]
          : [[0, 2]],
      );
      if (free) expect(triangles.some((t) => t.includes(4) && t.includes(5))).toBe(true);
      const area = triangles.reduce((sum, t) => {
        const [a, b, c] = t.map((i) => points[i] as Vec2) as [Vec2, Vec2, Vec2];
        return sum + ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
      }, 0);
      expect(area).toBeCloseTo(10000, 3);
      expect(triangles.some((t) => t.includes(0) && t.includes(2))).toBe(true);
    }
  });

  it("bir doğru üstündeki noktalar üçgen vermez", () => {
    expect(
      triangulate(
        [
          { x: 0, y: 0 },
          { x: 5, y: 5 },
          { x: 9, y: 9 },
        ],
        [],
      ),
    ).toEqual([]);
  });
});

describe("çizilen ağın bükümü", () => {
  const square = net(
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ],
    [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ],
  );

  it("kımıldamayan ağ etkisizdir; noktalar kendi yerine, içi doğrusal gider", () => {
    expect(warpField(mesh(square), square.points)).toBeNull();
    const to = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 100 },
      { x: 0, y: 100 },
    ];
    near(bend(square, to, { x: 100, y: 0 }), 200, 0);
    near(bend(square, to, { x: 50, y: 50 }), 100, 50);
  });

  it("sınırda sürekli: kenarın iki yanındaki noktalar yan yana kalır", () => {
    const to = [
      { x: -20, y: 10 },
      { x: 130, y: -30 },
      { x: 90, y: 120 },
      { x: 0, y: 100 },
    ];
    for (const t of [0.1, 0.5, 0.9]) {
      const inside = bend(square, to, { x: 100 * t, y: 0.001 });
      const outside = bend(square, to, { x: 100 * t, y: -0.001 });
      near(inside, outside.x, outside.y, 1);
    }
  });

  it("tek çizgi kolu bükülür: kalınlık korunur", () => {
    const arm = net(
      [
        [0, 0],
        [100, 0],
      ],
      [[0, 1]],
    );
    // 90° dönen çizginin 10 yanındaki nokta yine 10 yanında.
    const to = [
      { x: 0, y: 0 },
      { x: 0, y: 100 },
    ];
    near(bend(arm, to, { x: 50, y: 10 }), -10, 50);
    near(bend(arm, to, { x: 50, y: 0 }), 0, 50);
  });

  it("tek nokta yalnızca taşır", () => {
    near(bend(net([[10, 10]], []), [{ x: 15, y: 12 }], { x: 40, y: 40 }), 45, 42);
  });
});

describe("ağ komutları", () => {
  function setup() {
    const image = createImageLayer("Pic", "data:image/png;base64,AA==", 200, 100);
    let doc: KareDocument = { ...createDocument(), layers: [image] };
    const run = (c: Command) => (doc = c.apply(doc));
    const { command, layerId } = wrapInWarpLayer(doc, image.id, "Warp");
    run(command);
    run(startWarpNet(doc, layerId));
    const add = (id: string, x: number, y: number, from?: string) =>
      run(addNetPoint(doc, layerId, { id, rest: { x, y }, at: { x, y } }, { from }));
    const current = () => {
      const l = findLayer(doc, layerId);
      if (l?.type !== "warp" || !l.mesh.net) throw new Error("ağ yok");
      return l.mesh.net;
    };
    return { run, add, current, layerId, image, get: () => doc };
  }

  it("kesişen çizgiye nokta konur; noktayı silmek komşularını bağlar", () => {
    const s = setup();
    s.add("a", 0, 0);
    s.add("b", 100, 100, "a");
    s.add("c", 100, 0);
    s.add("d", 0, 100, "c");
    expect(s.current().points).toHaveLength(5);
    expect(s.current().edges).toHaveLength(4);
    const middle = s.current().points.find((p) => !["a", "b", "c", "d"].includes(p.id));
    expect(middle).toMatchObject({ restX: 50, restY: 50 });

    const t = setup();
    t.add("a", 0, 0);
    t.add("b", 50, 0, "a");
    t.add("c", 100, 0, "b");
    t.run(linkNetPoints(t.get(), t.layerId, "c", "b"));
    expect(t.current().edges).toHaveLength(2);
    t.run(deleteNetPoints(t.get(), t.layerId, new Set(["b"])));
    expect(t.current().edges).toEqual([["a", "c"]]);
  });

  it("resim ağla bükülür, anahtar alır; ağı yerleştirmek resmi bükmez", () => {
    const s = setup();
    s.add("a", 0, 50);
    s.add("b", 100, 50, "a");
    s.add("c", 200, 50, "b");
    const shown = (frame: number) =>
      evaluate(s.get(), frame).layers.find((l) => l.id === s.image.id);
    expect(shown(0)).toMatchObject({ kind: "image", mesh: null });
    s.run(setWarpPointPositions(s.get(), s.layerId, new Map([["c", { x: 160, y: 120 }]]), 10));
    expect(Object.keys(s.get().animation.points)).toEqual(["c"]);
    const at = shown(10);
    if (at?.kind !== "image" || !at.mesh) throw new Error("bükülmedi");
    // Sağ kenarın ortası ağın ucuyla gider.
    const { cols, rows, points } = at.mesh;
    const end = points[(rows / 2) * (cols + 1) + cols];
    near(end as Vec2, 160, 120);

    const before = s.get();
    s.run(moveNetRest(s.get(), s.layerId, new Set(["c"]), { x: 5, y: 0 }));
    expect(s.current().points[2]).toMatchObject({ x: 205, restX: 205 });
    expect(s.get().animation.points["c"]?.keys.at(-1)?.value).toEqual({ x: 165, y: 120 });
    expect(shown(0)).toMatchObject({ mesh: null });
    expect(before).not.toBe(s.get());
  });

  it("Reset dinlenmeye döndürür; ızgaraya dönmek ağı ve anahtarlarını siler; geri alınır", () => {
    const s = setup();
    s.add("a", 0, 0);
    s.add("b", 100, 0, "a");
    s.run(setWarpPointPositions(s.get(), s.layerId, new Map([["b", { x: 90, y: 30 }]])));
    s.run(resetWarpPoints(s.get(), s.layerId));
    expect(s.current().points[1]).toMatchObject({ x: 100, y: 0 });
    s.run(setWarpPointPositions(s.get(), s.layerId, new Map([["b", { x: 90, y: 30 }]]), 5));
    const warp = findLayer(s.get(), s.layerId);
    expect(warp && layerPointIds(warp)).toEqual(["a", "b"]);
    const before = s.get();
    const command = removeWarpNet(before, s.layerId);
    s.run(command);
    expect(s.get().animation.points).toEqual({});
    const grid = findLayer(s.get(), s.layerId);
    expect(grid?.type === "warp" && "net" in grid.mesh).toBe(false);
    expect(command.revert(s.get())).toEqual(before);
  });
});
