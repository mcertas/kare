import {
  canMoveLayer,
  canMoveLayers,
  moveLayers,
  childrenAt,
  layerKeyFrame,
  isContainer,
  layerVisibleAt,
  moveLayerAt,
  setLayerVisibility,
  updateLayer,
  type DocumentStore,
  type DropPosition,
  type Id,
  type KareDocument,
  type Layer,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { treeRows } from "../tree";
import { Icon } from "./Icon";
import { FLOATING_PANEL_TITLES, type FloatingPanelId } from "./LayerPanels";
import { useMenu } from "./MenuHost";
import { clickLayerSelection, setMarkedLayers, useMarkedLayers } from "../markedLayers";
import { isAdditive } from "./timelineKeys";
import { setCollapsedLayers, useCollapsedLayers } from "../collapsedLayers";
import { layerListMenu, layerMenu, manyLayersMenu } from "../menus/layerMenu";
import { PanelSection } from "./PanelSection";
import { TreeGuides } from "./TreeGuides";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createLayerOps } from "../layerOps";
import { moreLayerItems, type NewLayerItem } from "../menus/newLayer";
import { menuPlacement, type MenuPlacement } from "../menuPlacement";

import { msg, t } from "../i18n";
interface LayerPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  activeLayerId: Id | null;
  /**
   * Geçerli kare (v2.12): çizim sırası canlandırılan kaplarda liste bu karedeki sırayı gösterir
   * ve taşımak sıra anahtarı yazar. Aksiyon düzenlenirken `null`: asıl sıra.
   */
  frame?: number | null;
  /** Katmanın ayar panelini açar (v2.2: Layer menüsündeki yüzen paneller). */
  onOpenPanel?: (id: FloatingPanelId) => void;
}

/**
 * Katmanın Layer menüsündeki ayarlarından hangileri kullanılıyor (satırdaki "fx" işareti için),
 * menüdeki sırayla.
 */
function layerExtras(layer: Layer): FloatingPanelId[] {
  const out: FloatingPanelId[] = [];
  if (layer.effects || (layer.blend && layer.blend !== "normal")) out.push("effects");
  if (layer.timing) out.push("time");
  if (layer.followPath) out.push("path");
  if (layer.parallax !== undefined) out.push("depth");
  return out;
}

const TYPE_LABELS: Record<Layer["type"], string> = {
  vector: msg("Vector layer"),
  group: msg("Layer group"),
  image: msg("Image layer"),
  raster: msg("Raster layer"),
  symbol: msg("Symbol layer"),
  bone: msg("Bone layer"),
  switch: msg("Switch layer"),
  warp: msg("Warp layer"),
  particles: msg("Particle layer"),
};

/** Metin katmanı (metinli vektör katmanı); listede T ile gösterilir. */
const isText = (layer: Layer) => layer.type === "vector" && layer.text !== undefined;
/** Not katmanı (notlu vektör katmanı); listede N ile gösterilir. */
const isNote = (layer: Layer) => layer.type === "vector" && layer.note !== undefined;

/** Listede gösterilen tür: ipucu ve renk sınıfı (ikon adı `layer-<kind>`). */
function typeBadge(layer: Layer): { title: string; kind: string } {
  if (isText(layer)) return { title: t("Text layer"), kind: "text" };
  if (isNote(layer)) return { title: t("Note layer (not exported)"), kind: "note" };
  // Kapların kendi ikonu kalır; taslak olduğu adın yanındaki işaretle belli olur.
  if (layer.guide && layer.type === "vector") {
    return { title: t("Guide layer (editor only, not exported)"), kind: "guide" };
  }
  return { title: t(TYPE_LABELS[layer.type]), kind: layer.type };
}

/**
 * Görünüm sırası: üstteki katman listenin başında. Kapalı grupların içi gizlenir. Çizim sırası
 * canlandırılan kapta (v2.12) alt katmanlar `frame` karesindeki sırayla.
 */
function visibleRows(
  doc: KareDocument,
  layers: readonly Layer[],
  collapsed: ReadonlySet<Id>,
  frame: number | null,
) {
  return treeRows([...layers].reverse(), (layer) => {
    if (!isContainer(layer) || collapsed.has(layer.id)) return [];
    const children =
      frame === null
        ? layer.children
        : childrenAt(layer, doc.animation, layerKeyFrame(doc, layer.id, frame));
    return [...children].reverse();
  });
}

