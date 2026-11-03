import { createPoint, type KareDocument, type ResolvedShape, type StrokeBrush } from "@kare/core";
import { createBrushImages, drawStamps, shapeStamps } from "@kare/render";
import { useEffect, useMemo, useRef, useState } from "react";

interface BrushPreviewProps {
  doc: KareDocument;
  brush: StrokeBrush;
  color: string;
  /** Çizgi kalınlığı; önizlemede okunaklı olsun diye sınırlanır. */
  width: number;
}

const W = 220;
const H = 44;

/** Önizleme eğrisi: soldan sağa hafif S. */
const contours = [
  {
    id: "preview",
    closed: false,
    points: [
      { ...createPoint(12, H * 0.7), handleOut: { x: 60, y: -40 } },
      { ...createPoint(W - 12, H * 0.3), handleIn: { x: -60, y: 40 } },
    ],
  },
];

/** Seçili fırçanın ve ayarlarının küçük önizlemesi (şeridin üstünde çizilmiş bir S eğrisi). */
export function BrushPreview({ doc, brush, color, width }: BrushPreviewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  const sources = useMemo(() => new Map(doc.brushes.map((b) => [b.id, b.src])), [doc.brushes]);
  // İçe aktarılmış fırçaların görüntüleri yüklenince yeniden çizilir.
  const bitmaps = useRef(new Map<string, ImageBitmap | "loading">());
  const images = useMemo(
    () =>
      createBrushImages((id) => {
        const src = sources.get(id);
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
      }),
    [sources],
  );

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const shape: ResolvedShape = {
      id: "preview",
      contours,
      style: {
        fill: null,
        stroke: color,
        strokeWidth: Math.min(24, Math.max(4, width)),
        fillRule: "nonzero",
        brush,
      },
    };
    const image = brush.settings.tint ? images.tinted(brush.id, color) : images.tip(brush.id);
    if (image) drawStamps(ctx, shapeStamps(shape, 0), image, 1);
  }, [brush, color, width, images, loaded]);

  return (
    <canvas
      ref={canvas}
      className="brush-preview"
      width={W * (window.devicePixelRatio || 1)}
      height={H * (window.devicePixelRatio || 1)}
      style={{ width: W, height: H }}
      aria-label="Brush preview"
    />
  );
}
