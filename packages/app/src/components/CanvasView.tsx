import type { ResolvedScene } from "@kare/core";
import { vec2 } from "@kare/geometry";
import {
  createCanvas2DRenderer,
  DEFAULT_CANVAS_THEME,
  type SceneGhost,
  createViewport,
  fitRect,
  panBy,
  resizeViewport,
  screenToWorld,
  zoomAt,
  type Renderer,
  type Viewport,
} from "@kare/render";
import type { Editor, EditorPointerEvent } from "@kare/tools";
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { isTypingTarget } from "../keyboard";
import { createFrameStats, type FrameStatsSnapshot } from "../perf";

const WHEEL_ZOOM_SPEED = 0.0015;
const PINCH_ZOOM_SPEED = 0.01;
const LINE_HEIGHT_PX = 16;

function sceneRect(scene: ResolvedScene) {
  return { x: 0, y: 0, width: scene.width, height: scene.height };
}

const NO_GHOSTS: readonly SceneGhost[] = [];

/** Tuvalin dışarıdan (menü, komut paleti) çağrılabilen işlemleri. */
export interface CanvasApi {
  fit(): void;
}

/** Açık temada çalışma alanı ve kağıt gölgesi daha açık. */
const LIGHT_CANVAS_THEME = {
  ...DEFAULT_CANVAS_THEME,
  workspace: "#d9dbe0",
  paperShadow: "rgba(0, 0, 0, 0.18)",
  paperBorder: "rgba(0, 0, 0, 0.25)",
};

interface CanvasViewProps {
  scene: ResolvedScene;
  editor: Editor;
  /** Etkin aracın imleci; kaydırma sırasında el imleci öncelikli. */
  toolCursor: string;
  theme: "dark" | "light";
  apiRef: MutableRefObject<CanvasApi | null>;
  /** Çizim süresi ve FPS göstergesi. */
  showStats: boolean;
  /** Tuvalin üstünde gösterilen kısa durum uyarısı (ör. kemiklerin kurulum duruşu). */
  banner?: string | null;
  /** Onion skin: komşu karelerin soluk sahneleri. */
  ghosts?: readonly SceneGhost[];
}

