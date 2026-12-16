import {
  channelKey,
  createId,
  curveNumber,
  getChannel,
  getInterpolation,
  moveKeys,
  sampleCurve,
  sampleSpeed,
  speedAt,
  setKeyValue,
  setKeysParams,
  type ChannelValue,
  type CurveRef,
  type DocumentStore,
  type KareDocument,
  type Keyframe,
  type KeyRef,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import { useRef, useState } from "react";
import { t } from "../i18n";
import { isAdditive } from "./timelineKeys";

/** Eğri editöründe gösterilen eğri. */
export interface CurveView {
  readonly curve: CurveRef;
  readonly label: string;
  readonly color: string;
}

interface CurveEditorProps {
  doc: KareDocument;
  store: DocumentStore;
  curves: readonly CurveView[];
  frameWidth: number;
  height: number;
  /** Seçili anahtarlar (`refId` biçiminde), zaman çizelgesiyle ortak. */
  selectedIds: ReadonlySet<string>;
  onSelect: (refs: readonly KeyRef[], additive: boolean) => void;
  onFrame: (frame: number) => void;
  /** Sağ tık: bir anahtarda (`refs`) ya da boş yerde (kare). */
  onKeyMenu: (e: React.MouseEvent<Element>, refs: KeyRef[]) => void;
  onEmptyMenu: (e: React.MouseEvent<Element>, frame: number) => void;
  /**
   * `value` (varsayılan): değer eğrileri, düzenlenebilir. `speed` (v2.23, hız grafiği): değerin
   * kare başına değişimi; anahtarlar seçilir ama sürüklenmez.
   */
  mode?: "value" | "speed";
}

/** Değer ekseninde eğrilerin kenarlara değmemesi için pay, piksel. */
const PADDING = 14;
const KEY_RADIUS = 4;
const HANDLE_RADIUS = 3.5;

export const refId = (ref: KeyRef) => `${channelKey(ref.channel)}@${ref.frame}`;

interface Range {
  readonly min: number;
  readonly max: number;
}

/** Görünen eğrilerin (ve Bézier kollarının) değer aralığı; düz eğride ±1 pay. */
function valueRange(points: readonly number[]): Range {
  if (points.length === 0) return { min: -1, max: 1 };
  let min = Math.min(...points);
  let max = Math.max(...points);
  if (max - min < 1e-6) {
    min -= 1;
    max += 1;
  }
  return { min, max };
}

/** Ekseni okunur aralıklara böler (1, 2, 5 × 10^n). */
function gridStep(range: Range, height: number): number {
  const target = (range.max - range.min) / Math.max(1, height / 40);
  const power = 10 ** Math.floor(Math.log10(target));
  return [1, 2, 5, 10].map((m) => m * power).find((s) => s >= target) ?? power * 10;
}

interface KeyPoint {
  readonly ref: KeyRef;
  readonly key: Keyframe<ChannelValue>;
  readonly next: Keyframe<ChannelValue> | undefined;
  readonly value: number;
  readonly nextValue: number | undefined;
}

/**
 * Hareket eğrisi editörü: her eğri, oynatmanın kullandığı aynı hesapla örneklenir. Anahtarı
 * dikey sürüklemek değerini, yatay sürüklemek karesini değiştirir. Bézier geçişli anahtarların
 * kolları sürüklenerek eğri biçimlenir.
 */
export function CurveEditor({
  doc,
  store,
  curves,
  frameWidth,
  height,
  selectedIds,
  onSelect,
  onFrame,
  onKeyMenu,
  onEmptyMenu,
  mode = "value",
}: CurveEditorProps) {
  const speed = mode === "speed";
  const svgRef = useRef<SVGSVGElement>(null);
  const { duration } = doc.meta;
  // Kareler 0 (kurulum) ..süre (v2.27).
  const width = (duration + 1) * frameWidth;

  const keyPoints = (view: CurveView): KeyPoint[] => {
    const channel = getChannel(doc.animation, view.curve.channel);
    const keys = (channel?.keys ?? []) as readonly Keyframe<ChannelValue>[];
    return keys.flatMap((key, i) => {
      const value = curveNumber(key.value, view.curve.component);
      if (value === null) return [];
      const next = keys[i + 1];
      const nextValue = next
        ? (curveNumber(next.value, view.curve.component) ?? undefined)
        : undefined;
      return [
        { ref: { channel: view.curve.channel, frame: key.frame }, key, next, value, nextValue },
      ];
    });
  };

  /** Bézier anahtarın iki kolu (kare, değer); Bézier değilse `null`. */
  const handles = (p: KeyPoint) => {
    if (speed) return null;
    if (p.key.interpolation !== "bezier" || !p.next || p.nextValue === undefined) return null;
    const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] =
      p.key.params ?? getInterpolation("bezier").defaultParams ?? [];
    const df = p.next.frame - p.key.frame;
    const dv = p.nextValue - p.value;
    return {
      out: { x: p.key.frame + x1 * df, y: p.value + y1 * dv },
      in: { x: p.key.frame + x2 * df, y: p.value + y2 * dv },
      end: { x: p.next.frame, y: p.nextValue },
    };
  };

  const samples = curves.map((view) =>
    speed
      ? sampleSpeed(doc.animation, view.curve, 0, duration)
      : sampleCurve(doc.animation, view.curve, 0, duration),
  );
  /** Anahtarın çizildiği yükseklik: değer ya da (hız grafiğinde) o karedeki hız. */
  const keyY = (view: CurveView, p: KeyPoint) =>
    speed ? (speedAt(doc.animation, view.curve, p.key.frame) ?? 0) : p.value;
  const allPoints = curves.flatMap((view) => keyPoints(view));
  const range = valueRange([
    // Hız grafiğinde sıfır çizgisi her zaman görünsün.
    ...(speed && curves.length > 0 ? [0] : []),
    ...samples.flatMap((s) => s.map((p) => p.y)),
    ...allPoints.flatMap((p) => {
      const h = handles(p);
      return h ? [h.out.y, h.in.y] : [];
    }),
  ]);
  // Sürükleme sırasında ölçek sabit kalsın (yoksa eğri imlecin altından kayar).
  const [frozen, setFrozen] = useState<Range | null>(null);
  const shown = frozen ?? range;

  const span = height - 2 * PADDING;
  const x = (frame: number) => frame * frameWidth + frameWidth / 2;
  const y = (value: number) => PADDING + ((shown.max - value) / (shown.max - shown.min)) * span;
  const toValue = (py: number) => shown.max - ((py - PADDING) / span) * (shown.max - shown.min);
  const toFrame = (px: number) => (px - frameWidth / 2) / frameWidth;

  /** İşaretçinin SVG içindeki konumu. */
  const local = (e: { clientX: number; clientY: number }): Vec2 => {
    const rect = svgRef.current?.getBoundingClientRect();
    return rect ? { x: e.clientX - rect.left, y: e.clientY - rect.top } : { x: 0, y: 0 };
  };

  /** Sürüklemeyi başlatır; `move` her harekette, `end` bırakınca çağrılır. */
  const startDrag = (
    e: React.PointerEvent<SVGElement>,
    move: (p: Vec2, transaction: string) => void,
    end?: (p: Vec2, transaction: string) => void,
  ) => {
    e.stopPropagation();
    const target = e.currentTarget;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // Yakalama yalnızca kolaylık.
    }
    setFrozen(range);
    const transaction = createId("tx");
    const onMove = (ev: PointerEvent) => move(local(ev), transaction);
    const onUp = (ev: PointerEvent) => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      end?.(local(ev), transaction);
      setFrozen(null);
    };
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
  };

  const dragKey = (e: React.PointerEvent<SVGElement>, view: CurveView, p: KeyPoint) => {
    if (e.button !== 0) return;
    const id = refId(p.ref);
    const additive = isAdditive(e);
    if (!selectedIds.has(id) || additive) onSelect([p.ref], additive);
    onFrame(p.key.frame);
    // Hız grafiğinde anahtar yalnızca seçilir; değeri değer eğrilerinde değişir.
    if (speed) {
      e.stopPropagation();
      return;
    }
    const start = local(e);
    const startValue = p.value;
    startDrag(
      e,
      (pos, tx) => {
        // Dikey: değer. Konum kanallarında yalnızca bu bileşen değişir.
        const value = startValue + (toValue(pos.y) - toValue(start.y));
        const current = store.getState().doc;
        const key = getChannel(current.animation, p.ref.channel)?.keys.find(
          (k) => k.frame === p.key.frame,
        );
        if (!key) return;
        const component = view.curve.component;
        const next: ChannelValue =
          component && typeof key.value === "object"
            ? { ...(key.value as Vec2), [component]: value }
            : value;
        store.execute(setKeyValue(current, p.ref, next), tx);
      },
      (pos, tx) => {
        // Yatay: bırakınca kareye yuvarlanmış taşıma (seçili diğer anahtarlarla birlikte).
        const delta = Math.round(toFrame(pos.x) - toFrame(start.x));
        if (delta === 0) return;
        const current = store.getState().doc;
        store.execute(moveKeys(current, [p.ref], delta), tx);
        onFrame(Math.max(0, p.key.frame + delta));
      },
    );
  };

  const dragHandle = (e: React.PointerEvent<SVGElement>, p: KeyPoint, which: "out" | "in") => {
    if (e.button !== 0 || !p.next || p.nextValue === undefined) return;
    const df = p.next.frame - p.key.frame;
    const dv = p.nextValue - p.value;
    const params = [...(p.key.params ?? getInterpolation("bezier").defaultParams ?? [0, 0, 1, 1])];
    startDrag(e, (pos, tx) => {
      // Kol konumu anahtarlar arasındaki orana çevrilir: x 0–1 arası, y serbest.
      const fx = Math.min(1, Math.max(0, (toFrame(pos.x) - p.key.frame) / df));
      const fy =
        Math.abs(dv) < 1e-9
          ? (params[which === "out" ? 1 : 3] ?? 0)
          : (toValue(pos.y) - p.value) / dv;
      const next = [...params];
      if (which === "out") {
        next[0] = fx;
        next[1] = fy;
      } else {
        next[2] = fx;
        next[3] = fy;
      }
      store.execute(setKeysParams(store.getState().doc, [p.ref], next), tx);
    });
  };

  const step = gridStep(shown, height);
  const gridValues: number[] = [];
  for (let v = Math.ceil(shown.min / step) * step; v <= shown.max; v += step) gridValues.push(v);

  return (
    <svg
      ref={svgRef}
      className="curve-editor"
      width={width}
      height={height}
      onContextMenu={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        onEmptyMenu(e, Math.max(0, Math.round(toFrame(e.clientX - box.left))));
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        onSelect([], false);
        onFrame(Math.max(0, Math.round(toFrame(local(e).x))));
      }}
    >
      {gridValues.map((v) => (
        <g key={v} className="curve-grid">
          <line x1={0} x2={width} y1={y(v)} y2={y(v)} />
          <text x={4} y={y(v) - 3}>
            {Math.round(v * 1000) / 1000}
          </text>
        </g>
      ))}
      {speed && curves.length > 0 && (
        <line className="curve-zero" x1={0} x2={width} y1={y(0)} y2={y(0)} />
      )}
      {curves.map((view, i) => (
        <polyline
          key={`${channelKey(view.curve.channel)}:${view.curve.component ?? ""}`}
          className="curve-line"
          stroke={view.color}
          points={(samples[i] ?? []).map((p) => `${x(p.x)},${y(p.y)}`).join(" ")}
        >
          <title>{view.label}</title>
        </polyline>
      ))}
      {curves.map((view) =>
        keyPoints(view).map((p) => {
          const h = handles(p);
          const id = refId(p.ref);
          const selected = selectedIds.has(id);
          const key = `${id}:${view.curve.component ?? ""}`;
          return (
            <g key={key}>
              {h && selected && (
                <g className="curve-handles" stroke={view.color}>
                  <line x1={x(p.key.frame)} y1={y(p.value)} x2={x(h.out.x)} y2={y(h.out.y)} />
                  <line x1={x(h.end.x)} y1={y(h.end.y)} x2={x(h.in.x)} y2={y(h.in.y)} />
                  <circle
                    cx={x(h.out.x)}
                    cy={y(h.out.y)}
                    r={HANDLE_RADIUS}
                    onPointerDown={(e) => dragHandle(e, p, "out")}
                  />
                  <circle
                    cx={x(h.in.x)}
                    cy={y(h.in.y)}
                    r={HANDLE_RADIUS}
                    onPointerDown={(e) => dragHandle(e, p, "in")}
                  />
                </g>
              )}
              <circle
                className={`curve-key ${selected ? "selected" : ""}`}
                cx={x(p.key.frame)}
                cy={y(keyY(view, p))}
                r={KEY_RADIUS}
                stroke={view.color}
                onPointerDown={(e) => dragKey(e, view, p)}
                onContextMenu={(e) => onKeyMenu(e, [p.ref])}
              >
                <title>
                  {speed
                    ? t("{name} · frame {frame} · {value} per frame", {
                        name: view.label,
                        frame: p.key.frame,
                        value: Math.round(keyY(view, p) * 1000) / 1000,
                      })
                    : t("{name} · frame {frame} · {value}", {
                        name: view.label,
                        frame: p.key.frame,
                        value: Math.round(p.value * 1000) / 1000,
                      })}
                </title>
              </circle>
            </g>
          );
        }),
      )}
    </svg>
  );
}
