import {
  bindPoints,
  boxBounds,
  createId,
  defaultPerspective,
  deleteEdge,
  evaluateCamera,
  findLayer,
  findSymbol,
  fitWarpMesh,
  isLayerEditable,
  layerKeyFrame,
  listInterpolations,
  locateLayer,
  resetCamera,
  resetWarpPoints,
  warpPoints,
  rigOf,
  setCameraValues,
  setContourClosed,
  setKeysInterpolation,
  setPerspective,
  splitSegment,
  toggleHiddenEdge,
  updateLayer,
  weldPoints,
  withPerspectiveKind,
  type Id,
  type OrderDirection,
  type PerspectiveKind,
  type VectorLayer,
} from "@kare/core";
import { selectedShapes, shapePointIds, type CanvasPick } from "@kare/tools";
import { msg, t, translate } from "../i18n";
import { boneMenu } from "./boneMenu";
import { clearDrawingItem, holdMenu } from "./drawingMenu";
import type { MenuEnv } from "./env";
import { putInBoneMenu } from "./layerMenu";
import type { ContextMenuItem, MaybeItem, MenuGroup } from "./menu";
import { newLayerCommands } from "./newLayer";

const ORDER: readonly { direction: OrderDirection; label: string }[] = [
  { direction: "front", label: msg("To front") },
  { direction: "forward", label: msg("Forward") },
  { direction: "backward", label: msg("Backward") },
  { direction: "back", label: msg("To back") },
];

const activeVector = (env: MenuEnv): VectorLayer | null => {
  const id = env.editor.getState().activeLayerId;
  const layer = id === null ? undefined : findLayer(env.store.getState().doc, id);
  return layer?.type === "vector" ? layer : null;
};

/**
 * Sağ tık önce altındakini seçer; zaten seçiliyse seçim (çoklu seçim) korunur. Çizgi ve dolgu
 * şeklin tamamını, nokta yalnızca o noktayı seçer.
 */
export function selectForMenu(env: MenuEnv, pick: CanvasPick): void {
  const { editor } = env;
  if (pick.boneId !== null) {
    editor.setSelectedBone(pick.boneId);
    return;
  }
  const layer = activeVector(env);
  if (!pick.hit || !layer) return;
  const { hit } = pick;
  const { selection } = editor.getState();
  if (hit.kind === "point") {
    if (!selection.has(hit.pointId)) editor.setSelection([hit.pointId]);
    return;
  }
  const shape = layer.shapes.find((s) => s.id === hit.shapeId);
  if (shape && !selectedShapes(layer, selection).includes(shape)) {
    editor.setSelection(shapePointIds(shape));
  }
}

/** İmlecin altındaki öteki katmanlar: tek katmansa doğrudan, çoksa alt menü. */
export function selectLayerItems(env: MenuEnv, pick: CanvasPick): ContextMenuItem[] {
  const doc = env.store.getState().doc;
  const active = env.editor.getState().activeLayerId;
  const items = pick.layers
    .filter((id) => id !== active)
    .flatMap((id) => {
      const layer = findLayer(doc, id);
      return layer ? [{ name: layer.name, onSelect: () => env.editor.setActiveLayer(id) }] : [];
    });
  const only = items[0];
  if (!only) return [];
  if (items.length === 1) {
    return [
      {
        label: t('Select layer "{name}"', { name: only.name }),
        title: t("Work on the drawing under the pointer"),
        onSelect: only.onSelect,
      },
    ];
  }
  return [
    {
      label: t("Select layer"),
      title: t("Drawings under the pointer, the top one first"),
      items: items.map(({ name, onSelect }) => ({ label: name, onSelect })),
    },
  ];
}

/** Seçili noktaları bir kemiğe bağlama alt menüsü; katman iskelette değilse `null`. */
function bindPointsMenu(env: MenuEnv, layer: VectorLayer): MenuGroup | null {
  const rig = rigOf(env.store.getState().doc, layer.id);
  if (!rig || rig.bones.length === 0) return null;
  const ids = [...env.editor.getState().selection];
  const bindings = rig.pointBindings ?? {};
  const bound = new Set(ids.map((id) => bindings[id]));
  const bind = (boneId: Id | null) =>
    env.store.execute(bindPoints(env.store.getState().doc, layer.id, ids, boneId));
  return {
    label: t("Bind to bone"),
    title: t("The selected points move with the bone"),
    items: [
      ...rig.bones.map((b) => ({
        label: b.name,
        checked: bound.size === 1 && bound.has(b.id),
        onSelect: () => bind(b.id),
      })),
      "separator",
      {
        label: t("Unbind"),
        disabled: bound.size === 1 && bound.has(undefined),
        onSelect: () => bind(null),
      },
    ],
  };
}

