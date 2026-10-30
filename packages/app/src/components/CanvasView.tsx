import type { ResolvedScene } from "@kare/core";
import { vec2 } from "@kare/geometry";
import {
  createCanvas2DRenderer,
  createViewport,
  fitRect,
  panBy,
  resizeViewport,
  zoomAt,
  type Renderer,
  type Viewport,
} from "@kare/render";
import { useCallback, useEffect, useRef, useState } from "react";
import { isTypingTarget } from "../keyboard";

const WHEEL_ZOOM_SPEED = 0.0015;
const PINCH_ZOOM_SPEED = 0.01;
const LINE_HEIGHT_PX = 16;

function sceneRect(scene: ResolvedScene) {
  return { x: 0, y: 0, width: scene.width, height: scene.height };
}

export function CanvasView({ scene }: { scene: ResolvedScene }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const viewportRef = useRef<Viewport | null>(null);
  const sceneRef = useRef(scene);
  const frameRef = useRef(0);
  const spaceHeldRef = useRef(false);
  const panPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const [zoom, setZoom] = useState(1);
  const [cursor, setCursor] = useState<"default" | "grab" | "grabbing">("default");

  // Fare her hareket ettiğinde değil, kare başına en fazla bir kez çiz.
  const requestRender = useCallback(() => {
    if (frameRef.current !== 0) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const viewport = viewportRef.current;
      if (viewport) rendererRef.current?.render(sceneRef.current, viewport);
    });
  }, []);

  const setViewport = useCallback(
    (viewport: Viewport) => {
      viewportRef.current = viewport;
      setZoom(viewport.zoom);
      requestRender();
    },
    [requestRender],
  );

  const fit = useCallback(() => {
    const viewport = viewportRef.current;
    if (viewport) setViewport(fitRect(viewport, sceneRect(sceneRef.current)));
  }, [setViewport]);

  useEffect(() => {
    sceneRef.current = scene;
    requestRender();
  }, [scene, requestRender]);

  // Renderer kurulumu ve tuval boyutunun kapsayıcıya uydurulması.
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!container || !canvas || !ctx) return;

    const renderer = createCanvas2DRenderer(ctx);
    rendererRef.current = renderer;

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      const current = viewportRef.current;
      const next = current
        ? resizeViewport(current, width, height, dpr)
        : fitRect(createViewport(width, height, dpr), sceneRect(sceneRef.current));
      viewportRef.current = next;
      setZoom(next.zoom);
      // Boyut değişince tuval silinir; titremesin diye hemen çiz.
      renderer.render(sceneRef.current, next);
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      rendererRef.current = null;
    };
  }, []);

  // Tekerlek ile imleç etrafında zoom. React'in onWheel'i pasif olduğu için
  // preventDefault yapabilmek adına dinleyiciyi elle ekliyoruz.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const viewport = viewportRef.current;
      if (!viewport) return;
      const delta =
        e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * LINE_HEIGHT_PX : e.deltaY;
      // Dokunmatik yüzeyde iki parmak sıkıştırma ctrlKey ile gelir.
      const speed = e.ctrlKey ? PINCH_ZOOM_SPEED : WHEEL_ZOOM_SPEED;
      const rect = canvas.getBoundingClientRect();
      const point = vec2(e.clientX - rect.left, e.clientY - rect.top);
      setViewport(zoomAt(viewport, point, Math.exp(-delta * speed)));
    };

    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [setViewport]);

  // Space basılıyken sol tuşla kaydırma; Shift+1 ile sığdırma.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (!spaceHeldRef.current) {
          spaceHeldRef.current = true;
          if (!panPointerRef.current) setCursor("grab");
        }
      } else if (e.code === "Digit1" && e.shiftKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        fit();
      }
    };
    const release = () => {
      spaceHeldRef.current = false;
      if (!panPointerRef.current) setCursor("default");
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") release();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
    };
  }, [fit]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const isPan = e.button === 1 || (e.button === 0 && spaceHeldRef.current);
    if (!isPan) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    panPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    setCursor("grabbing");
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pan = panPointerRef.current;
    const viewport = viewportRef.current;
    if (!pan || pan.id !== e.pointerId || !viewport) return;
    setViewport(panBy(viewport, e.clientX - pan.x, e.clientY - pan.y));
    panPointerRef.current = { ...pan, x: e.clientX, y: e.clientY };
  };

  const endPan = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panPointerRef.current?.id !== e.pointerId) return;
    panPointerRef.current = null;
    setCursor(spaceHeldRef.current ? "grab" : "default");
  };

  return (
    <main className="canvas-area" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="canvas"
        style={{ cursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        // Orta tuşun Windows'taki otomatik kaydırma moduna geçmesini engelle.
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="canvas-status">
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={fit} title="Ekrana sığdır (Shift+1)">
          Sığdır
        </button>
      </div>
    </main>
  );
}
