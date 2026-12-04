// Işık masası düğmeleri (Timeline.tsx'ten ayrıldı, v2.23): önceki/sonraki çizime bas-git,
// basılı tut-bak.

import { Icon } from "./Icon";

import { t } from "../i18n";

/**
 * Işık masası düğmeleri (v2.23): tıklayınca önceki/sonraki çizime gider; basılı tutunca o
 * çizim görünür, bırakınca geri dönülür. Klavyeyle (Enter, Space) basmak gitmek gibidir.
 */
export function FlipButtons({
  flip,
}: {
  flip: { press(direction: -1 | 1): void; release(): void; available: boolean };
}) {
  const button = (direction: -1 | 1) => {
    const back = direction === -1;
    const name = back ? t("Previous drawing") : t("Next drawing");
    const key = back ? "Shift+," : "Shift+.";
    return (
      <button
        type="button"
        className="transport"
        disabled={!flip.available}
        aria-label={name}
        title={
          flip.available
            ? t("{name} ({key}). Hold to look at it, release to come back.", { name, key })
            : t("{name}: select a frame-by-frame drawing (switch or raster layer) first.", { name })
        }
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          flip.press(direction);
        }}
        onPointerUp={() => flip.release()}
        onLostPointerCapture={() => flip.release()}
        onClick={(e) => {
          // Fare zaten basıp bıraktı; klavyeyle basışta (detail 0) git.
          if (e.detail !== 0) return;
          flip.press(direction);
          flip.release();
        }}
      >
        <Icon name={back ? "drawing-back" : "drawing-forward"} size={16} />
      </button>
    );
  };
  return (
    <div className="flip-buttons" role="group" aria-label={t("Light table")}>
      {button(-1)}
      {button(1)}
    </div>
  );
}