/** Tıklanan çizgi ya da noktanın kendi işleri. */
function outlineItems(env: MenuEnv, layer: VectorLayer, pick: CanvasPick): MaybeItem[] {
  const { hit } = pick;
  if (!hit || hit.kind === "fill") return [];
  const { editor, store } = env;
  const contour = layer.shapes
    .find((s) => s.id === hit.shapeId)
    ?.contours.find((c) => c.id === hit.contourId);
  if (!contour) return [];
  const closing: MaybeItem = contour.points.length > 2 && {
    label: contour.closed ? t("Open shape") : t("Close shape"),
    onSelect: () =>
      store.execute(setContourClosed(store.getState().doc, layer.id, contour.id, !contour.closed)),
  };
  if (hit.kind === "segment") {
    const from = contour.points[hit.index];
    return [
      {
        label: t("Add point here"),
        onSelect: () => {
          const id = createId("pt");
          store.execute(
            splitSegment(store.getState().doc, layer.id, contour.id, hit.index, hit.t, id),
          );
          editor.setSelection([id]);
        },
      },
      {
        label:
          from && contour.hiddenEdges?.includes(from.id)
            ? t("Show this line")
            : t("Hide this line"),
        title: t("Only the line between two points; the fill stays"),
        onSelect: () =>
          store.execute(toggleHiddenEdge(store.getState().doc, layer.id, contour.id, hit.index)),
      },
      {
        label: t("Delete this line"),
        title: t("A closed shape opens here and loses its fill"),
        onSelect: () => {
          store.execute(deleteEdge(store.getState().doc, layer.id, contour.id, hit.index));
          editor.setSelection([]);
        },
      },
      closing,
    ];
  }
  const { selection } = editor.getState();
  const pointOnly = (run: () => void) => () => {
    editor.setSelection([hit.pointId]);
    run();
  };
  const whole = selectedShapes(layer, selection).every((s) =>
    shapePointIds(s).every((id) => selection.has(id)),
  );
  const [a, b] = [...selection];
  const weld =
    selection.size === 2 && a && b ? weldPoints(store.getState().doc, layer.id, a, b) : null;
  const pointItems: MaybeItem[] = [
    {
      label: t("Smooth"),
      title: t("Compute handles automatically from neighboring points"),
      onSelect: () => editor.perform({ type: "smooth" }),
    },
    {
      label: t("Sharpen"),
      title: t("Remove handles and make a sharp corner"),
      onSelect: () => editor.perform({ type: "sharpen" }),
    },
    weld && {
      label: t("Weld"),
      title: t("Join the two ends into one point"),
      onSelect: () => {
        store.execute(weld);
        editor.setSelection([b ?? ""]);
      },
    },
  ];
  // Şekil bütünüyle seçiliyken tıklanan noktanın işleri ayrı durur; yoksa hepsi etkilenirdi.
  return whole && selection.size > 1
    ? [
        {
          label: t("This point"),
          items: [
            {
              label: t("Smooth"),
              onSelect: pointOnly(() => editor.perform({ type: "smooth" })),
            },
            {
              label: t("Sharpen"),
              onSelect: pointOnly(() => editor.perform({ type: "sharpen" })),
            },
            { label: t("Delete"), onSelect: pointOnly(() => void editor.deleteSelection()) },
          ],
        },
        closing,
      ]
    : [...pointItems, closing];
}

