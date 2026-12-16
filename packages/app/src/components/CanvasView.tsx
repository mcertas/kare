import { findLayer, type ResolvedScene } from "@kare/core";
import { vec2 } from "@kare/geometry";
import {
  createHybridRenderer,
  createWebGPURenderer,
  DEFAULT_CANVAS_THEME,
  type HybridRenderer,
  type RendererStatus,
  type SceneGhost,
  createViewport,
  fitRect,
  panBy,
  resizeViewport,
  setRotation,
  snapRotation,
  zoomAt,
  type Viewport,
} from "@kare/render";
import type { Editor, EditorPointerEvent } from "@kare/tools";
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { createFrameStats, type FrameStatsSnapshot } from "../perf";
import { useMenu } from "./MenuHost";
import { canvasMenu } from "../menus/canvasMenu";
import { TextEditBox } from "./TextEditBox";
import { createGestureTracker } from "../gestures";
import {
  coalescedBefore,
  eraserTool,
  pointerRole,
  predictedAfter,
  toEditorEvent,
} from "../pointer";

import { t } from "../i18n";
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
  /** Tuvalin ortası çevresinde yakınlaştırır (1'den büyük) ya da uzaklaştırır (v2.16). */
  zoomBy(factor: number): void;
  /** Gerçek boyut: %100 (v2.16). */
  actualSize(): void;
  /** Görünümü tuvalin ortası çevresinde döndürür, derece (v2.11). */
  rotateBy(degrees: number): void;
  /** Görünümün dönüşünü sıfırlar. */
  resetRotation(): void;
}

/** Görünüm açısı, ekranda yazılacak tam derece (-179…180). */
export function rotationDegrees(viewport: Pick<Viewport, "rotation">): number {
  const deg = Math.round(((viewport.rotation ?? 0) * 180) / Math.PI);
  return deg === -180 ? 180 : deg === 0 ? 0 : deg;
}

/** Açık temada çalışma alanı ve kağıt gölgesi daha açık. */
const LIGHT_CANVAS_THEME = {
  ...DEFAULT_CANVAS_THEME,
  workspace: "#d9dbe0",
  paperShadow: "rgba(0, 0, 0, 0.18)",
  paperBorder: "rgba(0, 0, 0, 0.25)",
};

/**
 * Koyu temada çalışma alanı orta gri (v2.16): sayfanın dışına taşan koyu çizgiler de açık
 * renkliler de görünsün (eskiden neredeyse siyahtı, koyu çizgiler kayboluyordu).
 */
