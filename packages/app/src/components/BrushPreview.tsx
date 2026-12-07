import { createPoint, type KareDocument, type ResolvedShape, type StrokeBrush } from "@kare/core";
import { msg, t } from "../i18n";
import {
  createBrushImages,
  createGrainImages,
  drawBrushStamps,
  shapeDualStamps,
  shapeStamps,
} from "@kare/render";
import { useEffect, useMemo, useRef, useState } from "react";

interface BrushPreviewProps {
  doc: KareDocument;
  brush: StrokeBrush;
  color: string;
  /** Çizgi kalınlığı; önizlemede okunaklı olsun diye sınırlanır. */
  width: number;
  /** Önizlemenin boyutu (CSS pikseli); varsayılan geniş şerit. Küçük boyut fırça düğmesi içindir. */
  size?: { readonly width: number; readonly height: number };
  label?: string;
  /**
   * `stroke` (varsayılan): fırçayla çizilmiş S eğrisi. `tip`: fırçanın ucu (tek damga),
   * Photoshop'taki fırça listesi gibi; fırça düğmelerinde kullanılır.
   */
  mode?: "stroke" | "tip";
}

const DEFAULT_SIZE = { width: 220, height: 44 };

/** Fırça önizlemelerinin rengi: temanın yazı rengi (koyu temada da görünsün). */
export function swatchInk(): string {
  if (typeof document === "undefined") return "#16171b";
  const text = getComputedStyle(document.documentElement).getPropertyValue("--text").trim();
  return text || "#16171b";
}

/** Fırça düğmelerindeki küçük önizlemenin boyutu. */
export const SWATCH_SIZE = { width: 28, height: 28 };

/** Önizleme eğrisi: soldan sağa hafif S (kenarlardan payla). */
function previewContours(W: number, H: number) {
  const pad = Math.min(12, W * 0.12);
  const pull = W * 0.27;
  return [
    {
      id: "preview",
      closed: false,
      points: [
        { ...createPoint(pad, H * 0.7), handleOut: { x: pull, y: -H * 0.9 } },
        { ...createPoint(W - pad, H * 0.3), handleIn: { x: -pull, y: H * 0.9 } },
      ],
    },
  ];
}

/** Seçili fırçanın ve ayarlarının küçük önizlemesi (şeridin üstünde çizilmiş bir S eğrisi). */
export function BrushPreview({
  doc,
  brush,
  color,
  width,
  size = DEFAULT_SIZE,
  label = msg("Brush preview"),
  mode = "stroke",
}: BrushPreviewProps) {
  const { width: W, height: H } = size;
  const contours = useMemo(() => previewContours(W, H), [W, H]);
  // Küçük önizlemede çizgi kutuya sığsın.
  const maxStroke = Math.max(2, Math.min(24, H * 0.45));
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  const sources = useMemo(() => new Map(doc.brushes.map((b) => [b.id, b.src])), [doc.brushes]);
  // Fırça dokusu dokümanın dokusu olabilir (v2.26).
  const textures = useMemo(
    () => new Map((doc.textures ?? []).map((t) => [t.id, t.src])),
    [doc.textures],
  );
  // İçe aktarılmış fırçaların ve dokuların görüntüleri yüklenince yeniden çizilir.
  const bitmaps = useRef(new Map<string, ImageBitmap | "loading">());
  const bitmapOf = (src: string | undefined): ImageBitmap | null => {
    if (!src) return null;
    const cached = bitmaps.current.get(src);
    if (cached instanceof ImageBitmap) return cached;
    if (!cached) {
      bitmaps.current.set(src, "loading");
      void fetch(src)
        .then((r) => r.blob())
        .then((b) => createImageBitmap(b))
        .then((bitmap) => {
          bitmaps.current.set(src, bitmap);
          setLoaded((n) => n + 1);
        });
    }
    return null;
  };
  const images = useMemo(() => createBrushImages((id) => bitmapOf(sources.get(id))), [sources]);
  const grains = useMemo(() => createGrainImages((id) => bitmapOf(textures.get(id))), [textures]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const image = brush.settings.tint ? images.tinted(brush.id, color) : images.tip(brush.id);
    if (mode === "tip") {
      // Uç, kutuya orantılı sığdırılıp ortalanır.
      if (!image) return;
      const scale = (Math.min(W, H) * 0.92) / Math.max(image.width, image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      ctx.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
      return;
    }
    const shape: ResolvedShape = {
      id: "preview",
      contours,
      style: {
        fill: null,
        stroke: color,
        strokeWidth: Math.min(maxStroke, Math.max(Math.min(4, maxStroke), width)),
        fillRule: "nonzero",
        brush,
      },
    };
    if (image) {
      const dual = brush.settings.dual;
      const dualImage = dual ? images.tinted(dual.brushId, "#000000") : null;
      drawBrushStamps(ctx, shapeStamps(shape, 0), image, 1, {
        grain: brush.settings.grain,
        grains,
        dual:
          dual && dualImage
            ? { stamps: shapeDualStamps(shape, 0), image: dualImage, mode: dual.mode }
            : null,
      });
    }
  }, [brush, color, width, images, grains, loaded, W, H, contours, maxStroke, mode]);

  return (
    <canvas
      ref={canvas}
      className="brush-preview"
      width={W * (window.devicePixelRatio || 1)}
      height={H * (window.devicePixelRatio || 1)}
      style={{ width: W, height: H }}
      aria-label={t(label)}
    />
  );
}
