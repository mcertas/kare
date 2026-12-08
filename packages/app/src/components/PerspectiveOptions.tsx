import {
  defaultPerspective,
  setPerspective,
  withPerspectiveKind,
  type DocumentStore,
  type KareDocument,
  type PerspectiveKind,
} from "@kare/core";
import type { Editor, EditorState } from "@kare/tools";
import { InfoTip } from "./InfoTip";
import { msg, t } from "../i18n";

const KINDS: { kind: PerspectiveKind; label: string; title: string }[] = [
  {
    kind: 1,
    label: msg("1 Point"),
    title: msg("One vanishing point: straight-on views such as a road or a corridor"),
  },
  {
    kind: 2,
    label: msg("2 Points"),
    title: msg("Two vanishing points on the horizon: a corner of a building or a room"),
  },
  {
    kind: 3,
    label: msg("3 Points"),
    title: msg("A third point above or below: looking up at or down from a tall building"),
  },
];

/**
 * Perspective aracının seçenekleri (v2.26): kaçış noktası sayısı, kılavuzu kaldırma ve çizgilerin
 * kılavuza yapışması. Kılavuz ana dokümanın etkin sahnesine yazılır.
 */
export function PerspectiveOptions({
  mainDoc,
  mainStore,
  editor,
  editorState,
}: {
  mainDoc: KareDocument;
  mainStore: DocumentStore;
  editor: Editor;
  editorState: EditorState;
}) {
  const guide = mainDoc.perspective;
  const inSymbol = editorState.symbolId !== null;
  const page = { width: mainDoc.meta.width, height: mainDoc.meta.height };
  const { show, snap } = editorState.perspective;

  const choose = (kind: PerspectiveKind) => {
    const next = guide ? withPerspectiveKind(guide, kind, page) : defaultPerspective(kind, page);
    if (next === guide) return;
    mainStore.execute(
      setPerspective(mainDoc, next, guide ? "Change perspective" : "Add perspective"),
    );
  };

  return (
    <div className="tool-options perspective-options">
      <div role="group" aria-label={t("Vanishing points")} className="perspective-kinds">
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            className={guide?.kind === k.kind ? "active" : ""}
            aria-pressed={guide?.kind === k.kind}
            title={t(k.title)}
            disabled={inSymbol}
            onClick={() => choose(k.kind)}
          >
            {t(k.label)}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={!guide || inSymbol}
        onClick={() => mainStore.execute(setPerspective(mainDoc, null))}
      >
        {t("Remove")}
      </button>
      <label className="check-row">
        <input
          type="checkbox"
          checked={snap}
          onChange={(e) =>
            editor.setPerspectiveSettings({
              show: e.target.checked ? true : show,
              snap: e.target.checked,
            })
          }
        />
        {t("Snap lines")}
      </label>
      <InfoTip
        text={t(
          "The guide belongs to the scene and is saved with it; it is only shown in the editor, never in exports. With Snap lines on, Pencil, Paint Brush and Raster Eraser lines follow the guide line nearest to the direction you start drawing in; hold Alt to draw freely. Points outside the view show as arrows at its edge: zoom out to drag them.",
        )}
      />
    </div>
  );
}
