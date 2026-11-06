import {
  createId,
  insertPackage,
  locateLayer,
  packageLayer,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import { openProject, writeKare } from "@kare/io";
import type { Editor, EditorState } from "@kare/tools";
import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "../files";
import { askConfirm } from "./ConfirmDialog";
import {
  deleteLibraryItem,
  listLibrary,
  putLibraryItem,
  renderThumbnail,
  type LibraryItem,
} from "../library";
import { Icon } from "./Icon";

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
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { activeLayerId, actionId } = editorState;
  const editingAction = actionId !== null;

  const refresh = () =>
    listLibrary()
      .then(setItems)
      .catch(() => setMessage("Couldn't open the library in this browser."));

  useEffect(() => {
    void refresh();
  }, []);

  const saveItem = async (pkg: KareDocument) => {
    const item: LibraryItem = {
      id: createId("lib"),
      name: pkg.meta.name,
      created: Date.now(),
      thumbnail: await renderThumbnail(pkg).catch(() => ""),
      doc: pkg,
    };
    await putLibraryItem(item);
    return item;
  };

  const addActive = async () => {
    if (activeLayerId === null) return;
    const pkg = packageLayer(doc, activeLayerId);
    if (!pkg) return;
    try {
      await saveItem(pkg);
      setMessage(`Added "${pkg.meta.name}" to the library.`);
      await refresh();
    } catch {
      setMessage("Couldn't save to the library.");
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
    const ok = await askConfirm(`Remove "${item.name}" from the library? This can't be undone.`, {
      confirm: "Remove",
    });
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

  const exportItem = (item: LibraryItem) => {
    const bytes = writeKare({ ...item.doc, meta: { ...item.doc.meta, name: item.name } });
    downloadBlob(
      new Blob([bytes as BlobPart], { type: "application/octet-stream" }),
      `${safeName(item.name)}.karelib`,
    );
  };

  /** `.karelib` (ya da bir `.kare` projesi): her kök katman ayrı öğe olur. */
  const importFile = async (file: File) => {
    const result = openProject(new Uint8Array(await file.arrayBuffer()));
    if (!result.ok) {
      setMessage(`Couldn't read ${file.name}: ${result.error}`);
      return;
    }
    const packages = result.doc.layers.flatMap((layer) => {
      const pkg = packageLayer(result.doc, layer.id);
      return pkg ? [pkg] : [];
    });
    for (const pkg of packages) await saveItem(pkg);
    setMessage(
      packages.length === 1
        ? `Added "${packages[0]?.meta.name ?? ""}" to the library.`
        : `Added ${packages.length} items to the library.`,
    );
    await refresh();
  };

  return (
    <section className="library-panel">
      <h2>Library</h2>
      <div className="button-grid">
        <button
          type="button"
          disabled={activeLayerId === null || editingAction}
          title="Save the active layer with everything inside it, its animation, brushes, textures and the actions that move it. The library is shared by all your projects in this browser."
          onClick={() => void addActive()}
        >
          Add layer
        </button>
        <button
          type="button"
          title="Add items from a .karelib file (or the layers of a .kare project)"
          onClick={() => fileInput.current?.click()}
        >
          Import…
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
          Empty. Select a layer (a character, a prop) and click Add layer to reuse it in any
          project.
        </p>
      ) : (
        <ul className="library-grid" aria-label="Library items">
          {items.map((item) => (
            <li key={item.id} className="library-item">
              <button
                type="button"
                className="library-thumb"
                disabled={editingAction}
                title={`Insert "${item.name}" into this project`}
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
                  title="Double-click to rename"
                  onDoubleClick={() => setRenaming(item.id)}
                >
                  {item.name}
                </span>
              )}
              <div className="library-actions">
                <button
                  type="button"
                  className="icon-button"
                  title="Export as a .karelib file"
                  aria-label={`Export ${item.name}`}
                  onClick={() => exportItem(item)}
                >
                  ⤓
                </button>
                <button
                  type="button"
                  className="icon-button"
                  title="Remove from the library"
                  aria-label={`Remove ${item.name}`}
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