export function LayerPanel({
  doc,
  store,
  editor,
  activeLayerId,
  frame = null,
  onOpenPanel,
}: LayerPanelProps) {
  const collapsed = useCollapsedLayers();
  // Ctrl ya da Shift ile birlikte seçilenler (ADR 0086); tek katman seçiliyken boş.
  const marked = useMarkedLayers(activeLayerId);
  const [renaming, setRenaming] = useState<Id | null>(null);
  const [drop, setDrop] = useState<{ id: Id; position: DropPosition } | null>(null);
  const dragId = useRef<Id | null>(null);

  // Ekleme, çoğaltma, silme Layer menüsüyle ortak (v2.16).
  const menu = useMenu();
  const ops = useMemo(() => createLayerOps(store, editor), [store, editor]);

  const toggleLock = (layer: Layer) => {
    store.execute(updateLayer(doc, layer.id, { locked: !layer.locked }, "Toggle lock"));
  };

  /** Bu karede görünür mü (v2.23: görünürlük anahtarlarıyla). */
  const visibleNow = (layer: Layer) =>
    frame === null || frame === undefined ? layer.visible : layerVisibleAt(doc, layer.id, frame);

  /**
   * Göz düğmesi (Moho gibi): 0. karede katmanı her karede gizler/gösterir, başka karede bu
   * kareden itibaren geçerli bir anahtar yazar. Alt+tık her zaman anahtarsız (bütün kareler).
   */
  const toggleVisible = (layer: Layer, everyFrame: boolean) => {
    if (everyFrame || frame === null || frame === undefined) {
      store.execute(setLayerVisibility(doc, layer.id, !layer.visible, null));
    } else {
      store.execute(setLayerVisibility(doc, layer.id, !visibleNow(layer), frame));
    }
  };

  /** Göz bu karede anahtar yazar mı? */
  const keyedEye = (layer: Layer) =>
    frame !== null && (frame > 0 || doc.animation.visibility?.[layer.id] !== undefined);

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

  const rows = visibleRows(doc, doc.layers, collapsed, frame);

  return (
    <PanelSection id="layers" title={t("Layers")} className="layer-panel">
      <ul
        className="layer-list"
        role="tree"
        aria-multiselectable="true"
        aria-label={t("Layers")}
        onContextMenu={(e) => {
          // Satırlar kendi menüsünü açıp olayı durdurur; buraya boş yer ve yazı alanı gelir.
          if (e.target === e.currentTarget) menu.open(e, t("Layers"), layerListMenu);
        }}
      >
        {rows.map((row) => {
          const layer = row.item;
          const active = layer.id === activeLayerId;
          const dropHere = drop?.id === layer.id ? `drop-${drop.position}` : "";
          return (
            <li
              key={layer.id}
              role="treeitem"
              aria-level={row.depth + 1}
              aria-selected={active || marked.has(layer.id)}
              className={`layer-row ${active ? "active" : ""} ${marked.has(layer.id) ? "marked" : ""} ${dropHere}`}
              draggable={renaming !== layer.id}
              onClick={(e) => {
                if (!isAdditive(e)) {
                  setMarkedLayers([]);
                  editor.setActiveLayer(layer.id);
                  return;
                }
                const next = clickLayerSelection(
                  rows.map((r) => r.item.id),
                  marked,
                  activeLayerId,
                  layer.id,
                  e.shiftKey,
                );
                setMarkedLayers(next.marks);
                editor.setActiveLayer(next.active);
              }}
              onContextMenu={(e) => {
                // Ad düzenlenirken yazı alanının kendi menüsü kalır.
                if (renaming === layer.id) return;
                if (marked.has(layer.id)) {
                  menu.open(e, t("Layers"), (env) => manyLayersMenu(env, marked));
                  return;
                }
                setMarkedLayers([]);
                editor.setActiveLayer(layer.id);
                menu.open(e, layer.name, (env) =>
                  layerMenu(env, layer, () => setRenaming(layer.id)),
                );
              }}
              onDragStart={(e) => {
                dragId.current = layer.id;
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                const source = dragId.current;
                if (!source) return;
                const position = dropPosition(e, layer);
                const allowed = marked.has(source)
                  ? !marked.has(layer.id) && canMoveLayers(doc, marked, layer.id, position)
                  : canMoveLayer(doc, source, layer.id, position);
                if (!allowed) {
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
                if (source && marked.has(source)) {
                  if (!marked.has(layer.id) && canMoveLayers(doc, marked, layer.id, position))
                    store.execute(moveLayers(doc, marked, layer.id, position, frame));
                } else if (source && canMoveLayer(doc, source, layer.id, position)) {
                  store.execute(moveLayerAt(doc, source, layer.id, position, frame));
                }
              }}
              onDragEnd={() => {
                dragId.current = null;
                setDrop(null);
              }}
            >
              <TreeGuides row={row} />
              {isContainer(layer) ? (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={collapsed.has(layer.id) ? t("Expand group") : t("Collapse group")}
                  onClick={(e) => {
                    e.stopPropagation();
                    const next = new Set(collapsed);
                    if (!next.delete(layer.id)) next.add(layer.id);
                    setCollapsedLayers(next);
                  }}
                >
                  {collapsed.has(layer.id) ? "▸" : "▾"}
                </button>
              ) : (
                <span className="icon-spacer" />
              )}
              <span
                className={`layer-type type-${typeBadge(layer).kind}`}
                title={typeBadge(layer).title}
              >
                <Icon name={`layer-${typeBadge(layer).kind}`} size={15} />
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
                  className={`layer-name ${visibleNow(layer) ? "" : "hidden-layer"} ${layer.guide ? "guide-layer" : ""}`}
                  title={
                    layer.guide
                      ? t("Guide layer: shows only while editing. Double-click to rename")
                      : t("Double-click to rename")
                  }
                  onDoubleClick={() => setRenaming(layer.id)}
                >
                  {layer.name}
                </span>
              )}
              {(() => {
                const extras = layerExtras(layer);
                const first = extras[0];
                if (!first || !onOpenPanel) return null;
                const names = extras.map((id) => t(FLOATING_PANEL_TITLES[id])).join(", ");
                return (
                  <button
                    type="button"
                    className="layer-fx"
                    title={t("Uses {names}. Click to open {panel}.", {
                      names,
                      panel: t(FLOATING_PANEL_TITLES[first]),
                    })}
                    aria-label={t("Layer settings in use: {names}", { names })}
                    onClick={(e) => {
                      e.stopPropagation();
                      editor.setActiveLayer(layer.id);
                      onOpenPanel(first);
                    }}
                  >
                    fx
                  </button>
                );
              })()}
              {(() => {
                const shown = visibleNow(layer);
                const keyed = keyedEye(layer);
                return (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={shown ? t("Hide") : t("Show")}
                    title={
                      keyed
                        ? shown
                          ? t(
                              "Hide from this frame on (adds a key). Alt+click: hide on every frame",
                            )
                          : t(
                              "Show from this frame on (adds a key). Alt+click: show on every frame",
                            )
                        : shown
                          ? t("Hide")
                          : t("Show")
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleVisible(layer, e.altKey);
                    }}
                  >
                    <Icon name={shown ? "eye" : "eye-off"} size={16} />
                  </button>
                );
              })()}
              <button
                type="button"
                className="icon-button"
                aria-pressed={layer.locked}
                aria-label={layer.locked ? t("Unlock") : t("Lock")}
                title={layer.locked ? t("Unlock") : t("Lock")}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLock(layer);
                }}
              >
                <Icon name={layer.locked ? "lock" : "unlock"} size={16} />
              </button>
            </li>
          );
        })}
      </ul>
      <div
        className="layer-actions"
        role="toolbar"
        aria-label={t("Layer actions")}
        onContextMenu={(e) => menu.open(e, t("Layers"), layerListMenu)}
      >
        <button
          type="button"
          className="icon-button"
          title={t("New vector layer")}
          aria-label={t("New vector layer")}
          onClick={ops.newVectorLayer}
        >
          <Icon name="add-layer" />
        </button>
        <button
          type="button"
          className="icon-button"
          title={t("New group: drag layers into it")}
          aria-label={t("New group")}
          onClick={ops.newGroup}
        >
          <Icon name="add-group" />
        </button>
        <AddLayerMenu items={moreLayerItems(store, editor, ops)} />
        <span className="layer-actions-spacer" />
        <button
          type="button"
          className="icon-button"
          title={t("Duplicate the active layer")}
          aria-label={t("Duplicate layer")}
          disabled={activeLayerId === null}
          onClick={ops.duplicate}
        >
          <Icon name="duplicate" />
        </button>
        <button
          type="button"
          className="icon-button"
          title={t("Delete the active layer")}
          aria-label={t("Delete layer")}
          disabled={activeLayerId === null}
          onClick={ops.remove}
        >
          <Icon name="trash" />
        </button>
      </div>
    </PanelSection>
  );
}