const DARK_CANVAS_THEME = {
  ...DEFAULT_CANVAS_THEME,
  workspace: "#45474e",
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
  /** Ekran kartıyla çizim (WebGPU, v2.8); kapalıysa ya da yoksa Canvas2D. */
  gpuDrawing?: boolean;
  /** Dokunma hareketleri (v2.10): iki parmakla dokunuş geri alır, üç parmakla yineler. */
  onUndo?: () => void;
  onRedo?: () => void;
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
  gpuDrawing = true,
  onUndo,
  onRedo,
  banner,
  ghosts = NO_GHOSTS,
}: CanvasViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Alttaki WebGPU tuvali; üstteki tuval editör yardımcılarını (ya da her şeyi) çizer. */
  const gpuCanvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<HybridRenderer | null>(null);
  const gpuDrawingRef = useRef(gpuDrawing);
  const viewportRef = useRef<Viewport | null>(null);
  /** Tuvalin penceredeki son sol üst köşesi (v2.16: üst kenar kayınca çizim yerinde kalsın). */
  const lastBoxRef = useRef<{ top: number; left: number } | null>(null);
  const sceneRef = useRef(scene);
  const ghostsRef = useRef(ghosts);
  const frameRef = useRef(0);
  /**
   * Kaydırma ya da (Shift ile, v2.11) döndürme sürüklemesi: orta tuş veya kalemin yan düğmesi.
   * `raw`: döndürmede yapışmadan önceki açı.
   */
  const panPointerRef = useRef<{
    id: number;
    x: number;
    y: number;
    rotate: boolean;
    raw: number;
  } | null>(null);
  /** Parmakla döndürmede yapışmadan önceki açı; hareket başlarken görünümün açısı. */
  const gestureRotationRef = useRef(0);
  const toolPointerRef = useRef<number | null>(null);
  /** Bu oturumda kalem kullanıldı mı (v2.9): kullanıldıysa dokunuşlar çizmez (avuç içi reddi). */
  const penSeenRef = useRef(false);
  /** Silgi ucuyla basarken geçilen araçtan önceki araç; bırakınca geri dönülür. */
  const eraserRestoreRef = useRef<string | null>(null);
  /** Son basışın türü: kalemin yan düğmesi sağ tık menüsü açmasın. */
  const lastPointerRef = useRef<string>("mouse");
  /** İmlecin tuvaldeki son yeri (pencere koordinatı): Menü tuşu menüyü orada açar. */
  const hoverRef = useRef<{ x: number; y: number } | null>(null);
  const menu = useMenu();
  /** Dokunma hareketleri (v2.10); kalem görüldükten sonra tek parmak da kaydırır. */
  const [gestures] = useState(() =>
    createGestureTracker({ panWithOneFinger: () => penSeenRef.current }),
  );
  /** Tek parmakla çizim sürüyorsa o parmak; ikinci parmak değince çizim iptal edilir. */
  const touchToolRef = useRef<number | null>(null);

  const [statsRecorder] = useState(createFrameStats);
  const [stats, setStats] = useState<FrameStatsSnapshot | null>(null);
  const [zoom, setZoom] = useState(1);
  const [, setViewTick] = useState(0);
  const [rotation, setRotationDegrees] = useState(0);
  const [panCursor, setPanCursor] = useState<"grab" | "grabbing" | null>(null);
  const [backend, setBackend] = useState<RendererStatus | null>(null);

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
      // Tuvaldeki yazma kutusu (v2.16) kaydırınca yazıyla birlikte gitsin.
      setViewTick((t) => t + 1);
      setZoom(viewport.zoom);
      setRotationDegrees(rotationDegrees(viewport));
      requestRender();
    },
    [requestRender],
  );

  const fit = useCallback(() => {
    const viewport = viewportRef.current;
    if (viewport) setViewport(fitRect(viewport, sceneRect(sceneRef.current)));
  }, [setViewport]);

  const zoomBy = useCallback(
    (factor: number) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      setViewport(zoomAt(viewport, { x: viewport.width / 2, y: viewport.height / 2 }, factor));
    },
    [setViewport],
  );

  const actualSize = useCallback(() => {
    const viewport = viewportRef.current;
    if (viewport) zoomBy(1 / viewport.zoom);
  }, [zoomBy]);

  const rotateBy = useCallback(
    (degrees: number) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      // Adımlar 90°'nin katlarına denk gelsin: 15° adımla 0'a dönülebilsin.
      const target = ((rotationDegrees(viewport) + degrees) * Math.PI) / 180;
      setViewport(setRotation(viewport, target));
    },
    [setViewport],
  );

  const resetRotation = useCallback(() => {
    const viewport = viewportRef.current;
    if (viewport) setViewport(setRotation(viewport, 0));
  }, [setViewport]);

  useEffect(() => {
    sceneRef.current = scene;
    ghostsRef.current = ghosts;
    requestRender();
  }, [scene, ghosts, requestRender]);

  useEffect(() => editor.subscribeOverlay(requestRender), [editor, requestRender]);

  useEffect(() => {
    gpuDrawingRef.current = gpuDrawing;
    rendererRef.current?.setGpuEnabled(gpuDrawing);
    requestRender();
  }, [gpuDrawing, requestRender]);

  // Renderer kurulumu ve tuval boyutunun kapsayıcıya uydurulması.
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const gpuCanvas = gpuCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!container || !canvas || !gpuCanvas || !ctx) return;

    const canvasTheme = theme === "light" ? LIGHT_CANVAS_THEME : DARK_CANVAS_THEME;
    const hybrid = createHybridRenderer(ctx, {
      onImageLoad: requestRender,
      theme: canvasTheme,
      onBackendChange: setBackend,
    });
    hybrid.setGpuEnabled(gpuDrawingRef.current);
    rendererRef.current = hybrid;

    // WebGPU kurulumu zaman uyumsuz; hazır olana dek Canvas2D çizer.
    let cancelled = false;
    let gpu: Awaited<ReturnType<typeof createWebGPURenderer>> = null;
    void createWebGPURenderer(gpuCanvas, {
      theme: canvasTheme,
      onImageLoad: requestRender,
      onLost: () => {
        hybrid.setGpu(null);
        requestRender();
      },
    }).then((created) => {
      if (cancelled) {
        created?.destroy();
        return;
      }
      gpu = created;
      hybrid.setGpu(created);
      requestRender();
    });

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gpuCanvas.width = canvas.width;
      gpuCanvas.height = canvas.height;

      const current = viewportRef.current;
      // Tuvalin üst/sol kenarı kaydıysa (ör. seçenek çubuğu araçla birlikte bir satır
      // büyüdü/küçüldü) çizim pencerede yerinde kalır; yalnızca boyut değiştiyse ortası korunur.
      const box = container.getBoundingClientRect();
      const moved = lastBoxRef.current;
      lastBoxRef.current = { top: box.top, left: box.left };
      const shift = moved ? { x: box.left - moved.left, y: box.top - moved.top } : null;
      const next = current
        ? shift && (Math.abs(shift.x) > 0.5 || Math.abs(shift.y) > 0.5)
          ? {
              ...current,
              width,
              height,
              pixelRatio: dpr,
              panX: current.panX - shift.x,
              panY: current.panY - shift.y,
            }
          : resizeViewport(current, width, height, dpr)
        : fitRect(createViewport(width, height, dpr), sceneRect(sceneRef.current));
      viewportRef.current = next;
      setZoom(next.zoom);
      setRotationDegrees(rotationDegrees(next));
      // Boyut değişince tuval silinir; titremesin diye hemen çiz.
      draw(next);
    });
    observer.observe(container);

    return () => {
      cancelled = true;
      observer.disconnect();
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      rendererRef.current = null;
      gpu?.destroy();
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
    apiRef.current = { fit, zoomBy, actualSize, rotateBy, resetRotation };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, fit, zoomBy, actualSize, rotateBy, resetRotation]);

  const toToolEvent = (
    e: React.PointerEvent<HTMLCanvasElement>,
    viewport: Viewport,
    predicted: readonly PointerEvent[] = [],
  ): EditorPointerEvent =>
    toEditorEvent(e.nativeEvent, e.currentTarget.getBoundingClientRect(), viewport, predicted);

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

  /** Tuvale göre CSS pikseli. */
  const localPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  /**
   * Dokunuş (v2.10). Kalem görülmediyse ilk parmak çizer; ikinci parmak değince o çizim iptal
   * edilir (Esc gibi) ve iki parmak tuvali kaydırıp yakınlaştırır.
   */
  const onTouchDown = (e: React.PointerEvent<HTMLCanvasElement>, viewport: Viewport) => {
    capturePointer(e);
    const role = pointerRole(e, penSeenRef.current);
    const drawing = touchToolRef.current;
    if (drawing !== null) {
      editor.keyDown({ key: "Escape", shiftKey: false, altKey: false, modKey: false });
      if (toolPointerRef.current === drawing) toolPointerRef.current = null;
      touchToolRef.current = null;
    }
    const first = gestures.count() === 0;
    if (first) gestureRotationRef.current = viewport.rotation ?? 0;
    gestures.down(e.pointerId, localPoint(e), e.timeStamp);
    if (
      first &&
      role === "tool" &&
      toolPointerRef.current === null &&
      panPointerRef.current === null
    ) {
      touchToolRef.current = e.pointerId;
      toolPointerRef.current = e.pointerId;
      editor.pointerDown(toToolEvent(e, viewport));
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const viewport = viewportRef.current;
    lastPointerRef.current = e.pointerType;
    if (e.pointerType === "pen") penSeenRef.current = true;
    if (viewport && e.pointerType === "touch") {
      onTouchDown(e, viewport);
      return;
    }
    if (!viewport || panPointerRef.current || toolPointerRef.current !== null) return;

    const role = pointerRole(e, penSeenRef.current);
    // Kaydırma: farenin orta tuşu ya da kalemin yan düğmesiyle sürükleme (v2.5'ten beri Space
    // oynat / duraklat).
    if (role === "pan") {
      e.preventDefault();
      capturePointer(e);
      panPointerRef.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        rotate: e.shiftKey,
        raw: viewport.rotation ?? 0,
      };
      setPanCursor("grabbing");
    } else if (role === "tool" || role === "eraser") {
      if (role === "eraser") {
        // Silgi ucu (v2.9): basış boyunca silgi aracı; bırakınca önceki araca dönülür.
        const { activeLayerId } = editor.getState();
        const layer =
          activeLayerId === null ? undefined : findLayer(editor.document(), activeLayerId);
        const eraser = eraserTool(layer?.type);
        const previous = editor.activeTool().id;
        if (previous !== eraser) {
          eraserRestoreRef.current = previous;
          editor.setTool(eraser);
        }
      }
      capturePointer(e);
      toolPointerRef.current = e.pointerId;
      editor.pointerDown(toToolEvent(e, viewport));
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const viewport = viewportRef.current;
    hoverRef.current = { x: e.clientX, y: e.clientY };
    // Ekrana değmeden gezinen kalem de sayılır (ör. Apple Pencil): bilek dokunmadan önce.
    if (e.pointerType === "pen") penSeenRef.current = true;
    if (!viewport) return;
    if (e.pointerType === "touch" && touchToolRef.current !== e.pointerId) {
      const change = gestures.move(e.pointerId, localPoint(e));
      // Kalem (ya da fare) çizerken parmak görünümü oynatmaz; çizgi sıçramasın (v2.10.1).
      const otherDrawing = toolPointerRef.current !== null && touchToolRef.current === null;
      if (change && !otherDrawing) {
        const moved = panBy(viewport, change.pan.x, change.pan.y);
        let next = change.zoom === 1 ? moved : zoomAt(moved, change.center, change.zoom);
        if (change.rotate !== 0) {
          // Açı ham olarak birikir; görünüm 90°'nin katlarına yakınken oraya yapışır.
          gestureRotationRef.current += change.rotate;
          next = setRotation(next, snapRotation(gestureRotationRef.current), change.center);
        }
        setViewport(next);
      }
      return;
    }
    if (e.pointerType === "touch") gestures.move(e.pointerId, localPoint(e));
    const pan = panPointerRef.current;
    if (pan) {
      if (pan.id !== e.pointerId) return;
      if (pan.rotate) {
        // Shift + orta tuş (v2.11): tuvalin ortası çevresinde, imlecin dönüşü kadar döner.
        const rect = e.currentTarget.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const before = Math.atan2(pan.y - cy, pan.x - cx);
        const after = Math.atan2(e.clientY - cy, e.clientX - cx);
        let delta = after - before;
        if (delta > Math.PI) delta -= 2 * Math.PI;
        if (delta < -Math.PI) delta += 2 * Math.PI;
        const raw = pan.raw + delta;
        setViewport(setRotation(viewport, snapRotation(raw)));
        panPointerRef.current = { ...pan, x: e.clientX, y: e.clientY, raw };
        return;
      }
      setViewport(panBy(viewport, e.clientX - pan.x, e.clientY - pan.y));
      panPointerRef.current = { ...pan, x: e.clientX, y: e.clientY };
      return;
    }
    if (toolPointerRef.current === e.pointerId) {
      // Sürüklerken (v2.9): tarayıcının kare arasında biriktirdiği ara noktalar da (kalemde
      // saniyede yüzlerce) araca gider; çizgi daha pürüzsüz olur. Tahminler yalnızca önizleme.
      const native = e.nativeEvent;
      const rect = e.currentTarget.getBoundingClientRect();
      for (const c of coalescedBefore(native)) editor.pointerMove(toEditorEvent(c, rect, viewport));
      editor.pointerMove(toEditorEvent(native, rect, viewport, predictedAfter(native)));
    } else if (toolPointerRef.current === null) {
      editor.pointerMove(toToolEvent(e, viewport));
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "touch") {
      if (touchToolRef.current === e.pointerId) touchToolRef.current = null;
      const tap = gestures.up(e.pointerId, e.timeStamp);
      // Kalem çizerken parmak dokunuşu geri almaz (çizim yarıda kalmasın).
      const otherDrawing =
        toolPointerRef.current !== null && toolPointerRef.current !== e.pointerId;
      if (!otherDrawing && tap === 2) onUndo?.();
      else if (!otherDrawing && tap === 3) onRedo?.();
      if (toolPointerRef.current !== e.pointerId) return;
    }
    if (panPointerRef.current?.id === e.pointerId) {
      panPointerRef.current = null;
      setPanCursor(null);
      return;
    }
    const viewport = viewportRef.current;
    if (toolPointerRef.current === e.pointerId && viewport) {
      toolPointerRef.current = null;
      editor.pointerUp(toToolEvent(e, viewport));
      const restore = eraserRestoreRef.current;
      if (restore !== null) {
        eraserRestoreRef.current = null;
        editor.setTool(restore);
      }
    }
  };

  const openCanvasMenu = useCallback(
    (canvas: HTMLCanvasElement, clientX: number, clientY: number) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const plain = { shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };
      const at = toEditorEvent(
        { clientX, clientY, ...plain, pressure: 0, pointerType: "mouse" },
        canvas.getBoundingClientRect(),
        viewport,
      );
      menu.open({ x: clientX, y: clientY }, t("Canvas"), (env) => canvasMenu(env, editor.pick(at)));
    },
    [editor, menu],
  );

  // Menü tuşu ya da Shift+F10: odak bir denetimde değilse imlecin tuvaldeki son yerinde.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const canvas = canvasRef.current;
      const wanted = e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey);
      if (!wanted || !canvas || document.activeElement !== document.body) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const at = hoverRef.current ?? {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      openCanvasMenu(canvas, at.x, at.y);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openCanvasMenu]);

  /**
   * Sağ tık menüsü (ADR 0083). Kalemin yan düğmesi tuvali kaydırır, menü açmaz. Uzun basan
   * parmağın başlattığı çizim iptal edilir.
   */
  const onContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const viewport = viewportRef.current;
    if (!viewport || panPointerRef.current || lastPointerRef.current === "pen") return;
    if (touchToolRef.current !== null) {
      editor.keyDown({ key: "Escape", shiftKey: false, altKey: false, modKey: false });
      if (toolPointerRef.current === touchToolRef.current) toolPointerRef.current = null;
      touchToolRef.current = null;
    }
    if (toolPointerRef.current !== null) return;
    openCanvasMenu(e.currentTarget, e.clientX, e.clientY);
  };

  return (
    <main className="canvas-area" ref={containerRef}>
      <canvas
        ref={gpuCanvasRef}
        className="canvas"
        aria-hidden="true"
        style={{ visibility: backend?.backend === "webgpu" ? "visible" : "hidden" }}
      />
      <canvas
        ref={canvasRef}
        className="canvas"
        aria-label={t("Drawing canvas")}
        style={{ cursor: panCursor ?? toolCursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => {
          if (e.pointerType === "touch") gestures.cancel(e.pointerId);
          onPointerUp(e);
        }}
        onPointerLeave={() => {
          if (toolPointerRef.current === null) editor.pointerLeave();
        }}
        // Orta tuşun Windows'taki otomatik kaydırma moduna geçmesini engelle.
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault();
          // Yazı düzenlenirken (v2.16) tuvale tıklamak odağı yazma kutusundan almasın; kutuyu
          // kapatıp kapatmamaya Text aracı karar verir.
          if (editor.getState().editingTextId !== null) e.preventDefault();
        }}
        onContextMenu={onContextMenu}
      />
      <TextEditBox editor={editor} viewport={viewportRef.current} />
      {banner && (
        <div className="canvas-banner" role="status">
          {banner}
        </div>
      )}
      {showStats && stats && (
        <div className="perf-stats" aria-live="off">
          {t("{fps} FPS · render {render} ms · worst {worst} ms", {
            fps: stats.fps,
            render: stats.renderMs.toFixed(1),
            worst: stats.worstMs.toFixed(1),
          })}{" "}
          ·{" "}
          {backend?.backend === "webgpu"
            ? "WebGPU"
            : `Canvas2D${backend?.reason ? ` (${backend.reason})` : ""}`}
        </div>
      )}
      <div className="canvas-status">
        <button
          type="button"
          className="canvas-zoom"
          onClick={actualSize}
          title={t(
            "Actual size: 100% (Shift+0). Zoom in and out with = and −, or Ctrl + mouse wheel.",
          )}
          aria-label={t("Zoom {percent}%, set to 100%", { percent: Math.round(zoom * 100) })}
        >
          {Math.round(zoom * 100)}%
        </button>
        {rotation !== 0 && (
          <button
            type="button"
            className="canvas-rotation"
            onClick={resetRotation}
            title={t("Reset rotation (Shift+5)")}
            aria-label={t("View rotated {angle}°, reset rotation", { angle: rotation })}
          >
            {rotation}° ↺
          </button>
        )}
        <button type="button" onClick={fit} title={t("Fit to screen (Shift+1)")}>
          {t("Fit")}
        </button>
      </div>
    </main>
  );
}
