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
import { useMenu } from "./MenuHost";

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
      const target = e.target as Element;
      // Sahnenin sağ tık menüsü sahneler penceresinin dışında durur ama onun parçasıdır.
      if (!root.current?.contains(target) && !target.closest(".context-menu")) setOpen(false);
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
  const menu = useMenu();
  const [renaming, setRenaming] = useState<string | null>(null);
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

  const goTo = (id: string) => {
    if (id === active) return;
    leaveEditing();
    store.execute(switchScene(store.getState().doc, id));
  };

  const remove = async (scene = current) => {
    if (!scene) return;
    const ok = await askConfirm(
      t('Delete the scene "{name}" and everything in it?', { name: scene.name }),
      {
        confirm: t("Delete scene"),
      },
    );
    if (!ok) return;
    leaveEditing();
    store.execute(deleteScene(store.getState().doc, scene.id));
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
                {renaming === s.id ? (
                  <input
                    className="layer-name-input"
                    aria-label={t("Scene name")}
                    defaultValue={s.name}
                    autoFocus
                    onBlur={(e) => {
                      setRenaming(null);
                      const name = e.target.value.trim();
                      if (name && name !== s.name)
                        store.execute(renameScene(store.getState().doc, s.id, name));
                    }}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setRenaming(null);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className={`scene-row ${s.id === active ? "active" : ""}`}
                    aria-current={s.id === active ? "true" : undefined}
                    title={s.id === active ? t("The scene you are editing") : t("Go to this scene")}
                    onClick={() => goTo(s.id)}
                    onContextMenu={(e) =>
                      menu.open(e, s.name, () => [
                        s.id !== active && {
                          label: t("Go to this scene"),
                          onSelect: () => goTo(s.id),
                        },
                        { label: t("Rename"), onSelect: () => setRenaming(s.id) },
                        {
                          label: t("Duplicate"),
                          onSelect: () => {
                            goTo(s.id);
                            run((d) => duplicateScene(d));
                          },
                        },
                        "separator",
                        i > 0 && {
                          label: t("Move up"),
                          onSelect: () => store.execute(moveScene(store.getState().doc, s.id, -1)),
                        },
                        i < scenes.length - 1 && {
                          label: t("Move down"),
                          onSelect: () => store.execute(moveScene(store.getState().doc, s.id, 1)),
                        },
                        "separator",
                        scenes.length > 1 && {
                          label: t("Delete scene"),
                          onSelect: () => void remove(s),
                        },
                      ])
                    }
                  >
                    <span className="scene-number">{i + 1}</span>
                    <span className="scene-name">{s.name}</span>
                    {s.content && (
                      <span className="muted">{t("{n} fr", { n: s.content.duration })}</span>
                    )}
                  </button>
                )}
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
