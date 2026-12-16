import {
  bindLayer,
  canFlexiBind,
  findLayer,
  flexiBindLayer,
  packageLayer,
  rigOf,
  setLayerGuide,
  type Id,
  type Layer,
} from "@kare/core";
import { t } from "../i18n";
import { addToLibrary } from "../library";
import type { MenuEnv } from "./env";
import type { MaybeItem, MenuGroup } from "./menu";
import { newLayerCommands } from "./newLayer";

/** Katman panelinin kendi işleri: ad yerinde düzenlenir, göz düğmesi kareye bakar. */
export interface LayerMenuHandlers {
  readonly rename: () => void;
  readonly visible: boolean;
  /** `everyFrame`: anahtarsız, bütün karelerde (Alt+tık gibi). */
  readonly toggleVisible: (everyFrame: boolean) => void;
  /** Göz bu karede anahtar yazar mı? */
  readonly keyed: boolean;
  readonly toggleLock: () => void;
}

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

/** Katman satırının menüsü; katman açılmadan önce etkin yapılmış olmalı. */
export function layerMenu(env: MenuEnv, layer: Layer, on: LayerMenuHandlers): MaybeItem[] {
  return [
    { label: t("Rename"), onSelect: on.rename },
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
    env.action("layer.group"),
    bindLayerMenu(env, layer.id),
    "separator",
    {
      label: on.visible ? t("Hide") : t("Show"),
      ...(on.keyed ? { title: t("From this frame on (adds a key)") } : {}),
      onSelect: () => on.toggleVisible(false),
    },
    on.keyed && {
      label: layer.visible ? t("Hide on every frame") : t("Show on every frame"),
      onSelect: () => on.toggleVisible(true),
    },
    { label: layer.locked ? t("Unlock") : t("Lock"), onSelect: on.toggleLock },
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
    { label: t("Add to library"), onSelect: () => void saveToLibrary(env, layer.id) },
    "separator",
    env.action("layer.delete", t("Delete")),
  ];
}

/** Katman listesinin boş yerinin menüsü. */
export function layerListMenu(env: MenuEnv): MaybeItem[] {
  return [
    { heading: t("New layer") },
    ...newLayerCommands(env.store, env.editor, env.layers),
    "separator",
    env.action("edit.paste"),
  ];
}
