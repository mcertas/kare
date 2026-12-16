import { largeFileMessage } from "../fileLimits";
import {
  insertPackage,
  locateLayer,
  packageLayer,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import { openProject, writeKare } from "@kare/io";
import type { Editor, EditorState } from "@kare/tools";
import { useEffect, useRef, useState } from "react";
import { saveBlob } from "../files";
import { askConfirm } from "./ConfirmDialog";
import {
  addToLibrary,
  deleteLibraryItem,
  listLibrary,
  putLibraryItem,
  subscribeLibrary,
  type LibraryItem,
} from "../library";
import { Icon } from "./Icon";
import { useMenu } from "./MenuHost";

import { t, translate } from "../i18n";
interface LibraryPanelProps {
  /** Ana doküman ve depo (kütüphane öğeleri ana projeye eklenir). */
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  editorState: EditorState;
}

const safeName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, "_").trim() || "item";

/**
 * İçerik kütüphanesi paneli: etkin katmanı (içindekiler, animasyonu ve aksiyonlarıyla) bütün
 * projelerde kullanılmak üzere kaydet; bir öğeye tıklayınca açık projeye eklenir.
 */
export function LibraryPanel({ doc, store, editor, editorState }: LibraryPanelProps) {
  const menu = useMenu();
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { activeLayerId, actionId } = editorState;
  const editingAction = actionId !== null;

  const refresh = () =>
    listLibrary()
      .then(setItems)
      .catch(() => setMessage(t("Couldn't open the library in this browser.")));

  useEffect(() => {
    void refresh();
    // Sağ tık menüsünden eklenen öğe de görünsün.
    return subscribeLibrary(() => void refresh());
  }, []);

  const addActive = async () => {
    if (activeLayerId === null) return;
    const pkg = packageLayer(doc, activeLayerId);
    if (!pkg) return;
    try {
      await addToLibrary(pkg);
      setMessage(t('Added "{name}" to the library.', { name: pkg.meta.name }));
      await refresh();
    } catch {
      setMessage(t("Couldn't save to the library."));
    }
  };

  const insert = (item: LibraryItem) => {
    const current = store.getState().doc;
    const location = activeLayerId === null ? null : locateLayer(current.layers, activeLayerId);
    const parentId = location?.parent?.id ?? null;
    const index = location ? location.index + 1 : current.layers.length;
    const { command, layerId } = insertPackage(current, item.doc, parentId, index);
    store.execute(command);
    editor.setActiveLayer(layerId);
  };

  const remove = async (item: LibraryItem) => {
    const ok = await askConfirm(
      t('Remove "{name}" from the library? This can\'t be undone.', { name: item.name }),
      {
        confirm: t("Remove"),
      },
    );
    if (!ok) return;
    await deleteLibraryItem(item.id);
    await refresh();
  };

  const rename = async (item: LibraryItem, name: string) => {
    setRenaming(null);
    const trimmed = name.trim();
    if (!trimmed || trimmed === item.name) return;
    await putLibraryItem({ ...item, name: trimmed });
    await refresh();
  };

  const exportItem = async (item: LibraryItem) => {
    const bytes = writeKare({ ...item.doc, meta: { ...item.doc.meta, name: item.name } });
    // Masaüstünde (v2.24) kayıt yeri sorulur, tarayıcıda indirilir.
    await saveBlob(
      new Blob([bytes as BlobPart], { type: "application/octet-stream" }),
      `${safeName(item.name)}.karelib`,
    );
  };

  /** `.karelib` (ya da bir `.kare` projesi): her kök katman ayrı öğe olur. */
  const importFile = async (file: File) => {
    const large = largeFileMessage(file);
    if (large) {
      setMessage(large);
      return;
    }
    const result = openProject(new Uint8Array(await file.arrayBuffer()));
    if (!result.ok) {
      setMessage(
        t("Couldn't read {file}: {error}", { file: file.name, error: translate(result.error) }),
      );
      return;
    }
    const packages = result.doc.layers.flatMap((layer) => {
      const pkg = packageLayer(result.doc, layer.id);
      return pkg ? [pkg] : [];
    });
    for (const pkg of packages) await addToLibrary(pkg);
    setMessage(
      packages.length === 1
        ? t('Added "{name}" to the library.', { name: packages[0]?.meta.name ?? "" })
        : t("Added {n} items to the library.", { n: packages.length }),
    );
    await refresh();
  };

  return (
    <section className="library-panel">
      <h2>{t("Library")}</h2>
      <div className="button-grid">
        <button
          type="button"
          disabled={activeLayerId === null || editingAction}
          title={t(
            "Save the active layer with everything inside it, its animation, brushes, textures and the actions that move it. The library is shared by all your projects in this browser.",
          )}
          onClick={() => void addActive()}
        >
          {t("Add layer")}
        </button>
        <button
          type="button"
          title={t("Add items from a .karelib file (or the layers of a .kare project)")}
          onClick={() => fileInput.current?.click()}
        >
          {t("Import…")}
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept=".karelib,.kare,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void importFile(file);
        }}
      />
      {message && <p className="hint">{message}</p>}
      {items.length === 0 ? (
        <p className="hint">
          {t(
            "Empty. Select a layer (a character, a prop) and click Add layer to reuse it in any project.",
          )}
        </p>
      ) : (
        <ul className="library-grid" aria-label={t("Library items")}>
          {items.map((item) => (
            <li
              key={item.id}
              className="library-item"
              onContextMenu={(e) =>
                menu.open(e, item.name, () => [
                  {
                    label: t("Insert into the project"),
                    disabled: editingAction,
                    onSelect: () => insert(item),
                  },
                  { label: t("Rename"), onSelect: () => setRenaming(item.id) },
                  { label: t("Export…"), onSelect: () => void exportItem(item) },
                  "separator",
                  { label: t("Remove from the library"), onSelect: () => void remove(item) },
                ])
              }
            >
              <button
                type="button"
                className="library-thumb"
                disabled={editingAction}
                title={t('Insert "{name}" into this project', { name: item.name })}
                onClick={() => insert(item)}
              >
                {item.thumbnail ? <img src={item.thumbnail} alt="" /> : <span>{item.name}</span>}
              </button>
              {renaming === item.id ? (
                <input
                  className="layer-name-input"
                  defaultValue={item.name}
                  autoFocus
                  onBlur={(e) => void rename(item, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") setRenaming(null);
                    e.stopPropagation();
                  }}
                />
              ) : (
                <span
                  className="library-name"
                  title={t("Double-click to rename")}
                  onDoubleClick={() => setRenaming(item.id)}
                >
                  {item.name}
                </span>
              )}
              <div className="library-actions">
                <button
                  type="button"
                  className="icon-button"
                  title={t("Export as a .karelib file")}
                  aria-label={t("Export {name}", { name: item.name })}
                  onClick={() => exportItem(item)}
                >
                  ⤓
                </button>
                <button
                  type="button"
                  className="icon-button"
                  title={t("Remove from the library")}
                  aria-label={t("Remove {name}", { name: item.name })}
                  onClick={() => void remove(item)}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
