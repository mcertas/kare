import {
  addLayer,
  canMoveLayer,
  centeredTransform,
  createBoneLayer,
  createGroupLayer,
  createImageLayer,
  createVectorLayer,
  deleteLayer,
  flattenLayers,
  isContainer,
  locateLayer,
  moveLayer,
  updateLayer,
  type DocumentStore,
  type DropPosition,
  type Id,
  type KareDocument,
  type Layer,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { PanelSection } from "./PanelSection";
import { useRef, useState } from "react";

interface LayerPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  activeLayerId: Id | null;
}

const TYPE_LABELS: Record<Layer["type"], string> = {
  vector: "Vector",
  group: "Group",
  image: "Image",
  bone: "Bone",
};

function nextName(doc: KareDocument, prefix: string): string {
  return `${prefix} ${flattenLayers(doc.layers).length + 1}`;
}

/** Görünüm sırası: üstteki katman listenin başında. Kapalı grupların içi gizlenir. */
function visibleRows(layers: readonly Layer[], collapsed: ReadonlySet<Id>, depth = 0) {
  return [...layers]
    .reverse()
    .flatMap((layer): { layer: Layer; depth: number }[] => [
      { layer, depth },
      ...(isContainer(layer) && !collapsed.has(layer.id)
        ? visibleRows(layer.children, collapsed, depth + 1)
        : []),
    ]);
}

function readImage(file: File): Promise<{ src: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the file"));
    reader.onload = () => {
      const src = String(reader.result);
      createImageBitmap(file).then((bitmap) => {
        resolve({ src, width: bitmap.width, height: bitmap.height });
        bitmap.close();
      }, reject);
    };
    reader.readAsDataURL(file);
  });
}