export function CanvasView({
  scene,
  editor,
  toolCursor,
  theme,
  apiRef,
  showStats,
  banner,
  ghosts = NO_GHOSTS,
}: CanvasViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const viewportRef = useRef<Viewport | null>(null);
  const sceneRef = useRef(scene);
  const ghostsRef = useRef(ghosts);
  const frameRef = useRef(0);
  const spaceHeldRef = useRef(false);
  const panPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const toolPointerRef = useRef<number | null>(null);

  const [statsRecorder] = useState(createFrameStats);
  const [stats, setStats] = useState<FrameStatsSnapshot | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panCursor, setPanCursor] = useState<"grab" | "grabbing" | null>(null);

  const draw = useCallback(
    (viewport: Viewport) => {
      editor.setViewPixelSize(1 / viewport.zoom);
      const start = performance.now();
      rendererRef.current?.render(
        sceneRef.current,
        viewport,
        editor.getOverlay(),
        ghostsRef.current,
      );
      statsRecorder.record(start, performance.now() - start);
    },
    [editor, statsRecorder],
  );

  // Fare her hareket ettiğinde değil, kare başına en fazla bir kez çiz.
  const requestRender = useCallback(() => {
    if (frameRef.current !== 0) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const viewport = viewportRef.current;
      if (viewport) draw(viewport);
    });
  }, [draw]);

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
    ghostsRef.current = ghosts;
    requestRender();
  }, [scene, ghosts, requestRender]);

  useEffect(() => editor.subscribeOverlay(requestRender), [editor, requestRender]);

  // Renderer kurulumu ve tuval boyutunun kapsayıcıya uydurulması.
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!container || !canvas || !ctx) return;

    rendererRef.current = createCanvas2DRenderer(ctx, {
      onImageLoad: requestRender,
      theme: theme === "light" ? LIGHT_CANVAS_THEME : DEFAULT_CANVAS_THEME,
    });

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
      draw(next);
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      rendererRef.current = null;
    };
  }, [draw, requestRender, theme]);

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

  // Gösterge açıkken yarım saniyede bir güncellenir.
  useEffect(() => {
    if (!showStats) return;
    const timer = window.setInterval(
      () => setStats(statsRecorder.snapshot(performance.now())),
      500,
    );
    return () => window.clearInterval(timer);
  }, [showStats, statsRecorder]);

  useEffect(() => {
    apiRef.current = { fit };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, fit]);

  // Space basılıyken sol tuşla kaydırma (Ctrl+Space komut paletidir, kaydırma değil).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (!spaceHeldRef.current) {
          spaceHeldRef.current = true;
          if (!panPointerRef.current) setPanCursor("grab");
        }
      }
    };
    const release = () => {
      spaceHeldRef.current = false;
      if (!panPointerRef.current) setPanCursor(null);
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

  const toToolEvent = (
    e: React.PointerEvent<HTMLCanvasElement>,
    viewport: Viewport,
  ): EditorPointerEvent => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      point: screenToWorld(viewport, vec2(e.clientX - rect.left, e.clientY - rect.top)),
      pixelSize: 1 / viewport.zoom,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      modKey: e.ctrlKey || e.metaKey,
      // Yalnızca kalemde: farenin basıncı sabittir (basılıyken 0.5) ve anlam taşımaz.
      ...(e.pointerType === "pen" ? { pressure: e.pressure } : {}),
    };
  };

  /**
   * Sürükleme tuvalin dışına taşsa da olaylar gelsin. İşaretçi artık etkin değilse (ör. pencere
   * gizliyken) yakalama hata verir; o durumda yakalamadan devam edilir.
   */
  const capturePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Yakalama yalnızca kolaylık; olmadan da sürükleme tuval üzerinde çalışır.
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const viewport = viewportRef.current;
    if (!viewport || panPointerRef.current || toolPointerRef.current !== null) return;

    if (e.button === 1 || (e.button === 0 && spaceHeldRef.current)) {
      e.preventDefault();
      capturePointer(e);
      panPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      setPanCursor("grabbing");
    } else if (e.button === 0) {
      capturePointer(e);
      toolPointerRef.current = e.pointerId;
      editor.pointerDown(toToolEvent(e, viewport));
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const pan = panPointerRef.current;
    if (pan) {
      if (pan.id !== e.pointerId) return;
      setViewport(panBy(viewport, e.clientX - pan.x, e.clientY - pan.y));
      panPointerRef.current = { ...pan, x: e.clientX, y: e.clientY };
      return;
    }
    if (toolPointerRef.current === null || toolPointerRef.current === e.pointerId) {
      editor.pointerMove(toToolEvent(e, viewport));
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panPointerRef.current?.id === e.pointerId) {
      panPointerRef.current = null;
      setPanCursor(spaceHeldRef.current ? "grab" : null);
      return;
    }
    const viewport = viewportRef.current;
    if (toolPointerRef.current === e.pointerId && viewport) {
      toolPointerRef.current = null;
      editor.pointerUp(toToolEvent(e, viewport));
    }
  };

  return (
    <main className="canvas-area" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="canvas"
        aria-label="Drawing canvas"
        style={{ cursor: panCursor ?? toolCursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => {
          if (toolPointerRef.current === null) editor.pointerLeave();
        }}
        // Orta tuşun Windows'taki otomatik kaydırma moduna geçmesini engelle.
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      {banner && (
        <div className="canvas-banner" role="status">
          {banner}
        </div>
      )}
      {showStats && stats && (
        <div className="perf-stats" aria-live="off">
          {stats.fps} FPS · render {stats.renderMs.toFixed(1)} ms · worst {stats.worstMs.toFixed(1)}{" "}
          ms
        </div>
      )}
      <div className="canvas-status">
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={fit} title="Fit to screen (Shift+1)">
          Fit
        </button>
      </div>
    </main>
  );
}