/** Az kullanılan katman türleri için açılır menü; dışarı tıklayınca veya Esc ile kapanır. */
function AddLayerMenu({ items }: { items: readonly NewLayerItem[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  // Menü sabit konumlu açılır (panelin kaydırma alanı kesmesin) ve sığdığı yöne: önce aşağı,
  // sığmazsa yukarı, ikisi de yetmezse geniş taraf ve kendi içinde kayar.
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);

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
    // Panel kayınca ya da pencere boyutu değişince sabit konumlu menü düğmeden kopmasın.
    const dismiss = (e: Event) => {
      if (!popupRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", escape);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  return (
    <div className="add-layer-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="icon-button add-more"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("More layer types")}
        title={t("More layer types: bone, switch, warp, raster, guide, note, image")}
        onClick={() => setOpen(!open)}
      >
        <Icon name="add-more" size={16} />
        <Icon name="chevron-down" size={10} />
      </button>
      {open && (
        <div
          ref={popupRef}
          className="menu-popup"
          role="menu"
          style={
            placement
              ? {
                  top: placement.top,
                  left: placement.left,
                  maxHeight: placement.maxHeight,
                }
              : { visibility: "hidden" }
          }
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="menu-item"
              title={item.hint}
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              <Icon name={item.icon} size={16} />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
