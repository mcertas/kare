import {
  activeSceneId,
  addScene,
  createId,
  deleteScene,
  duplicateScene,
  moveScene,
  renameScene,
  sceneList,
  switchScene,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { useEffect, useRef, useState } from "react";
import { askConfirm } from "./ConfirmDialog";
import { Icon } from "./Icon";

import { t } from "../i18n";
interface ScenesMenuProps {
  /** Asıl doküman ve depo: sahneler ana dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
}

/**
 * Sahneler menüsü (v2.1, seçenek çubuğunun sağında): düğmede etkin sahnenin adı; açılınca
 * sahnelerin listesi (tıklanan sahneye geçilir), etkin sahnenin adı, yeni sahne, çoğaltma,
 * sıralama ve silme.
 */
export function ScenesMenu({ doc, store, editor }: ScenesMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  // Dışarı tıklayınca ya da Esc ile kapanır.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const scenes = sceneList(doc);
  const active = activeSceneId(doc);
  const index = scenes.findIndex((s) => s.id === active);
  const current = scenes[index];
  const nameTx = useRef<string | undefined>(undefined);

  /** Sembol ya da aksiyon düzenleniyorsa önce ondan çıkılır; sahne ana dokümanda değişir. */
  const leaveEditing = () => {
    editor.setEditingSymbol(null);
    editor.setEditingAction(null);
  };

  const run = (make: (d: KareDocument) => { command: Parameters<DocumentStore["execute"]>[0] }) => {
    leaveEditing();
    store.execute(make(store.getState().doc).command);
  };

  const remove = async () => {
    if (!current) return;
    const ok = await askConfirm(
      t('Delete the scene "{name}" and everything in it?', { name: current.name }),
      {
        confirm: t("Delete scene"),
      },
    );
    if (!ok) return;
    leaveEditing();
    store.execute(deleteScene(store.getState().doc, current.id));
  };

  return (
    <div className="scenes-menu" ref={root}>
      <button
        type="button"
        className="scenes-menu-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t("Scenes: go to another scene, add, rename, reorder or delete scenes")}
        onClick={() => setOpen(!open)}
      >
        <Icon name="scenes" size={16} />
        <span className="scenes-menu-name">{current?.name ?? "Scene 1"}</span>
        {scenes.length > 1 && (
          <span className="muted">
            {index + 1}/{scenes.length}
          </span>
        )}
        <Icon name="chevron-down" size={14} />
      </button>
      {open && (
        <div className="scenes-popover" role="dialog" aria-label={t("Scenes")}>
          <ul className="scene-list" aria-label={t("Scenes")}>
            {scenes.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`scene-row ${s.id === active ? "active" : ""}`}
                  aria-current={s.id === active ? "true" : undefined}
                  title={s.id === active ? t("The scene you are editing") : t("Go to this scene")}
                  onClick={() => {
                    if (s.id === active) return;
                    leaveEditing();
                    store.execute(switchScene(store.getState().doc, s.id));
                  }}
                >
                  <span className="scene-number">{i + 1}</span>
                  <span className="scene-name">{s.name}</span>
                  {s.content && (
                    <span className="muted">{t("{n} fr", { n: s.content.duration })}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {current && (
            <label className="field">
              <span>{t("Name")}</span>
              <input
                type="text"
                value={current.name}
                onFocus={() => (nameTx.current = createId("tx"))}
                onBlur={() => (nameTx.current = undefined)}
                onChange={(e) =>
                  store.execute(
                    renameScene(store.getState().doc, current.id, e.target.value),
                    nameTx.current,
                  )
                }
              />
            </label>
          )}
          <div className="button-grid">
            <button
              type="button"
              title={t("Add an empty scene after this one")}
              onClick={() => run((d) => addScene(d))}
            >
              {t("New scene")}
            </button>
            <button
              type="button"
              title={t("Copy this scene with its layers, animation and sound")}
              onClick={() => run((d) => duplicateScene(d))}
            >
              {t("Duplicate")}
            </button>
            <button
              type="button"
              disabled={index <= 0}
              title={t("Move this scene earlier")}
              onClick={() =>
                current && store.execute(moveScene(store.getState().doc, current.id, -1))
              }
            >
              {t("Move up")}
            </button>
            <button
              type="button"
              disabled={index === -1 || index >= scenes.length - 1}
              title={t("Move this scene later")}
              onClick={() =>
                current && store.execute(moveScene(store.getState().doc, current.id, 1))
              }
            >
              {t("Move down")}
            </button>
          </div>
          <button
            type="button"
            className="wide"
            disabled={scenes.length <= 1}
            title={t("Delete this scene")}
            onClick={() => void remove()}
          >
            {t("Delete scene")}
          </button>
        </div>
      )}
    </div>
  );
}