export function LayerPanel({ doc, store, editor, activeLayerId }: LayerPanelProps) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<Id>>(new Set());
  const [renaming, setRenaming] = useState<Id | null>(null);
  const [drop, setDrop] = useState<{ id: Id; position: DropPosition } | null>(null);
  const dragId = useRef<Id | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  /** Yeni katmanı etkin katmanın hemen üstüne ekler ve etkin yapar. */
  const insert = (layer: Layer) => {
    const location = activeLayerId === null ? null : locateLayer(doc.layers, activeLayerId);
    const parentId = location?.parent?.id ?? null;
    const index = location ? location.index + 1 : doc.layers.length;
    store.execute(addLayer(doc, layer, parentId, index));
    editor.setActiveLayer(layer.id);
  };

  const importImage = async (file: File) => {
    setError(null);
    try {
      const { src, width, height } = await readImage(file);
      const { meta } = store.getState().doc;
      // Dokümana sığacak kadar küçült ve ortala; pivot resmin merkezinde.
      const scale = Math.min(1, meta.width / width, meta.height / height);
      const pivotX = width / 2;
      const pivotY = height / 2;
      const left = (meta.width - width * scale) / 2;
      const top = (meta.height - height * scale) / 2;
      const layer = {
        ...createImageLayer(file.name, src, width, height),
        transform: {
          x: left - pivotX + scale * pivotX,
          y: top - pivotY + scale * pivotY,
          rotation: 0,
          scaleX: scale,
          scaleY: scale,
          pivotX,
          pivotY,
        },
      };
      insert(layer);
    } catch {
      setError("Couldn't open the image. Choose a PNG or JPG file.");
    }
  };

  const toggle = (layer: Layer, key: "visible" | "locked") => {
    const label = key === "visible" ? "Toggle visibility" : "Toggle lock";
    store.execute(updateLayer(doc, layer.id, { [key]: !layer[key] }, label));
  };

  const rename = (layer: Layer, name: string) => {
    setRenaming(null);
    const trimmed = name.trim();
    if (trimmed && trimmed !== layer.name) {
      store.execute(updateLayer(doc, layer.id, { name: trimmed }, "Rename layer"));
    }
  };

  const dropPosition = (e: React.DragEvent<HTMLElement>, layer: Layer): DropPosition => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientY - rect.top) / rect.height;
    if (isContainer(layer) && ratio > 0.3 && ratio < 0.7) return "into";
    return ratio < 0.5 ? "above" : "below";
  };

  const rows = visibleRows(doc.layers, collapsed);

  return (
    <PanelSection id="layers" title="Layers" className="layer-panel">
      <div className="layer-actions">
        <button
          type="button"
          title="New vector layer"
          onClick={() =>
            insert({
              ...createVectorLayer(nextName(doc, "Layer")),
              transform: centeredTransform(doc.meta),
            })
          }
        >
          + Vector
        </button>
        <button
          type="button"
          title="New empty group; drag layers into it"
          onClick={() =>
            insert({
              ...createGroupLayer(nextName(doc, "Group")),
              transform: centeredTransform(doc.meta),
            })
          }
        >
          + Group
        </button>
        <button
          type="button"
          title="New bone layer: add bones with the Add Bone tool, then drag layers into it"
          onClick={() =>
            insert({
              ...createBoneLayer(nextName(doc, "Skeleton")),
              transform: centeredTransform(doc.meta),
            })
          }
        >
          + Bone
        </button>
        <button
          type="button"
          title="Import a PNG or JPG"
          onClick={() => fileInput.current?.click()}
        >
          + Image
        </button>
        <button
          type="button"
          title="Delete the active layer"
          disabled={activeLayerId === null}
          onClick={() => activeLayerId && store.execute(deleteLayer(doc, activeLayerId))}
        >
          Delete
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importImage(file);
          }}
        />
      </div>
      {error && <p className="error">{error}</p>}

      <ul className="layer-list" role="tree" aria-label="Layers">
        {rows.map(({ layer, depth }) => {
          const active = layer.id === activeLayerId;
          const dropHere = drop?.id === layer.id ? `drop-${drop.position}` : "";
          return (
            <li
              key={layer.id}
              role="treeitem"
              aria-selected={active}
              className={`layer-row ${active ? "active" : ""} ${dropHere}`}
              style={{ paddingLeft: 6 + depth * 14 }}
              draggable={renaming !== layer.id}
              onClick={() => editor.setActiveLayer(layer.id)}
              onDragStart={(e) => {
                dragId.current = layer.id;
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                const source = dragId.current;
                if (!source) return;
                const position = dropPosition(e, layer);
                if (!canMoveLayer(doc, source, layer.id, position)) {
                  setDrop(null);
                  return;
                }
                e.preventDefault();
                setDrop({ id: layer.id, position });
              }}
              onDragLeave={() => setDrop((d) => (d?.id === layer.id ? null : d))}
              onDrop={(e) => {
                e.preventDefault();
                const source = dragId.current;
                const position = dropPosition(e, layer);
                setDrop(null);
                if (source && canMoveLayer(doc, source, layer.id, position)) {
                  store.execute(moveLayer(doc, source, layer.id, position));
                }
              }}
              onDragEnd={() => {
                dragId.current = null;
                setDrop(null);
              }}
            >
              {isContainer(layer) ? (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={collapsed.has(layer.id) ? "Expand group" : "Collapse group"}
                  onClick={(e) => {
                    e.stopPropagation();
                    const next = new Set(collapsed);
                    if (!next.delete(layer.id)) next.add(layer.id);
                    setCollapsed(next);
                  }}
                >
                  {collapsed.has(layer.id) ? "▸" : "▾"}
                </button>
              ) : (
                <span className="icon-spacer" />
              )}
              <span className={`layer-type type-${layer.type}`} title={TYPE_LABELS[layer.type]}>
                {TYPE_LABELS[layer.type].charAt(0)}
              </span>
              {renaming === layer.id ? (
                <input
                  className="layer-name-input"
                  defaultValue={layer.name}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => rename(layer, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") setRenaming(null);
                  }}
                />
              ) : (
                <span
                  className={`layer-name ${layer.visible ? "" : "hidden-layer"}`}
                  title="Double-click to rename"
                  onDoubleClick={() => setRenaming(layer.id)}
                >
                  {layer.name}
                </span>
              )}
              <button
                type="button"
                className="icon-button"
                aria-pressed={!layer.visible}
                aria-label={layer.visible ? "Hide" : "Show"}
                title={layer.visible ? "Hide" : "Show"}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(layer, "visible");
                }}
              >
                {layer.visible ? "◉" : "○"}
              </button>
              <button
                type="button"
                className="icon-button"
                aria-pressed={layer.locked}
                aria-label={layer.locked ? "Unlock" : "Lock"}
                title={layer.locked ? "Unlock" : "Lock"}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(layer, "locked");
                }}
              >
                {layer.locked ? "🔒" : "🔓"}
              </button>
            </li>
          );
        })}
      </ul>
    </PanelSection>
  );
}
