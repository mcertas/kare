import type { PaletteChoice } from "../palette";
import {
  createId,
  mixColor,
  type DocumentTexture,
  type GradientFill,
  type GradientStop,
  type TextureFill,
} from "@kare/core";
import { useRef, useState } from "react";
import { ColorPicker } from "./ColorPicker";
import { NumberField } from "./NumberField";

import { msg, t } from "../i18n";
/** Dolgu kutusunun gradyan ve doku seçenekleri (seçili şekiller için). */
export interface FillOptions {
  readonly gradient: GradientFill | undefined;
  readonly texture: TextureFill | undefined;
  readonly textures: readonly DocumentTexture[];
  /** Seçili şekil yoksa gradyan ve doku kullanılamaz (yalnızca düz renk). */
  readonly enabled: boolean;
  /** Seçili şekle oturan varsayılan gradyan. */
  makeGradient(type: GradientFill["type"]): GradientFill;
  /** `undefined`: gradyanı kaldır. */
  onGradient(gradient: GradientFill | undefined, transaction?: string): void;
  /** `undefined`: dokuyu kaldır. */
  onTexture(texture: TextureFill | undefined, transaction?: string): void;
  onImportTexture(): void;
}

type Tab = "solid" | "linear" | "radial" | "texture";

const TABS: readonly { id: Tab; label: string }[] = [
  { id: "solid", label: msg("Solid") },
  { id: "linear", label: msg("Linear") },
  { id: "radial", label: msg("Radial") },
  { id: "texture", label: msg("Texture") },
];

/** Durakların CSS gradyanı (şerit ve kutucuk önizlemesi). */
const cssStops = (stops: readonly GradientStop[]) =>
  stops.map((s) => `${s.color} ${Math.round(s.offset * 100)}%`).join(", ");

/** Dolgu kutucuğunun arka planı: düz renk, gradyan ya da doku resmi. */
export function fillPreview(fill: FillOptions, color: string): string {
  const texture = fill.texture && fill.textures.find((t) => t.id === fill.texture?.textureId);
  if (texture) return `center / cover url("${texture.src}")`;
  if (fill.gradient) {
    const stops = cssStops(fill.gradient.stops);
    return fill.gradient.type === "radial"
      ? `radial-gradient(circle, ${stops})`
      : `linear-gradient(to right, ${stops})`;
  }
  return color;
}

/** Durakta bırakınca aşağı/yukarı bu kadar uzaklaşmışsa durak silinir (piksel). */
const REMOVE_DISTANCE_PX = 36;

/**
 * Gradyan durakları: şeritte tıkla → durak ekle; durağı sürükle → yerini değiştir; şeritten
 * uzağa çekip bırak → sil (en az iki durak kalır). Seçili durağın rengi altta seçilir.
 */
function GradientStops({
  gradient,
  onChange,
}: {
  gradient: GradientFill;
  onChange: (gradient: GradientFill, transaction?: string) => void;
}) {
  const [selected, setSelected] = useState(0);
  const [removing, setRemoving] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ index: number; transaction: string; startY: number } | null>(null);
  const stops = gradient.stops;
  const current = stops[Math.min(selected, stops.length - 1)];

  const offsetAt = (clientX: number) => {
    const rect = stripRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  /** Durakları sıraya koyar; `index` durağının yeni sırasını döndürür. */
  const sorted = (next: GradientStop[], index: number) => {
    const moved = next[index];
    const order = [...next].sort((a, b) => a.offset - b.offset);
    return { stops: order, index: moved ? order.indexOf(moved) : index };
  };

  const colorAt = (offset: number) => {
    const after = stops.findIndex((s) => s.offset >= offset);
    const b = stops[after === -1 ? stops.length - 1 : after];
    const a = stops[after <= 0 ? 0 : after - 1];
    if (!a || !b || b.offset === a.offset) return (a ?? b)?.color ?? "#ffffff";
    return mixColor(a.color, b.color, (offset - a.offset) / (b.offset - a.offset));
  };

  return (
    <div className="gradient-editor">
      <div
        ref={stripRef}
        className="gradient-strip"
        style={{ background: `linear-gradient(to right, ${cssStops(stops)})` }}
        title={t(
          "Click to add a stop. Drag a stop to move it; drag it away from the strip to remove it.",
        )}
        onPointerDown={(e) => {
          if (e.target !== e.currentTarget) return;
          const offset = offsetAt(e.clientX);
          const result = sorted([...stops, { offset, color: colorAt(offset) }], stops.length);
          setSelected(result.index);
          onChange({ ...gradient, stops: result.stops });
        }}
      >
        {stops.map((stop, i) => (
          <span
            key={i}
            role="button"
            tabIndex={0}
            aria-label={t("Gradient stop {n}: {color} at {percent}%", {
              n: i + 1,
              color: stop.color,
              percent: Math.round(stop.offset * 100),
            })}
            className={`gradient-stop ${i === selected ? "selected" : ""} ${
              i === selected && removing ? "removing" : ""
            }`}
            style={{ left: `${stop.offset * 100}%`, background: stop.color }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setSelected(i);
              drag.current = { index: i, transaction: createId("tx"), startY: e.clientY };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || e.buttons !== 1) return;
              setRemoving(stops.length > 2 && Math.abs(e.clientY - d.startY) > REMOVE_DISTANCE_PX);
              const next = stops.map((s, k) =>
                k === d.index ? { ...s, offset: offsetAt(e.clientX) } : s,
              );
              const result = sorted(next, d.index);
              drag.current = { ...d, index: result.index };
              setSelected(result.index);
              onChange({ ...gradient, stops: result.stops }, d.transaction);
            }}
            onPointerUp={(e) => {
              const d = drag.current;
              drag.current = null;
              setRemoving(false);
              if (d && stops.length > 2 && Math.abs(e.clientY - d.startY) > REMOVE_DISTANCE_PX) {
                setSelected(0);
                onChange(
                  { ...gradient, stops: stops.filter((_, k) => k !== d.index) },
                  d.transaction,
                );
              }
            }}
          />
        ))}
      </div>
      {current && (
        <ColorPicker
          label={t("Stop")}
          value={current.color}
          allowNone={false}
          onChange={(color, transaction) => {
            if (color === null) return;
            const index = Math.min(selected, stops.length - 1);
            onChange(
              { ...gradient, stops: stops.map((s, k) => (k === index ? { ...s, color } : s)) },
              transaction,
            );
          }}
        />
      )}
    </div>
  );
}

