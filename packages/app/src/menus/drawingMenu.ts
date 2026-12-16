import {
  drawingHold,
  holdDrawing,
  layerKeyFrame,
  paintRaster,
  rasterDrawingAt,
  type Id,
  type Layer,
} from "@kare/core";
import { t } from "../i18n";
import type { MenuEnv } from "./env";
import type { MaybeItem, MenuGroup } from "./menu";

const HOLDS = [1, 2, 3, 4] as const;

/** Katmanın kendi karesi; aksiyon düzenlenirken aksiyonun karesi. */
export function ownFrame(env: MenuEnv, layerId: Id): number {
  const { frame, actionId } = env.editor.getState();
  return actionId === null ? layerKeyFrame(env.store.getState().doc, layerId, frame) : frame;
}

/** Görünen çizimin kaç kare duracağı (ikişer, üçer kare); ardından çizim yoksa `null`. */
export function holdMenu(env: MenuEnv, layerId: Id): MenuGroup | null {
  const doc = () => env.store.getState().doc;
  const frame = ownFrame(env, layerId);
  const hold = drawingHold(doc(), layerId, frame);
  if (hold === null) return null;
  return {
    label: t("Hold this drawing"),
    title: t("How many frames it stays; the drawings after it move along"),
    items: HOLDS.map((count) => ({
      label: count === 1 ? t("1 frame") : t("{n} frames", { n: count }),
      checked: hold === count,
      onSelect: () => {
        const command = holdDrawing(doc(), layerId, frame, count);
        if (command) env.store.execute(command);
      },
    })),
  };
}

/** Raster katmanda bu karedeki çizimi boşaltır; çizim ve süresi kalır. */
export function clearDrawingItem(env: MenuEnv, layer: Layer): MaybeItem {
  if (layer.type !== "raster") return null;
  const doc = env.store.getState().doc;
  const id = rasterDrawingAt(doc, layer.id, ownFrame(env, layer.id));
  if (!layer.drawings.find((d) => d.id === id)?.src) return null;
  return {
    label: t("Clear drawing"),
    title: t("Erase everything on this drawing"),
    onSelect: () =>
      env.store.execute(
        paintRaster(env.store.getState().doc, layer.id, id, "", { label: "Clear drawing" }),
      ),
  };
}