function shapeMenu(env: MenuEnv, layer: VectorLayer, pick: CanvasPick): MaybeItem[] {
  const shapes = selectedShapes(layer, env.editor.getState().selection);
  return [
    ...outlineItems(env, layer, pick),
    "separator",
    env.action("edit.cut"),
    env.action("edit.copy"),
    env.action("edit.paste"),
    env.action("edit.duplicate"),
    env.action("edit.copyStyle", t("Copy style")),
    env.action("edit.pasteStyle", t("Paste style")),
    "separator",
    env.action("edit.flipHorizontal", t("Flip horizontally")),
    env.action("edit.flipVertical", t("Flip vertically")),
    {
      label: t("Order"),
      items: ORDER.map(({ direction, label }) => ({
        label: t(label),
        onSelect: () => env.editor.perform({ type: "order", direction }),
      })),
    },
    shapes.length > 1 && {
      label: t("Combine (cut holes)"),
      title: t("Combines the selected shapes into one; nested ones become holes"),
      onSelect: () => env.editor.perform({ type: "combine" }),
    },
    shapes.some((s) => s.contours.length > 1) && {
      label: t("Separate pieces"),
      title: t("Makes the parts that don't touch into shapes of their own"),
      onSelect: () => env.editor.perform({ type: "separate" }),
    },
    bindPointsMenu(env, layer),
    putInBoneMenu(env, layer),
    env.action("layer.emitParticles", t("Particles from this shape")),
    "separator",
    ...selectLayerItems(env, pick),
    "separator",
    env.action("edit.delete"),
  ];
}

/** Etkin katmanın türüne ya da aracına özgü işler (boş yere tıklanınca). */
function activeLayerItems(env: MenuEnv, pick: CanvasPick): MaybeItem[] {
  const { editor, store, mainStore } = env;
  const { activeLayerId, frame, interpolation, actionId, toolId, selection } = editor.getState();
  const doc = store.getState().doc;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  const keyFrame = actionId === null ? layerKeyFrame(doc, activeLayerId, frame) : frame;

  if (toolId === "camera" && actionId === null) {
    return [
      frame > 0 && {
        label: t("Add camera key"),
        title: t("Keep the camera as it is on this frame"),
        onSelect: () => {
          const now = mainStore.getState().doc;
          const { x, y, zoom, rotation } = evaluateCamera(now, frame);
          mainStore.execute(
            setCameraValues(now, { x, y, zoom, rotation }, frame, "Key camera", interpolation),
          );
        },
      },
      {
        label: t("Reset camera"),
        title: t("Remove the camera's keys and go back to the whole page"),
        onSelect: () => mainStore.execute(resetCamera(mainStore.getState().doc)),
      },
    ];
  }
  if (toolId === "perspective") {
    const guide = mainStore.getState().doc.perspective;
    const set = (kind: PerspectiveKind) => {
      const { perspective, meta } = mainStore.getState().doc;
      const next = perspective
        ? withPerspectiveKind(perspective, kind, meta)
        : defaultPerspective(kind, meta);
      mainStore.execute(
        setPerspective(
          mainStore.getState().doc,
          next,
          perspective ? "Change perspective" : "Add perspective",
        ),
      );
    };
    const kinds: readonly { kind: PerspectiveKind; label: string }[] = [
      { kind: 1, label: t("1 point") },
      { kind: 2, label: t("2 points") },
      { kind: 3, label: t("3 points") },
    ];
    return [
      ...kinds.map(({ kind, label }) => ({
        label,
        checked: guide?.kind === kind,
        onSelect: () => set(kind),
      })),
      env.action("view.perspectiveSnap"),
      guide && {
        label: t("Remove perspective guide"),
        onSelect: () => mainStore.execute(setPerspective(mainStore.getState().doc, null)),
      },
    ];
  }
  if (!layer) return [];
  if (!isLayerEditable(doc, layer.id)) {
    const locked = locateLayer(doc.layers, layer.id);
    const owner = layer.locked ? layer : locked?.ancestors.find((a) => a.locked);
    return owner
      ? [
          {
            label: t('Unlock layer "{name}"', { name: owner.name }),
            onSelect: () =>
              store.execute(
                updateLayer(store.getState().doc, owner.id, { locked: false }, "Toggle lock"),
              ),
          },
        ]
      : [];
  }
  if (layer.type === "vector" && layer.text) {
    const under = pick.layers.includes(layer.id) && boxBounds(layer) !== null;
    return under ? [{ label: t("Edit text"), onSelect: () => editText(env, layer.id) }] : [];
  }
  if (layer.type === "raster" || layer.type === "switch") {
    return [
      env.action("animation.newDrawing"),
      env.action("animation.duplicateDrawing"),
      holdMenu(env, layer.id),
      clearDrawingItem(env, layer),
    ];
  }
  if (layer.type === "warp") {
    const ids = warpPoints(layer.mesh)
      .map((p) => p.id)
      .filter((id) => selection.has(id));
    return [
      {
        label: ids.length > 0 ? t("Reset selected mesh points") : t("Reset mesh"),
        onSelect: () =>
          store.execute(
            resetWarpPoints(
              store.getState().doc,
              layer.id,
              keyFrame,
              interpolation,
              ids.length > 0 ? new Set(ids) : undefined,
            ),
          ),
      },
      !layer.mesh.net && {
        label: t("Fit mesh to content"),
        onSelect: () => mainStore.execute(fitWarpMesh(mainStore.getState().doc, layer.id)),
      },
    ];
  }
  if (layer.type === "symbol" && findSymbol(mainStore.getState().doc, layer.symbolId)) {
    return [{ label: t("Edit symbol"), onSelect: () => editor.setEditingSymbol(layer.symbolId) }];
  }
  return [];
}

