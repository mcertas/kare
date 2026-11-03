import {
  canMoveBone,
  canReparentBone,
  deleteBone,
  getChannel,
  moveBone,
  reparentBone,
  setBoneValues,
  updateBone,
  type AnimatableBoneProperty,
  type Bone,
  type BoneLayer,
  type BoneValuePatch,
  type DocumentStore,
  type DropPosition,
  type Id,
  type KareDocument,
  type ResolvedBoneLayer,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { useRef, useState } from "react";
import { treeRows, type TreeRow } from "../tree";
import { ColorSwatch } from "./ColorPicker";
import { PanelSection } from "./PanelSection";
import { TreeGuides } from "./TreeGuides";
import { NumberField } from "./NumberField";

interface BonePanelProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  layer: BoneLayer;
  resolved: ResolvedBoneLayer | undefined;
  selectedBoneId: Id | null;
  frame: number;
  interpolation: string;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Kemik ağacı görünüm sırasıyla: her kemik, altında çocukları (dizideki sırayla). */
function boneRows(bones: readonly Bone[]): TreeRow<Bone>[] {
  const ids = new Set(bones.map((b) => b.id));
  const roots = bones.filter((b) => b.parentId === null || !ids.has(b.parentId));
  return treeRows(roots, (bone) => bones.filter((b) => b.parentId === bone.id));
}

/** Satırın neresine bırakıldığı: orta bölge içine, üst/alt yarı üstüne/altına. */
function dropPosition(e: React.DragEvent<HTMLElement>): DropPosition {
  const rect = e.currentTarget.getBoundingClientRect();
  const ratio = (e.clientY - rect.top) / rect.height;
  if (ratio > 0.3 && ratio < 0.7) return "into";
  return ratio < 0.5 ? "above" : "below";
}

/** Kemik katmanının kemikleri: liste (seç, gizle) ve seçili kemiğin ayarları. */
export function BonePanel({
  doc,
  store,
  editor,
  layer,
  resolved,
  selectedBoneId,
  frame,
  interpolation,
}: BonePanelProps) {
  const [renaming, setRenaming] = useState<Id | null>(null);
  const [drop, setDrop] = useState<{ id: Id; position: DropPosition } | null>(null);
  const dragId = useRef<Id | null>(null);
  const bone = layer.bones.find((b) => b.id === selectedBoneId);
  const values = resolved?.bones.find((b) => b.id === selectedBoneId)?.values;

  const setValues = (patch: BoneValuePatch) => {
    if (!bone) return;
    store.execute(
      setBoneValues(doc, layer.id, bone.id, patch, frame, "Transform bone", interpolation),
    );
  };

  /** ◆ bu karede anahtar var, ◇ canlandırılmış ama bu karede anahtar yok. */
  const keyMark = (property: AnimatableBoneProperty) => {
    if (!bone) return "";
    const channel = getChannel(doc.animation, { kind: "bone", boneId: bone.id, property });
    if (!channel) return "";
    return channel.keys.some((k) => k.frame === frame) ? "◆" : "◇";
  };

  const rename = (target: Bone, name: string) => {
    setRenaming(null);
    const trimmed = name.trim();
    if (trimmed && trimmed !== target.name) {
      store.execute(updateBone(doc, layer.id, target.id, { name: trimmed }, "Rename bone"));
    }
  };

  return (
    <PanelSection id="bones" title="Bones" className="bone-panel">
      {layer.bones.length === 0 ? (
        <p className="hint">
          Pick the Add Bone tool (N) and drag on the canvas to draw bones. Then drag layers into
          this bone layer.
        </p>
      ) : (
        <ul className="layer-list bone-list" aria-label="Bones">
          {boneRows(layer.bones).map((row) => {
            const b = row.item;
            const dropHere = drop?.id === b.id ? `drop-${drop.position}` : "";
            return (
              <li
                key={b.id}
                className={`layer-row ${b.id === selectedBoneId ? "active" : ""} ${dropHere}`}
                aria-level={row.depth + 1}
                aria-selected={b.id === selectedBoneId}
                draggable={renaming !== b.id}
                onClick={() => editor.setSelectedBone(b.id)}
                onDragStart={(e) => {
                  dragId.current = b.id;
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  const source = dragId.current;
                  if (!source) return;
                  const position = dropPosition(e);
                  if (!canMoveBone(layer.bones, source, b.id, position)) {
                    setDrop(null);
                    return;
                  }
                  e.preventDefault();
                  setDrop({ id: b.id, position });
                }}
                onDragLeave={() => setDrop((d) => (d?.id === b.id ? null : d))}
                onDrop={(e) => {
                  e.preventDefault();
                  const source = dragId.current;
                  const position = dropPosition(e);
                  setDrop(null);
                  if (source && canMoveBone(layer.bones, source, b.id, position)) {
                    store.execute(moveBone(doc, layer.id, source, b.id, position));
                  }
                }}
                onDragEnd={() => {
                  dragId.current = null;
                  setDrop(null);
                }}
              >
                <TreeGuides row={row} />
                <span className="bone-color" style={{ background: b.color }} />
                {renaming === b.id ? (
                  <input
                    className="layer-name-input"
                    defaultValue={b.name}
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                    onBlur={(e) => rename(b, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setRenaming(null);
                      e.stopPropagation();
                    }}
                  />
                ) : (
                  <span className="layer-name" onDoubleClick={() => setRenaming(b.id)}>
                    {b.name}
                  </span>
                )}
                <button
                  type="button"
                  className="icon-button"
                  aria-pressed={!b.hidden}
                  title={b.hidden ? "Show bone" : "Hide bone"}
                  aria-label={b.hidden ? "Show bone" : "Hide bone"}
                  onClick={(e) => {
                    e.stopPropagation();
                    const label = b.hidden ? "Show bone" : "Hide bone";
                    store.execute(updateBone(doc, layer.id, b.id, { hidden: !b.hidden }, label));
                  }}
                >
                  {b.hidden ? "◌" : "●"}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {frame === 0 && layer.bones.length > 0 && (
        <p className="hint warn">
          Frame 0 is the setup pose: bones moved here change where shapes are bound, so bound shapes
          stay put. Go to frame 1 or later to animate.
        </p>
      )}
      {bone && values && (
        <>
          <div className="prop-row">
            <span className="prop-label">Parent</span>
            <select
              className="prop-wide"
              value={bone.parentId ?? ""}
              aria-label="Parent bone"
              onChange={(e) =>
                store.execute(reparentBone(doc, layer.id, bone.id, e.target.value || null))
              }
            >
              <option value="">None (root)</option>
              {layer.bones
                .filter((b) => canReparentBone(layer.bones, bone.id, b.id))
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="prop-row">
            <span className="prop-label">Color</span>
            <ColorSwatch
              label="Bone color"
              value={bone.color}
              onChange={(color, tx) =>
                color &&
                store.execute(
                  updateBone(store.getState().doc, layer.id, bone.id, { color }, "Bone color"),
                  tx,
                )
              }
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">Move</span>
            <NumberField
              className="axis-field"
              label={`X${keyMark("x")}`}
              value={round(values.x)}
              min={-100000}
              max={100000}
              onCommit={(x) => setValues({ x })}
            />
            <NumberField
              className="axis-field"
              label={`Y${keyMark("y")}`}
              value={round(values.y)}
              min={-100000}
              max={100000}
              onCommit={(y) => setValues({ y })}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">Angle</span>
            <NumberField
              className="axis-field"
              label={`°${keyMark("angle")}`}
              value={round(values.angle)}
              min={-36000}
              max={36000}
              onCommit={(angle) => setValues({ angle })}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">Length</span>
            <NumberField
              className="axis-field"
              label={keyMark("length")}
              value={round(values.length)}
              min={0}
              max={100000}
              onCommit={(length) => setValues({ length })}
            />
            <NumberField
              className="axis-field"
              label={`Scale${keyMark("scale")}`}
              value={round(values.scale)}
              min={-100}
              max={100}
              onCommit={(scale) => setValues({ scale })}
            />
          </div>
          <div
            className="prop-row"
            title="How far the bone reaches on flexi-bound shapes (not animated). The Bone Strength tool (S) shows and changes it on the canvas."
          >
            <span className="prop-label">Strength</span>
            <NumberField
              className="axis-field"
              label=""
              value={round(bone.strength)}
              min={0}
              max={100000}
              onCommit={(strength) =>
                store.execute(updateBone(doc, layer.id, bone.id, { strength }, "Bone strength"))
              }
            />
          </div>
          <button
            type="button"
            className="wide"
            title="Delete the selected bone; its children stay where they are (Delete)"
            onClick={() => {
              store.execute(deleteBone(doc, layer.id, bone.id));
              editor.setSelectedBone(null);
            }}
          >
            Delete bone
          </button>
        </>
      )}
    </PanelSection>
  );
}
