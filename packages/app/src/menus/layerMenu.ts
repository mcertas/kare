import {
  bindLayer,
  canFlexiBind,
  canGroupLayer,
  canMoveLayer,
  canMoveLayers,
  chainCommands,
  topLayers,
  flattenLayers,
  isContainer,
  showAllLayers,
  showOnlyLayer,
  findLayer,
  flexiBindLayer,
  layerVisibleAt,
  packageLayer,
  rigOf,
  setLayerGuide,
  setLayerVisibility,
  updateLayer,
  type Id,
  type Layer,
} from "@kare/core";
import { setCollapsedLayers } from "../collapsedLayers";
import { t } from "../i18n";
import { addToLibrary } from "../library";
import type { MenuEnv } from "./env";
import type { MaybeItem, MenuGroup } from "./menu";
import { newLayerCommands } from "./newLayer";

/** Katmanı iskeletin kemiklerine bağlama alt menüsü; iskeletin içinde değilse `null`. */
export function bindLayerMenu(env: MenuEnv, layerId: Id): MenuGroup | null {
  const doc = env.store.getState().doc;
  const rig = rigOf(doc, layerId);
  const layer = findLayer(doc, layerId);
  if (!rig || !layer || rig.bones.length === 0) return null;
  const bone = rig.layerBindings?.[layerId];
  const flexible = rig.flexiBindings?.[layerId] !== undefined;
  const run = (command: ReturnType<typeof bindLayer>) => env.store.execute(command);
  return {
    label: t("Bind to"),
    title: t("Make this layer follow a bone, or bend with all of them"),
    items: [
      ...(canFlexiBind(layer)
        ? [
            {
              label: t("Flexible (bends)"),
              checked: flexible,
              onSelect: () => run(flexiBindLayer(env.store.getState().doc, layerId, null)),
            },
            "separator" as const,
          ]
        : []),
      ...rig.bones.map((b) => ({
        label: b.name,
        checked: bone === b.id,
        onSelect: () => run(bindLayer(env.store.getState().doc, layerId, b.id)),
      })),
      "separator",
      {
        label: t("Not bound"),
        checked: !flexible && bone === undefined,
        onSelect: () =>
          run(
            flexible
              ? flexiBindLayer(env.store.getState().doc, layerId, undefined)
              : bindLayer(env.store.getState().doc, layerId, null),
          ),
      },
    ],
  };
}

const anyHidden = (layers: readonly Layer[]): boolean =>
  layers.some(
    (l) => !l.visible || (isContainer(l) && l.type !== "switch" && anyHidden(l.children)),
  );

/** Katmanı bir iskelete koyma: var olan kemik katmanları ya da yeni bir tane. */
export function putInBoneMenu(env: MenuEnv, layer: Layer): MenuGroup | null {
  const doc = env.store.getState().doc;
  if (rigOf(doc, layer.id) || !canGroupLayer(doc, layer.id) || layer.type === "bone") return null;
  const rigs = flattenLayers(doc.layers).flatMap(({ layer: l }) =>
    l.type === "bone" && canMoveLayer(doc, layer.id, l.id, "into") ? [l] : [],
  );
  return {
    label: t("Put in bone layer"),
    title: t("A skeleton moves only the drawings inside its layer"),
    items: [
      ...rigs.flatMap((rig) => [
        { heading: rig.name },
        canFlexiBind(layer) && rig.bones.length > 0
          ? {
              label: t("Bends with the bones"),
              onSelect: () => env.layers.putInBoneLayer(rig.id, true),
            }
          : null,
        {
          label: rig.bones.length > 0 ? t("Bind it later") : t("Put inside"),
          onSelect: () => env.layers.putInBoneLayer(rig.id, false),
        },
      ]),
      "separator" as const,
      {
        label: t("New bone layer"),
        title: t("Wraps this layer; then draw bones with Add Bone"),
        onSelect: () => env.layers.putInBoneLayer(null, false),
      },
    ].filter((item) => item !== null),
  };
}

async function saveToLibrary(env: MenuEnv, layerId: Id) {
  const pkg = packageLayer(env.store.getState().doc, layerId);
  if (!pkg) return;
  try {
    await addToLibrary(pkg);
    env.notify(t('Added "{name}" to the library.', { name: pkg.meta.name }));
  } catch {
    env.notify(t("Couldn't save to the library."));
  }
}

/**
 * Katman satırının menüsü (katman paneli ve zaman çizelgesi); katman açılmadan önce etkin
 * yapılmış olmalı. `rename` yalnızca katman panelinde verilir: ad orada yerinde düzenlenir.
 */