function editText(env: MenuEnv, layerId: Id) {
  env.editor.setActiveLayer(layerId);
  env.editor.setTool("text");
  env.editor.editText(layerId);
}

/** Görünen hareket yolunun tıklanan karesi. */
function pathItems(env: MenuEnv, pathFrame: number): MaybeItem[] {
  const { editor, store } = env;
  const target = editor.motionPathTarget();
  const doc = store.getState().doc;
  const channels =
    target?.kind === "bone"
      ? Object.keys(doc.animation.bones[target.boneId] ?? {}).map(
          (property) =>
            ({ kind: "bone", boneId: target.boneId, property }) as {
              kind: "bone";
              boneId: Id;
              property: "angle";
            },
        )
      : target
        ? (["x", "y"] as const).map((property) => ({
            kind: "layer" as const,
            layerId: target.layerId,
            property,
          }))
        : [];
  const layerId = target?.layerId ?? null;
  const frame = layerKeyFrame(doc, layerId, pathFrame);
  const keys = channels
    .filter((c) =>
      (c.kind === "layer"
        ? doc.animation.layers[c.layerId]?.[c.property]
        : doc.animation.bones[c.boneId]?.[c.property]
      )?.keys.some((k) => k.frame === frame),
    )
    .map((channel) => ({ channel, frame }));
  return [
    {
      label: t("Go to frame {n}", { n: pathFrame }),
      onSelect: () => {
        env.stopPlayback();
        editor.setFrame(pathFrame);
      },
    },
    keys.length > 0 && {
      label: t("Interpolation"),
      items: listInterpolations().map((i) => ({
        label: translate(i.label),
        onSelect: () => store.execute(setKeysInterpolation(store.getState().doc, keys, i.id)),
      })),
    },
  ];
}

function emptyMenu(env: MenuEnv, pick: CanvasPick): MaybeItem[] {
  const doc = env.store.getState().doc;
  const active = env.editor.getState().activeLayerId;
  const textId = pick.layers.find((id) => {
    const layer = findLayer(doc, id);
    return layer?.type === "vector" && layer.text !== undefined;
  });
  return [
    ...(pick.pathFrame !== null ? pathItems(env, pick.pathFrame) : []),
    "separator",
    ...selectLayerItems(env, pick),
    textId !== undefined &&
      textId !== active && { label: t("Edit text"), onSelect: () => editText(env, textId) },
    "separator",
    ...activeLayerItems(env, pick),
    "separator",
    env.action("edit.paste"),
    env.action("edit.selectAll"),
    { label: t("New layer"), items: newLayerCommands(env.store, env.editor, env.layers) },
    "separator",
    env.action("view.fit"),
    env.action("view.actualSize"),
    {
      label: t("Show"),
      items: [
        env.action("view.grid", t("Grid")),
        env.action("animation.onionSkin", t("Onion skin")),
        env.action("view.motionPath", t("Motion path")),
        env.action("view.allPoints", t("All points")),
        env.action("view.perspective", t("Perspective guide")),
      ].filter((x) => x !== null),
    },
    "separator",
    env.action("file.documentSettings"),
  ];
}

/** Tuvalin sağ tık menüsü (ADR 0083): şekil, nokta, kemik ya da boş yer. */
export function canvasMenu(env: MenuEnv, pick: CanvasPick): MaybeItem[] {
  selectForMenu(env, pick);
  if (pick.boneId !== null) {
    return [...boneMenu(env), "separator", ...selectLayerItems(env, pick)];
  }
  const layer = activeVector(env);
  if (layer && pick.hit) return shapeMenu(env, layer, pick);
  return emptyMenu(env, pick);
}
