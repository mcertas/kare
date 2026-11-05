import type { DocumentMeta, LayerTransform } from "@kare/core";

/**
 * İçe aktarılan çizimin dönüşümü: `width × height` boyutundaki içerik sayfaya sığacak kadar
 * küçültülür (büyütülmez) ve ortalanır; pivot içeriğin ortasında.
 */
export function fitToPage(
  meta: Pick<DocumentMeta, "width" | "height">,
  width: number,
  height: number,
): LayerTransform {
  const scale = Math.min(1, meta.width / width, meta.height / height);
  const pivotX = width / 2;
  const pivotY = height / 2;
  return {
    x: meta.width / 2 - pivotX,
    y: meta.height / 2 - pivotY,
    rotation: 0,
    scaleX: scale,
    scaleY: scale,
    pivotX,
    pivotY,
  };
}
