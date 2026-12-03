import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { menuPlacement, type MenuPlacement } from "../menuPlacement";
import { DEFAULT_ONION, ONION_FRAME_COUNTS, type OnionSettings } from "../onionSettings";

import { t } from "../i18n";
interface OnionMenuProps {
  onion: OnionSettings;
  onChange: (onion: OnionSettings) => void;
}

/**
 * Onion skin ayarları (v2.22): zaman çizelgesindeki soğan düğmesinin yanında, kaç kare ya da
 * çizim gösterildiğini yazan düğme; tıklayınca ayarlar açılır. Soğan kabuğu kapalıyken görünmez
 * ama yerini korur (yandaki düğmeler kaymasın).
 */
export function OnionMenu({ onion, onChange }: OnionMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const set = (patch: Partial<OnionSettings>) => onChange({ ...onion, ...patch });

  useLayoutEffect(() => {
    if (!open) {
      setPlacement(null);
      return;
    }
    const button = buttonRef.current?.getBoundingClientRect();
    const popup = popupRef.current;
    if (!button || !popup) return;
    setPlacement(
      menuPlacement(
        { top: button.top, bottom: button.bottom, left: button.left },
        { width: popup.scrollWidth, height: popup.scrollHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    // Pencere boyutu değişince sabit konumlu pencere düğmeden kopmasın.
    const dismiss = () => setOpen(false);
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  // Soğan kabuğu kapanınca menü de kapansın.
  useEffect(() => {
    if (!onion.enabled) setOpen(false);
  }, [onion.enabled]);

  const unit = onion.mode === "drawings" ? "drawings" : "frames";

  return (
    <div
      className={`onion-menu${onion.enabled ? "" : " hidden-keep-space"}`}
      ref={rootRef}
      aria-hidden={!onion.enabled}
    >
      <button
        ref={buttonRef}
        type="button"
        className="onion-frames"
        disabled={!onion.enabled}
        tabIndex={onion.enabled ? undefined : -1}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("Onion skin settings: {n} {unit} before and after", {
          n: onion.frames,
          unit,
        })}
        title={t("Onion skin settings")}
        onClick={() => setOpen(!open)}
      >
        ±{onion.frames} ▾
      </button>
      {open && (
        <div
          ref={popupRef}
          className="menu-popup onion-settings"
          role="dialog"
          aria-label={t("Onion skin settings")}
          style={
            placement
              ? { top: placement.top, left: placement.left, maxHeight: placement.maxHeight }
              : { visibility: "hidden" }
          }
        >
          <label className="prop-row">
            <span className="prop-label">{t("Show")}</span>
            <select
              className="prop-wide"
              aria-label={t("Show")}
              value={onion.frames}
              onChange={(e) => set({ frames: Number(e.target.value) })}
            >
              {ONION_FRAME_COUNTS.map((n) => (
                <option key={n} value={n}>
                  ±{n}
                </option>
              ))}
            </select>
          </label>
          <div className="prop-row" role="radiogroup" aria-label={t("Count")}>
            <span className="prop-label">{t("Count")}</span>
            <label
              className="check-row"
              title={t("The frames just before and after the current frame")}
            >
              <input
                type="radio"
                name="onion-mode"
                checked={onion.mode === "frames"}
                onChange={() => set({ mode: "frames" })}
              />

              {t("Frames")}
            </label>
            <label
              className="check-row"
              title={t(
                "In frame-by-frame animation: the drawings before and after, however many frames each one is shown",
              )}
            >
              <input
                type="radio"
                name="onion-mode"
                checked={onion.mode === "drawings"}
                onChange={() => set({ mode: "drawings" })}
              />

              {t("Drawings")}
            </label>
          </div>
          <div className="prop-row" role="radiogroup" aria-label={t("Layers")}>
            <span className="prop-label">{t("Layers")}</span>
            <label className="check-row" title={t("Only the active layer (or its switch layer)")}>
              <input
                type="radio"
                name="onion-layers"
                checked={onion.layers === "active"}
                onChange={() => set({ layers: "active" })}
              />

              {t("Active")}
            </label>
            <label className="check-row" title={t("Every visible layer")}>
              <input
                type="radio"
                name="onion-layers"
                checked={onion.layers === "all"}
                onChange={() => set({ layers: "all" })}
              />

              {t("All")}
            </label>
          </div>
          <label className="check-row" title={t("Draw only thin outlines, without fills")}>
            <input
              type="checkbox"
              checked={onion.outline}
              onChange={(e) => set({ outline: e.target.checked })}
            />

            {t("Outlines only")}
          </label>
          <div className="prop-row">
            <span className="prop-label">{t("Colors")}</span>
            <label className="onion-color" title={t("Color of the frames before")}>
              <input
                type="color"
                aria-label={t("Color before")}
                value={onion.beforeColor}
                onChange={(e) => set({ beforeColor: e.target.value })}
              />

              {t("Before")}
            </label>
            <label className="onion-color" title={t("Color of the frames after")}>
              <input
                type="color"
                aria-label={t("Color after")}
                value={onion.afterColor}
                onChange={(e) => set({ afterColor: e.target.value })}
              />

              {t("After")}
            </label>
          </div>
          <label
            className="prop-row"
            title={t("How strong the nearest frame shows; farther ones are fainter")}
          >
            <span className="prop-label">{t("Opacity")}</span>
            <input
              type="range"
              className="prop-wide"
              aria-label={t("Opacity")}
              min={5}
              max={100}
              value={Math.round(onion.opacity * 100)}
              onChange={(e) => set({ opacity: Number(e.target.value) / 100 })}
            />
            <span className="onion-percent">{Math.round(onion.opacity * 100)}%</span>
          </label>
          <button
            type="button"
            className="wide"
            onClick={() => onChange({ ...DEFAULT_ONION, enabled: onion.enabled })}
          >
            {t("Reset to defaults")}
          </button>
        </div>
      )}
    </div>
  );
}
