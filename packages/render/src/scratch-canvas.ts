// Ekranda görünmeyen çizim tuvali. OffscreenCanvas'ı olmayan tarayıcılarda (Safari 16.4
// öncesi, Windows için WebKit) belgeye eklenmeyen sıradan bir <canvas> kullanılır.

export type ScratchCanvas = OffscreenCanvas | HTMLCanvasElement;
export type ScratchContext = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

export function createScratchCanvas(width: number, height = width): ScratchCanvas | null {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const isElement = (canvas: ScratchCanvas): canvas is HTMLCanvasElement =>
  typeof HTMLCanvasElement !== "undefined" && canvas instanceof HTMLCanvasElement;

/** Tuvalin 2B bağlamı (iki tuval türünde de aynı ayarlarla). */
export function scratchContext(
  canvas: ScratchCanvas,
  settings?: CanvasRenderingContext2DSettings,
): ScratchContext | null {
  return isElement(canvas) ? canvas.getContext("2d", settings) : canvas.getContext("2d", settings);
}

/** Tuvalin içeriği PNG olarak. */
export function scratchToPng(canvas: ScratchCanvas): Promise<Blob> {
  if (!isElement(canvas)) return canvas.convertToBlob({ type: "image/png" });
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode PNG"))),
      "image/png",
    ),
  );
}