export function layerMenu(env: MenuEnv, layer: Layer, rename?: () => void): MaybeItem[] {
  const { store, editor } = env;
  const { actionId, frame } = editor.getState();
  const doc = store.getState().doc;
  // Göz düğmesi gibi: 0. karede bütün kareler, başka karede o kareden itibaren anahtar.
  const at = actionId === null ? frame : null;
  const visible = at === null ? layer.visible : layerVisibleAt(doc, layer.id, at);
  const keyed = at !== null && (at > 0 || doc.animation.visibility?.[layer.id] !== undefined);
  const show = (value: boolean, when: number | null) =>
    store.execute(setLayerVisibility(store.getState().doc, layer.id, value, when));
  return [
    rename && { label: t("Rename"), onSelect: rename },
    env.action("layer.duplicate", t("Duplicate")),
    {
      label: t("Copy"),
      onSelect: () => {
        const text = env.clipboard.copyLayer();
        if (text) env.notify(text);
      },
    },
    env.action("edit.paste"),
    "separator",
    env.action("layer.group", t("Group")),
    env.action("layer.ungroup", t("Ungroup")),
    putInBoneMenu(env, layer),
    bindLayerMenu(env, layer.id),
    "separator",
    env.action("edit.flipHorizontal", t("Flip horizontally")),
    env.action("edit.flipVertical", t("Flip vertically")),
    "separator",
    {
      label: visible ? t("Hide") : t("Show"),
      ...(keyed ? { title: t("From this frame on (adds a key)") } : {}),
      onSelect: () => show(keyed ? !visible : !layer.visible, keyed ? at : null),
    },
    keyed && {
      label: layer.visible ? t("Hide on every frame") : t("Show on every frame"),
      onSelect: () => show(!layer.visible, null),
    },
    {
      label: t("Show only this"),
      title: t("Hide every other layer on every frame"),
      onSelect: () => store.execute(showOnlyLayer(store.getState().doc, layer.id)),
    },
    anyHidden(doc.layers) && {
      label: t("Show all layers"),
      onSelect: () => store.execute(showAllLayers(store.getState().doc)),
    },
    {
      label: layer.locked ? t("Unlock") : t("Lock"),
      onSelect: () =>
        store.execute(
          updateLayer(store.getState().doc, layer.id, { locked: !layer.locked }, "Toggle lock"),
        ),
    },
    env.action("layer.raise", t("Raise")),
    env.action("layer.lower", t("Lower")),
    "separator",
    {
      label: t("Settings"),
      items: [
        env.action("layer.effects"),
        env.action("layer.time"),
        env.action("layer.path"),
        env.action("layer.depth"),
      ].filter((x) => x !== null),
    },
    {
      label: t("Guide (not exported)"),
      checked: layer.guide === true,
      onSelect: () =>
        env.store.execute(setLayerGuide(env.store.getState().doc, layer.id, !layer.guide)),
    },
    env.action("layer.convertToSymbol"),
    !isContainer(layer) && env.action("layer.frameByFrame", t("Convert to frame-by-frame")),
    { label: t("Add to library"), onSelect: () => void saveToLibrary(env, layer.id) },
    "separator",
    env.action("layer.delete", t("Delete")),
  ];
}

/** Birkaç katman birlikte seçiliyken katman satırının menüsü (ADR 0086). */
export function manyLayersMenu(env: MenuEnv, ids: ReadonlySet<Id>): MaybeItem[] {
  const { store } = env;
  const doc = () => store.getState().doc;
  const chosen = topLayers(doc(), ids);
  const layers = chosen.flatMap((id) => findLayer(doc(), id) ?? []);
  const forAll = (label: string, patch: Partial<Pick<Layer, "visible" | "locked">>) => () =>
    store.execute(
      chainCommands(
        doc(),
        label,
        chosen.map((id) => (d) => updateLayer(d, id, patch, label)),
      ),
    );
  const rigs = flattenLayers(doc().layers).flatMap(({ layer }) =>
    layer.type === "bone" && canMoveLayers(doc(), ids, layer.id, "into") ? [layer] : [],
  );
  return [
    { heading: t("{n} layers", { n: chosen.length }) },
    env.action("layer.group", t("Group")),
    {
      label: t("Put in bone layer"),
      title: t("A skeleton moves only the drawings inside its layer"),
      items: [
        ...rigs.flatMap((rig) => [
          { heading: rig.name },
          ...(rig.bones.length > 0
            ? [
                {
                  label: t("Bends with the bones"),
                  onSelect: () => env.layers.putInBoneLayer(rig.id, true),
                },
              ]
            : []),
          {
            label: rig.bones.length > 0 ? t("Bind it later") : t("Put inside"),
            onSelect: () => env.layers.putInBoneLayer(rig.id, false),
          },
        ]),
        "separator",
        { label: t("New bone layer"), onSelect: () => env.layers.putInBoneLayer(null, false) },
      ],
    },
    "separator",
    layers.some((l) => l.visible) && {
      label: t("Hide"),
      onSelect: forAll("Hide layers", { visible: false }),
    },
    layers.some((l) => !l.visible) && {
      label: t("Show"),
      onSelect: forAll("Show layers", { visible: true }),
    },
    layers.some((l) => !l.locked) && {
      label: t("Lock"),
      onSelect: forAll("Lock layers", { locked: true }),
    },
    layers.some((l) => l.locked) && {
      label: t("Unlock"),
      onSelect: forAll("Unlock layers", { locked: false }),
    },
    "separator",
    env.action("layer.delete", t("Delete")),
  ];
}

/** Katman listesinin boş yerinin menüsü. */
export function layerListMenu(env: MenuEnv): MaybeItem[] {
  const doc = env.store.getState().doc;
  const groups = flattenLayers(doc.layers).flatMap(({ layer }) =>
    isContainer(layer) ? [layer.id] : [],
  );
  return [
    { heading: t("New layer") },
    ...newLayerCommands(env.store, env.editor, env.layers),
    "separator",
    env.action("edit.paste"),
    anyHidden(doc.layers) && {
      label: t("Show all layers"),
      onSelect: () => env.store.execute(showAllLayers(env.store.getState().doc)),
    },
    groups.length > 0 && { label: t("Expand all"), onSelect: () => setCollapsedLayers([]) },
    groups.length > 0 && { label: t("Collapse all"), onSelect: () => setCollapsedLayers(groups) },
  ];
}
