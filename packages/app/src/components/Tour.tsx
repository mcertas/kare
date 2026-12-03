import { useEffect, useLayoutEffect, useState } from "react";

import { msg, t } from "../i18n";
interface TourStep {
  /** Vurgulanacak öğe; yoksa adım ortada gösterilir. */
  readonly target?: string;
  readonly title: string;
  readonly text: string;
}

// İlk kullanım turu: arayüzü tanıtırken adım adım zıplayan bir top yaptırır.
const STEPS: readonly [TourStep, ...TourStep[]] = [
  {
    title: msg("Welcome to kare"),
    text: msg(
      "Let's make a bouncing ball in a few minutes. You can leave the tour any time with Esc and open it again from Help → Show Tour.",
    ),
  },
  {
    target: ".toolbar",
    title: msg("1 · Pick a drawing tool"),
    text: msg(
      "Choose Pencil (P) to draw freehand, or Curve (C) to place points. Hover a tool to see its hint.",
    ),
  },
  {
    target: ".canvas-area",
    title: msg("2 · Draw the ball"),
    text: msg(
      "Draw a circle near the top of the page. Dragging with the middle mouse button pans, the mouse wheel zooms and Shift+1 fits the page.",
    ),
  },
  {
    target: ".options-bar",
    title: msg("3 · Give it a color"),
    text: msg(
      "With the ball selected, click Fill in the options bar above the canvas to pick a color.",
    ),
  },
  {
    target: ".layer-panel",
    title: "4 · Layers",
    text: msg(
      "The ball lives on a layer. The Transform Layer tool (L) moves, scales and rotates the whole layer.",
    ),
  },
  {
    target: ".timeline",
    title: "5 · Animate",
    text: msg(
      "Go to frame 12 and drag the ball down with Transform Layer: a key is recorded automatically. At frame 24 drag it back up. Press Enter to play.",
    ),
  },
  {
    target: ".menubar",
    title: msg("Find any command"),
    text: msg(
      "Menus list every command with its shortcut. Press Ctrl+Space to search commands by name; shortcuts can be changed in Help → Keyboard Shortcuts.",
    ),
  },
];

interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const CARD_WIDTH = 320;
const GAP = 12;

/** Kartı hedefin yanına, ekrana sığacak biçimde yerleştirir. */
function cardPosition(box: Box | null): React.CSSProperties {
  if (!box) return { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x: number) => Math.max(GAP, Math.min(vw - CARD_WIDTH - GAP, x));
  // Sağda yer varsa sağa, yoksa sola; o da yoksa hedefin içine.
  if (box.left + box.width + GAP + CARD_WIDTH < vw && box.width < vw / 2) {
    return { left: box.left + box.width + GAP, top: Math.min(box.top, vh - 220) };
  }
  if (box.left - GAP - CARD_WIDTH > 0 && box.width < vw / 2) {
    return { left: box.left - GAP - CARD_WIDTH, top: Math.min(box.top, vh - 220) };
  }
  if (box.top > vh / 2) return { left: clampX(box.left + 24), bottom: vh - box.top + GAP };
  return { left: clampX(box.left + 24), top: Math.min(box.top + box.height + GAP, vh - 220) };
}

export function Tour({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const step = STEPS[index] ?? STEPS[0];
  const last = index === STEPS.length - 1;

  useLayoutEffect(() => {
    const measure = () => {
      const element = step.target ? document.querySelector(step.target) : null;
      const rect = element?.getBoundingClientRect();
      setBox(
        rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null,
      );
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && !last) setIndex((i) => i + 1);
      else if (e.key === "ArrowLeft" && index > 0) setIndex((i) => i - 1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [index, last, onClose]);

  return (
    <div className="tour" role="dialog" aria-modal="false" aria-labelledby="tour-title">
      {box ? (
        <div
          className="tour-spotlight"
          style={{
            left: box.left - 4,
            top: box.top - 4,
            width: box.width + 8,
            height: box.height + 8,
          }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <div className="tour-card" style={cardPosition(box)}>
        <span className="tour-progress">
          {index + 1} / {STEPS.length}
        </span>
        <h2 id="tour-title">{t(step.title)}</h2>
        <p>{t(step.text)}</p>
        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            {last ? t("Close") : t("Skip tour")}
          </button>
          {index > 0 && (
            <button type="button" onClick={() => setIndex(index - 1)}>
              {t("Back")}
            </button>
          )}
          <button
            type="button"
            className="primary"
            autoFocus
            onClick={() => (last ? onClose() : setIndex(index + 1))}
          >
            {last ? t("Start animating") : t("Next")}
          </button>
        </div>
      </div>
    </div>
  );
}
