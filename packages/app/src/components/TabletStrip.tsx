import { createId } from "@kare/core";
import type { Editor, EditorState, Tool } from "@kare/tools";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { Toolbar } from "./Toolbar";
import { HistoryIcon } from "./TopBar";
import { t, translate } from "../i18n";

// Tablet düzeninin kenar şeridi (v2.10): etkin araç (dokununca araç seçici açılır), çizgi
// kalınlığı kaydırıcısı, fırça boyu düğmeleri, geri al ve yinele. Katman ve ayarlar çekmecesinin
// düğmesi v2.10.1'den beri sağ üstte, Scenes menüsünün yanında (OptionsBar).
// Sağ elini kullananlarda solda (kalemi tutmayan elin başparmağı altında), solaklarda sağda.

interface TabletStripProps {
  editor: Editor;
  editorState: EditorState;
  tools: readonly Tool[];
  shortcutFor: (id: string) => string | undefined;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

/** Kaydırıcının en kalın değeri; daha kalını seçenek çubuğundaki Width alanıyla. */
const MAX_SLIDER_WIDTH = 60;
/** + / − ile çizgi kalınlığının çarpanı ve üst sınırı (Width alanıyla aynı). */
const SIZE_STEP = 1.25;
const MAX_WIDTH = 500;

export function TabletStrip({
  editor,
  editorState,
  tools,
  shortcutFor,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: TabletStripProps) {
  const [picking, setPicking] = useState(false);
  const tool = editor.activeTool();
  // Kaydırıcıyı sürüklemek tek bir geri alma adımıdır.
  const transaction = useRef<string | undefined>(undefined);
  const width = editorState.style.strokeWidth;
  const key = (k: string) =>
    editor.keyDown({ key: k, shiftKey: false, altKey: false, modKey: false });
  /**
   * + / −: kendi boyu olan araçlarda (Blob, Erase, Paint Brush…) fırça boyu ([ ve ]); diğerlerinde
   * (Pencil, şekiller, seçim) çizgi kalınlığı (v2.10.1).
   */
  const resize = (bigger: boolean) => {
    if (key(bigger ? "]" : "[")) return;
    const next = bigger ? Math.max(1, width * SIZE_STEP) : width / SIZE_STEP;
    const strokeWidth = Math.min(MAX_WIDTH, Math.round(next * 10) / 10);
    if (strokeWidth !== width) editor.perform({ type: "style", patch: { strokeWidth } });
  };

  // Araç seçici dışarı dokununca ya da Esc ile kapanır.
  const picker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!picking) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !picker.current?.contains(e.target as Node)
      ) {
        setPicking(false);
      }
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", close, true);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", close, true);
    };
  }, [picking]);

  return (
    <nav className="tablet-strip" aria-label={t("Tablet controls")}>
      <div className="strip-tool-wrap" ref={picker}>
        <button
          type="button"
          className="strip-button strip-tool"
          aria-label={t("Tool: {tool}. Choose another tool", { tool: translate(tool.label) })}
          aria-expanded={picking}
          title={translate(tool.label)}
          onClick={() => setPicking(!picking)}
        >
          <Icon name={tool.id} size={26} />
        </button>
        {picking && (
          <div className="tool-popover" role="dialog" aria-label={t("Choose a tool")}>
            <Toolbar
              tools={tools}
              activeId={editorState.toolId}
              shortcutFor={shortcutFor}
              onSelect={(id) => {
                editor.setTool(id);
                setPicking(false);
              }}
            />
          </div>
        )}
      </div>
      <hr className="strip-separator" />
      <label
        className="strip-slider"
        title={t("Line width of new shapes (and of selected shapes)")}
      >
        <input
          type="range"
          aria-label={t("Line width")}
          min={0}
          max={MAX_SLIDER_WIDTH}
          step={0.5}
          value={Math.min(MAX_SLIDER_WIDTH, width)}
          onPointerDown={() => (transaction.current = createId("tx"))}
          onPointerUp={() => (transaction.current = undefined)}
          onChange={(e) =>
            editor.perform({
              type: "style",
              patch: { strokeWidth: Number(e.target.value) },
              transaction: transaction.current,
            })
          }
        />
        <span className="strip-value">{Math.round(width * 10) / 10}</span>
      </label>
      <button
        type="button"
        className="strip-button"
        aria-label={t("Larger")}
        title={t("Larger brush or eraser (]), or a thicker line for line tools such as Pencil")}
        onClick={() => resize(true)}
      >
        +
      </button>
      <button
        type="button"
        className="strip-button"
        aria-label={t("Smaller")}
        title={t("Smaller brush or eraser ([), or a thinner line for line tools such as Pencil")}
        onClick={() => resize(false)}
      >
        −
      </button>
      <hr className="strip-separator" />
      <button
        type="button"
        className="strip-button"
        aria-label={t("Undo")}
        disabled={!canUndo}
        title={t("Undo (or tap with two fingers)")}
        onClick={onUndo}
      >
        <HistoryIcon direction="undo" />
      </button>
      <button
        type="button"
        className="strip-button"
        aria-label={t("Redo")}
        disabled={!canRedo}
        title={t("Redo (or tap with three fingers)")}
        onClick={onRedo}
      >
        <HistoryIcon direction="redo" />
      </button>
    </nav>
  );
}