/** Dolgu seçici: sekmeler ve seçili sekmenin içeriği. */
export function FillEditor({
  label,
  value,
  onChange,
  fill,
  palette,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null, transaction?: string) => void;
  fill: FillOptions;
  /** Renk paleti (v2.26): düz renk sekmesinde örnekler. */
  palette?: PaletteChoice | undefined;
}) {
  const tab: Tab = fill.texture ? "texture" : (fill.gradient?.type ?? "solid");

  const choose = (next: Tab) => {
    if (next === tab) return;
    if (next === "solid") {
      fill.onTexture(undefined);
      fill.onGradient(undefined);
    } else if (next === "texture") {
      const first = fill.textures[0];
      if (first) fill.onTexture({ textureId: first.id, scale: 1, angle: 0 });
      else fill.onImportTexture();
    } else {
      fill.onTexture(undefined);
      fill.onGradient(fill.gradient ? { ...fill.gradient, type: next } : fill.makeGradient(next));
    }
  };

  return (
    <div
      className="color-picker fill-editor"
      role="dialog"
      aria-label={t("{name} color", { name: label })}
    >
      <div className="fill-tabs" role="tablist" aria-label={t("Fill type")}>
        {TABS.map(({ id, label: tabLabel }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            disabled={id !== "solid" && !fill.enabled}
            title={
              id !== "solid" && !fill.enabled
                ? t("Select a shape to give it a gradient or texture")
                : undefined
            }
            onClick={() => choose(id)}
          >
            {t(tabLabel)}
          </button>
        ))}
      </div>
      {tab === "solid" && (
        <ColorPicker label={label} value={value} onChange={onChange} palette={palette} />
      )}
      {(tab === "linear" || tab === "radial") && fill.gradient && (
        <>
          <GradientStops gradient={fill.gradient} onChange={fill.onGradient} />
          <p className="hint">
            {t("Drag on the shape with the Gradient tool (U) to set its direction.")}
          </p>
        </>
      )}
      {tab === "texture" && (
        <div className="texture-editor">
          <div className="texture-list" role="listbox" aria-label={t("Textures")}>
            {fill.textures.map((t) => (
              <button
                key={t.id}
                type="button"
                role="option"
                aria-selected={fill.texture?.textureId === t.id}
                title={t.name}
                aria-label={t.name}
                className="texture-thumb"
                style={{ backgroundImage: `url("${t.src}")` }}
                onClick={() =>
                  fill.onTexture({ scale: 1, angle: 0, ...fill.texture, textureId: t.id })
                }
              />
            ))}
          </div>
          <button type="button" className="wide" onClick={fill.onImportTexture}>
            {t("Import image…")}
          </button>
          {fill.texture && (
            <div className="texture-fields">
              <NumberField
                className="axis-field"
                label={t("Scale %")}
                value={Math.round(fill.texture.scale * 100)}
                min={1}
                max={10000}
                onCommit={(scale, tx) =>
                  fill.texture && fill.onTexture({ ...fill.texture, scale: scale / 100 }, tx)
                }
              />
              <NumberField
                className="axis-field"
                label={t("Angle °")}
                value={fill.texture.angle}
                min={-360}
                max={360}
                onCommit={(angle, tx) =>
                  fill.texture && fill.onTexture({ ...fill.texture, angle }, tx)
                }
              />
              <NumberField
                className="axis-field"
                label={t("Move X")}
                value={Math.round((fill.texture.x ?? 0) * 100) / 100}
                min={-100000}
                max={100000}
                onCommit={(x, tx) => fill.texture && fill.onTexture({ ...fill.texture, x }, tx)}
              />
              <NumberField
                className="axis-field"
                label="Y"
                value={Math.round((fill.texture.y ?? 0) * 100) / 100}
                min={-100000}
                max={100000}
                onCommit={(y, tx) => fill.texture && fill.onTexture({ ...fill.texture, y }, tx)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
