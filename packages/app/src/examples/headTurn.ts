import {
  addAction,
  commitActionView,
  actionView,
  createAction,
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  findLayer,
  setBoneValues,
  setWarpPointPositions,
  warpRestPoint,
  wrapInWarpLayer,
  type KareDocument,
  type PathPoint,
  type Shape,
  type WarpLayer,
} from "@kare/core";

// Örnek proje: tek kadranla sol–orta–sağ kafa dönüşü (Smart Warp). Yüz bir warp katmanının
// içindedir; "Turn Right" ve "Turn Left" aksiyonları ızgarayı yana büker, "Head Turn" kemiği
// ikisini de sürer. Ana animasyonda kadran bir kez sağa, bir kez sola döner.

/** `n` otomatik noktalı elips (çok nokta: büküm şekli düzgün izlesin). */
function ellipse(cx: number, cy: number, rx: number, ry: number, n: number): PathPoint[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    return { ...createPoint(cx + rx * Math.cos(a), cy + ry * Math.sin(a)), mode: "auto" };
  });
}

/** Otomatik noktalı açık eğri. */
function curve(points: readonly [number, number][]): PathPoint[] {
  return points.map(([x, y]) => ({ ...createPoint(x, y), mode: "auto" }));
}

function faceShapes(): Shape[] {
  const ink = { stroke: "#3b2a20", strokeWidth: 6 };
  return [
    createShape(ellipse(960, 520, 230, 280, 24), { fill: "#f2c9a0", ...ink }, true),
    createShape(ellipse(880, 470, 26, 34, 12), { fill: "#ffffff", ...ink }, true),
    createShape(ellipse(1040, 470, 26, 34, 12), { fill: "#ffffff", ...ink }, true),
    createShape(ellipse(886, 476, 12, 14, 8), { fill: "#3b2a20", stroke: null }, true),
    createShape(ellipse(1046, 476, 12, 14, 8), { fill: "#3b2a20", stroke: null }, true),
    createShape(
      curve([
        [960, 500],
        [940, 580],
        [962, 600],
        [985, 592],
      ]),
      { fill: null, ...ink },
    ),
    createShape(
      curve([
        [890, 670],
        [925, 690],
        [960, 696],
        [995, 690],
        [1030, 670],
      ]),
      { fill: null, ...ink },
    ),
    createShape(
      curve([
        [835, 410],
        [880, 396],
        [920, 410],
      ]),
      { fill: null, ...ink },
    ),
    createShape(
      curve([
        [1000, 410],
        [1040, 396],
        [1085, 410],
      ]),
      { fill: null, ...ink },
    ),
  ];
}

/** Dönüş pozu: iç sütunlar `amount` kadar yana, en çok ortadakiler; kenarlar yerinde. */
function turnPose(warp: WarpLayer, amount: number) {
  const { cols, rows } = warp.mesh;
  return new Map(
    warp.mesh.points.map((p, k) => {
      const i = k % (cols + 1);
      const j = Math.floor(k / (cols + 1));
      const rest = warpRestPoint(warp.mesh, i, j);
      const column = Math.sin((Math.PI * i) / cols);
      const row = j === 0 || j === rows ? 0.5 : 1;
      return [p.id, { x: rest.x + amount * column * row, y: rest.y }];
    }),
  );
}

export function headTurnExample(): KareDocument {
  const base = createDocument({ name: "Head Turn" });
  const face = { ...createVectorLayer("Face"), shapes: faceShapes() };
  const dial = createBone({ name: "Head Turn", x: 120, y: 960, length: 140, color: "#3d74ff" });
  const controls = { ...createBoneLayer("Controls"), bones: [dial] };
  let doc: KareDocument = { ...base, layers: [face, controls] };

  const wrap = wrapInWarpLayer(doc, face.id, "Head");
  doc = wrap.command.apply(doc);
  const warpId = wrap.layerId;

  for (const [name, to, amount] of [
    ["Turn Right", 45, 110],
    ["Turn Left", -45, -110],
  ] as const) {
    const action = createAction(name, { boneId: dial.id, from: 0, to }, 10);
    doc = addAction(doc, action).apply(doc);
    let view = actionView(doc, action.id);
    const warp = findLayer(view, warpId) as WarpLayer;
    view = setWarpPointPositions(view, warpId, turnPose(warp, amount), 10, "ease").apply(view);
    doc = commitActionView(doc, action.id, view, name).apply(doc);
  }

  // Ana animasyon: dur, sağa dön, sola dön, ortaya dön.
  for (const [frame, angle] of [
    [0, 0],
    [12, 0],
    [36, 45],
    [60, 45],
    [96, -45],
    [120, -45],
    [144, 0],
  ] as const) {
    doc = setBoneValues(doc, controls.id, dial.id, { angle }, frame, "Turn", "ease").apply(doc);
  }
  return { ...doc, meta: { ...doc.meta, duration: 168 } };
}
