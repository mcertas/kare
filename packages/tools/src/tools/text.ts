import { addLayer, createTextLayer, flattenLayers, locateLayer } from "@kare/core";
import { invert, transformPoint } from "@kare/geometry";
import type { Tool } from "../tool";

/** Yeni metnin içeriği; panelde hemen seçilip yazılarak değiştirilir. */
export const NEW_TEXT = "Text";

/**
 * Metin aracı: tuvale tıklayınca o noktada yeni bir metin katmanı açar (etkin katmanın hemen
 * üstüne, aynı grupta) ve onu etkin katman yapar. Yazı, font ve boyut katman ayarlarındaki
 * Text bölümünde değişir.
 */
export function createTextTool(): Tool {
  return {
    id: "text",
    label: "Text",
    shortcut: "f",
    cursor: "text",
    showsPoints: false,
    hint: "Click on the canvas to add a text layer there; type the text in its Text section. Font, size, color and Reveal (typewriter) are there too.",

    pointerDown(e, ctx) {
      const doc = ctx.doc();
      const active = ctx.activeNode();
      const location = active ? locateLayer(doc.layers, active.id) : null;
      const parentId = location?.parent?.id ?? null;
      const index = location ? location.index + 1 : doc.layers.length;
      // Tıklanan nokta yeni katmanın (üst grubun) koordinatına çevrilir.
      // Kök katman kameranın altındadır: kamera hareket etmişse tıklanan yer ona göre çevrilir.
      const parentMatrix = parentId ? ctx.worldMatrix(parentId) : ctx.rootMatrix();
      const inverse = invert(parentMatrix);
      const at = inverse ? transformPoint(inverse, e.worldPoint) : e.worldPoint;
      const name = `Text ${flattenLayers(doc.layers).length + 1}`;
      const layer = createTextLayer(name, NEW_TEXT, at);
      ctx.execute(addLayer(doc, layer, parentId, index));
      ctx.setActiveLayer(layer.id);
    },
  };
}
