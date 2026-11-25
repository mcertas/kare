import { addLayer, createTextLayer, findLayer, locateLayer, nextLayerName } from "@kare/core";
import { invert, transformPoint } from "@kare/geometry";
import { hitText } from "../text-drag";
import type { Tool } from "../tool";

/** Yeni metnin içeriği; tuvaldeki yazma kutusunda seçili gelir, yazınca değişir. */
export const NEW_TEXT = "Text";

/**
 * Metin aracı: bir metnin üstüne tıklayınca onun yazısını tuvalde düzenler; boş yere tıklayınca
 * o noktada yeni bir metin katmanı açar (etkin katmanın hemen üstüne, aynı grupta), onu etkin
 * yapar ve yazısını düzenlemeye başlar (v2.16). Font ve boyut katman ayarlarındaki Text
 * bölümünde değişir.
 */
export function createTextTool(): Tool {
  return {
    id: "text",
    label: "Text",
    shortcut: "f",
    cursor: "text",
    showsPoints: false,
    hint: "Click on the canvas to add a text there and type it; click a text to edit it. Enter or Esc finishes, Shift+Enter starts a new line. Font, size, color and Reveal (typewriter) are in the text's Text section.",

    pointerDown(e, ctx) {
      const doc = ctx.doc();
      // Var olan metin (not değil): yazısı düzenlenir.
      const hit = hitText(ctx, e);
      const hitLayer = hit === null ? undefined : findLayer(doc, hit);
      if (hitLayer?.type === "vector" && hitLayer.text) {
        ctx.setActiveLayer(hitLayer.id);
        ctx.editText(hitLayer.id);
        return;
      }
      // Yazarken boş yere tıklamak yalnızca yazmayı bitirir (yeni metin açmaz).
      if (ctx.editingText() !== null) {
        ctx.editText(null);
        return;
      }
      const active = ctx.activeNode();
      const location = active ? locateLayer(doc.layers, active.id) : null;
      const parentId = location?.parent?.id ?? null;
      const index = location ? location.index + 1 : doc.layers.length;
      // Tıklanan nokta yeni katmanın (üst grubun) koordinatına çevrilir.
      // Kök katman kameranın altındadır: kamera hareket etmişse tıklanan yer ona göre çevrilir.
      const parentMatrix = parentId ? ctx.worldMatrix(parentId) : ctx.rootMatrix();
      const inverse = invert(parentMatrix);
      const at = inverse ? transformPoint(inverse, e.worldPoint) : e.worldPoint;
      const name = nextLayerName(doc.layers, "Text");
      const layer = createTextLayer(name, NEW_TEXT, at);
      ctx.execute(addLayer(doc, layer, parentId, index));
      ctx.setActiveLayer(layer.id);
      ctx.editText(layer.id);
    },
  };
}
