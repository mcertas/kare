import {
  canMoveBone,
  canTargetBone,
  IK_SOFTNESS,
  setBoneConstraints,
  type BoneConstraints,
  canReparentBone,
  deleteBone,
  getChannel,
  moveBone,
  setBoneValues,
  setBonePin,
  setBoneParentAt,
  setActiveBoneSet,
  bonesAtFrame,
  activeBoneSet,
  bakeBonePhysics,
  bakeBoneConstraints,
  channelValue,
  flattenLayers,
  setBonePathPosition,
  type Channel,
  type PathConstraint,
  canTransformBone,
  restTransformOffsets,
  type TransformConstraint,
  DEFAULT_PHYSICS,
  DEFAULT_SPRING,
  DEFAULT_STRETCH,
  setBonePhysics,
  type BonePhysics,
  updateBone,
  keyedVisible,
  setBoneVisibility,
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
import { Icon } from "./Icon";

import { t } from "../i18n";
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
  // Panel kemiğin kendi değerlerini gösterir ve yazar; kısıtların katkısı ayrı gösterilir.
  const resolvedBone = resolved?.bones.find((b) => b.id === selectedBoneId);
  const values = resolvedBone?.ownValues;
  const constraints = bone?.constraints ?? {};
  const setConstraints = (
    patch: Partial<BoneConstraints>,
    label = "Bone constraints",
    transaction?: string,
  ) => {
    if (!bone) return;
    const next = { ...constraints, ...patch };
    // Geçersiz birleşimde (ör. en küçük > en büyük) değişiklik uygulanmaz.
    try {
      store.execute(setBoneConstraints(doc, layer.id, bone.id, next, label), transaction);
    } catch {
      /* alan eski değerine döner */
    }
  };
  const withoutKey = <K extends keyof BoneConstraints>(key: K) => {
    const { [key]: removed, ...rest } = constraints;
    void removed;
    return rest;
  };
  const replaceConstraints = (next: BoneConstraints, label = "Bone constraints") => {
    if (!bone) return;
    store.execute(setBoneConstraints(doc, layer.id, bone.id, next, label));
  };

  const setValues = (patch: BoneValuePatch, transaction?: string) => {
    if (!bone) return;
    store.execute(
      setBoneValues(doc, layer.id, bone.id, patch, frame, "Transform bone", interpolation),
      transaction,
    );
  };

  /** ◆ bu karede anahtar var, ◇ canlandırılmış ama bu karede anahtar yok. */
  const keyMark = (property: AnimatableBoneProperty) => {
    if (!bone) return "";
    const channel = getChannel(doc.animation, { kind: "bone", boneId: bone.id, property });
    if (!channel) return "";
    return channel.keys.some((k) => k.frame === frame) ? "◆" : "◇";
  };

  // Bu karedeki ebeveyn (canlandırılmış olabilir).
  const parentNow = bone
    ? (bonesAtFrame(layer.bones, doc.animation, frame).find((b) => b.id === bone.id)?.parentId ??
      null)
    : null;
  const parentChannel = bone && getChannel(doc.animation, { kind: "parent", boneId: bone.id });
  const parentMark = parentChannel
    ? parentChannel.keys.some((k) => k.frame === frame)
      ? "◆"
      : "◇"
    : "";
  const sets = [...new Set(layer.bones.flatMap((b) => (b.set ? [b.set] : [])))];
  const activeSet = activeBoneSet(layer, doc.animation, frame);

  const rename = (target: Bone, name: string) => {
    setRenaming(null);
    const trimmed = name.trim();
    if (trimmed && trimmed !== target.name) {
      store.execute(updateBone(doc, layer.id, target.id, { name: trimmed }, "Rename bone"));
    }
  };

  return (
    <PanelSection id="bones" title={t("Bones")} className="bone-panel">
      {layer.bones.length === 0 ? (
        <p className="hint">
          {t(
            "Pick the Add Bone tool (N) and drag on the canvas to draw bones. Then drag layers into this bone layer.",
          )}
        </p>
      ) : (
        <ul className="layer-list bone-list" aria-label={t("Bones")}>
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
                {(() => {
                  // Anahtarlanabilir görünürlük (v2.23): kemiğin taşıdığı çizim bu kareden
                  // itibaren gizlenir. Aksiyon düzenlenirken yazılamaz.
                  const shown = keyedVisible(doc.animation, b.id, frame);
                  const editingAction = editor.getState().actionId !== null;
                  return (
                    <button
                      type="button"
                      className="icon-button"
                      disabled={editingAction}
                      aria-pressed={!shown}
                      aria-label={shown ? t("Hide bone's drawing") : t("Show bone's drawing")}
                      title={
                        shown
                          ? t(
                              "Hide what this bone moves from this frame on (adds a key): layers bound to it and shapes whose points are all bound to it",
                            )
                          : t("Show what this bone moves from this frame on (adds a key)")
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        store.execute(setBoneVisibility(doc, layer.id, b.id, !shown, frame));
                      }}
                    >
                      <Icon name={shown ? "eye" : "eye-off"} size={16} />
                    </button>
                  );
                })()}
                <button
                  type="button"
                  className="icon-button"
                  title={
                    b.hidden
                      ? t("Show this bone on the canvas")
                      : t(
                          "Hide this bone on the canvas while editing (what it moves stays visible)",
                        )
                  }
                  aria-label={b.hidden ? t("Show bone") : t("Hide bone")}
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

      {sets.length > 0 && (
        <label
          className="prop-row"
          title={t(
            "Bone sets (like Moho's Vitruvian bones): only the bones of the active set show and move the drawing. Changing it on a frame after 0 makes a key. Switch layers inside this bone layer with children named like the sets follow along.",
          )}
        >
          <span className="prop-label">{t("Active set")}</span>
          <select
            className="prop-wide"
            aria-label={t("Active bone set")}
            value={activeSet ?? ""}
            onChange={(e) =>
              store.execute(setActiveBoneSet(store.getState().doc, layer.id, e.target.value, frame))
            }
          >
            {sets.map((set) => (
              <option key={set} value={set}>
                {set}
              </option>
            ))}
          </select>
        </label>
      )}
      {frame === 0 && layer.bones.length > 0 && (
        <p className="hint warn">
          {t(
            "Frame 0 is the setup pose: bones moved here change where shapes are bound, so bound shapes stay put. Go to frame 1 or later to animate.",
          )}
        </p>
      )}
      {bone && values && (
        <>
          <div className="prop-row">
            <span className="prop-label">
              {t("Parent")}
              <span className="key-mark">{parentMark}</span>
            </span>
            <select
              className="prop-wide"
              value={parentNow ?? ""}
              aria-label={t("Parent bone")}
              title={t(
                "On frame 0 this sets the setup parent. On later frames the parent changes from this frame on (the bone stays where it is), e.g. a hand picking up a ball.",
              )}
              onChange={(e) =>
                store.execute(
                  setBoneParentAt(
                    store.getState().doc,
                    layer.id,
                    bone.id,
                    e.target.value || null,
                    frame,
                    interpolation,
                  ),
                )
              }
            >
              <option value="">{t("None (root)")}</option>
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
            <span className="prop-label">{t("Color")}</span>
            <ColorSwatch
              label={t("Bone color")}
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
            <span className="prop-label">{t("Move")}</span>
            <NumberField
              className="axis-field"
              label={`X${keyMark("x")}`}
              value={round(values.x)}
              min={-100000}
              max={100000}
              onCommit={(x, tx) => setValues({ x }, tx)}
            />
            <NumberField
              className="axis-field"
              label={`Y${keyMark("y")}`}
              value={round(values.y)}
              min={-100000}
              max={100000}
              onCommit={(y, tx) => setValues({ y }, tx)}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">{t("Angle")}</span>
            <NumberField
              className="axis-field"
              label={`°${keyMark("angle")}`}
              value={round(values.angle)}
              min={-36000}
              max={36000}
              onCommit={(angle, tx) => setValues({ angle }, tx)}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">{t("Length")}</span>
            <NumberField
              className="axis-field"
              label={keyMark("length")}
              value={round(values.length)}
              min={0}
              max={100000}
              onCommit={(length, tx) => setValues({ length }, tx)}
            />
            <NumberField
              className="axis-field"
              label={`${t("Scale")}${keyMark("scale")}`}
              value={round(values.scale)}
              min={-100}
              max={100}
              onCommit={(scale, tx) => setValues({ scale }, tx)}
            />
          </div>
          <div
            className="prop-row"
            title={t(
              "How far the bone reaches on flexi-bound shapes (not animated). The Bone Strength tool (S) shows and changes it on the canvas.",
            )}
          >
            <span className="prop-label">{t("Strength")}</span>
            <NumberField
              className="axis-field"
              label=""
              value={round(bone.strength)}
              min={0}
              max={100000}
              onCommit={(strength, tx) =>
                store.execute(updateBone(doc, layer.id, bone.id, { strength }, "Bone strength"), tx)
              }
            />
          </div>
          <label
            className="prop-row"
            title={t(
              "Bone set (Vitruvian bones): give bones of one view (e.g. Front, Side) the same set name; only the active set works. Empty: the bone always works.",
            )}
          >
            <span className="prop-label">{t("Set")}</span>
            <input
              className="prop-wide text-field"
              aria-label={t("Bone set")}
              defaultValue={bone.set ?? ""}
              key={`set-${bone.id}-${bone.set ?? ""}`}
              placeholder={t("All sets")}
              onBlur={(e) => {
                const set = e.target.value.trim() || undefined;
                if (set !== bone.set) {
                  store.execute(
                    updateBone(store.getState().doc, layer.id, bone.id, { set }, "Bone set"),
                  );
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                e.stopPropagation();
              }}
            />
          </label>
          <div
            className="prop-row"
            title={t(
              "Follow-through: the bone follows its parents' motion this many frames late, like hair, a tail or ears. Amount is how strong the lag is.",
            )}
          >
            <span className="prop-label">{t("Delay")}</span>
            <NumberField
              className="axis-field"
              label={t("fr")}
              value={bone.delay?.frames ?? 0}
              min={0}
              max={60}
              onCommit={(frames, tx) =>
                store.execute(
                  updateBone(
                    store.getState().doc,
                    layer.id,
                    bone.id,
                    {
                      delay:
                        frames > 0
                          ? { frames: Math.round(frames), amount: bone.delay?.amount ?? 0.7 }
                          : undefined,
                    },
                    "Bone delay",
                  ),
                  tx,
                )
              }
            />
            <NumberField
              className="axis-field"
              label="%"
              value={Math.round((bone.delay?.amount ?? 0.7) * 100)}
              min={0}
              max={100}
              onCommit={(value, tx) =>
                bone.delay &&
                store.execute(
                  updateBone(
                    store.getState().doc,
                    layer.id,
                    bone.id,
                    { delay: { frames: bone.delay.frames, amount: value / 100 } },
                    "Bone delay",
                  ),
                  tx,
                )
              }
            />
          </div>
          <PhysicsFields doc={doc} store={store} layer={layer} bone={bone} />
          <label
            className="check-row"
            title={t(
              "A pin bone has no length: it holds the points around it and moves them on its own (eyebrows, cheeks). Alt+click with Add Bone adds one.",
            )}
          >
            <input
              type="checkbox"
              checked={bone.pin === true}
              onChange={(e) =>
                store.execute(setBonePin(store.getState().doc, layer.id, bone.id, e.target.checked))
              }
            />

            {t("Pin bone")}
          </label>
          {!bone.pin && (
            <>
              <label
                className="check-row"
                title={t(
                  "When the bone is longer or shorter than in the setup pose, the drawing bound to it stretches or squashes along the bone. Drag the handle at the bone's tip with Manipulate Bones (M) on a frame after 0.",
                )}
              >
                <input
                  type="checkbox"
                  checked={bone.squash !== undefined}
                  onChange={(e) =>
                    store.execute(
                      updateBone(
                        store.getState().doc,
                        layer.id,
                        bone.id,
                        { squash: e.target.checked ? { volume: 1 } : undefined },
                        "Squash and stretch",
                      ),
                    )
                  }
                />

                {t("Squash & stretch")}
              </label>
              {bone.squash && (
                <div
                  className="prop-row"
                  title={t(
                    "How much the drawing gets thinner when stretched (and fatter when squashed): 100% keeps its area, 0% only stretches",
                  )}
                >
                  <span className="prop-label">{t("Volume")}</span>
                  <NumberField
                    className="axis-field"
                    label="%"
                    value={Math.round(bone.squash.volume * 100)}
                    min={0}
                    max={100}
                    onCommit={(value, tx) =>
                      store.execute(
                        updateBone(
                          store.getState().doc,
                          layer.id,
                          bone.id,
                          { squash: { volume: value / 100 } },
                          "Squash volume",
                        ),
                        tx,
                      )
                    }
                  />
                </div>
              )}
              {bone.squash && (
                <p className="hint">
                  {t(
                    "To stretch, drag the round handle at the bone's tip with Manipulate Bones (M) on a frame after 0.",
                  )}
                </p>
              )}
            </>
          )}
          <p className="hint constraint-heading">{t("Constraints")}</p>
          <label
            className="check-row"
            title={t("Keep the bone's angle (relative to its parent) between Min and Max")}
          >
            <input
              type="checkbox"
              checked={constraints.minAngle !== undefined || constraints.maxAngle !== undefined}
              onChange={(e) => {
                if (e.target.checked) {
                  const angle = Math.round(values.angle);
                  setConstraints(
                    { minAngle: angle - 45, maxAngle: angle + 45 },
                    "Limit bone angle",
                  );
                } else {
                  const { minAngle: a, maxAngle: b, ...rest } = constraints;
                  void a;
                  void b;
                  replaceConstraints(rest, "Remove angle limit");
                }
              }}
            />

            {t("Limit angle")}
          </label>
          {(constraints.minAngle !== undefined || constraints.maxAngle !== undefined) && (
            <div className="prop-row">
              <span className="prop-label">{t("Range")}</span>
              <NumberField
                className="axis-field"
                label={t("Min°")}
                value={round(constraints.minAngle ?? -180)}
                min={-36000}
                max={36000}
                onCommit={(minAngle, tx) => setConstraints({ minAngle }, "Limit bone angle", tx)}
              />
              <NumberField
                className="axis-field"
                label={t("Max°")}
                value={round(constraints.maxAngle ?? 180)}
                min={-36000}
                max={36000}
                onCommit={(maxAngle, tx) => setConstraints({ maxAngle }, "Limit bone angle", tx)}
              />
            </div>
          )}
          <div
            className="prop-row"
            title={t(
              "Follow: this bone turns along when the chosen bone turns (Ratio 1 = the same amount, -1 = the opposite way)",
            )}
          >
            <span className="prop-label">{t("Follow")}</span>
            <select
              className="prop-wide"
              value={constraints.follow?.boneId ?? ""}
              aria-label={t("Follow bone")}
              onChange={(e) =>
                e.target.value
                  ? setConstraints(
                      { follow: { boneId: e.target.value, ratio: constraints.follow?.ratio ?? 1 } },
                      "Follow bone",
                    )
                  : replaceConstraints(withoutKey("follow"), "Stop following")
              }
            >
              <option value="">{t("None")}</option>
              {layer.bones
                .filter((b) => b.id !== bone.id)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </div>
          {constraints.follow && (
            <div className="prop-row">
              <span className="prop-label" />
              <NumberField
                className="axis-field"
                label={t("Ratio")}
                value={round(constraints.follow.ratio)}
                min={-10}
                max={10}
                onCommit={(ratio, tx) =>
                  constraints.follow &&
                  setConstraints({ follow: { ...constraints.follow, ratio } }, "Follow bone", tx)
                }
              />
            </div>
          )}
          <div
            className="prop-row"
            title={t(
              "IK target: every frame, this bone and its parents turn so its tip reaches the target bone (e.g. a foot stays on the ground). Put the target bone at the tip.",
            )}
          >
            <span className="prop-label">{t("IK target")}</span>
            <select
              className="prop-wide"
              value={constraints.target?.boneId ?? ""}
              aria-label={t("IK target bone")}
              onChange={(e) =>
                e.target.value
                  ? setConstraints(
                      {
                        target: {
                          boneId: e.target.value,
                          chain: constraints.target?.chain ?? 2,
                        },
                      },
                      "Set IK target",
                    )
                  : replaceConstraints(withoutKey("target"), "Remove IK target")
              }
            >
              <option value="">{t("None")}</option>
              {layer.bones
                .filter((b) =>
                  canTargetBone(layer.bones, bone.id, b.id, constraints.target?.chain ?? 2),
                )
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </div>
          {constraints.target && (
            <div
              className="prop-row"
              title={t("How many bones turn to reach the target, counting this one")}
            >
              <span className="prop-label" />
              <NumberField
                className="axis-field"
                label={t("Bones")}
                value={constraints.target.chain}
                min={1}
                max={20}
                onCommit={(chain, tx) =>
                  constraints.target &&
                  setConstraints(
                    { target: { ...constraints.target, chain: Math.round(chain) } },
                    "Set IK target",
                    tx,
                  )
                }
              />
            </div>
          )}
          {constraints.target && (
            <label
              className="check-row"
              title={t(
                "Near full stretch the tip eases toward the target instead of snapping straight; the limb then never gets fully straight",
              )}
            >
              <input
                type="checkbox"
                checked={(constraints.target.softness ?? 0) > 0}
                onChange={(e) => {
                  if (!constraints.target) return;
                  const { softness: removed, ...rest } = constraints.target;
                  void removed;
                  setConstraints(
                    { target: e.target.checked ? { ...rest, softness: IK_SOFTNESS } : rest },
                    "Set IK target",
                  );
                }}
              />

              {t("Soften full stretch")}
            </label>
          )}
          {constraints.target && constraints.target.chain === 2 && (
            <div
              className="prop-row"
              title={t("Which way the joint (knee, elbow) bends. Auto keeps the way it bends now.")}
            >
              <span className="prop-label">{t("Bend")}</span>
              <select
                className="prop-wide"
                aria-label={t("IK bend direction")}
                value={constraints.target.bend ?? ""}
                onChange={(e) => {
                  if (!constraints.target) return;
                  const { bend: removed, ...rest } = constraints.target;
                  void removed;
                  const bend = e.target.value;
                  setConstraints(
                    {
                      target:
                        bend === "clockwise" || bend === "counterclockwise"
                          ? { ...rest, bend }
                          : rest,
                    },
                    "Set IK bend",
                  );
                }}
              >
                <option value="">{t("Auto")}</option>
                <option value="clockwise">{t("Clockwise ↻")}</option>
                <option value="counterclockwise">{t("Counterclockwise ↺")}</option>
              </select>
            </div>
          )}
          {constraints.target && (
            <label
              className="check-row"
              title={t(
                "When the target is farther than the chain can reach, the bones grow longer so the tip still touches it",
              )}
            >
              <input
                type="checkbox"
                checked={constraints.target.stretch === true}
                onChange={(e) => {
                  if (!constraints.target) return;
                  const { stretch: removed, ...rest } = constraints.target;
                  void removed;
                  setConstraints(
                    { target: e.target.checked ? { ...rest, stretch: true } : rest },
                    "Set IK stretch",
                  );
                }}
              />

              {t("Stretch to reach")}
            </label>
          )}
          <PathFields
            doc={doc}
            store={store}
            layer={layer}
            bone={bone}
            constraints={constraints}
            frame={frame}
            interpolation={interpolation}
            setConstraints={setConstraints}
            replace={(next, label) => replaceConstraints(next, label)}
          />
          <TransformFields
            layer={layer}
            bone={bone}
            constraints={constraints}
            setConstraints={setConstraints}
            replace={(next, label) => replaceConstraints(next, label)}
          />
          {resolvedBone && Math.abs(resolvedBone.values.angle - values.angle) > 1e-6 && (
            <p className="hint">
              Constraints turn it to {round(resolvedBone.values.angle)}° on this frame.
            </p>
          )}
          {layer.bones.some((b) => b.constraints) && (
            <button
              type="button"
              className="wide"
              title={t(
                "Write what the constraints do as keys on every frame, then remove all constraints of this bone layer (for game export and other programs)",
              )}
              onClick={() => store.execute(bakeBoneConstraints(doc, layer.id))}
            >
              {t("Bake constraints to keys")}
            </button>
          )}
          <button
            type="button"
            className="wide"
            title={t("Delete the selected bone; its children stay where they are (Delete)")}
            onClick={() => {
              store.execute(deleteBone(doc, layer.id, bone.id));
              editor.setSelectedBone(null);
            }}
          >
            {t("Delete bone")}
          </button>
        </>
      )}
    </PanelSection>
  );
}

/**
 * Kemik fiziği (v2.13): uç, animasyonun arkasından bir yay gibi sallanır. v2.23: açı sallanması
 * kapatılabilir; konum (başlangıç geride kalır) ve ölçek (kemik uzayıp kısalır) dinamikleri
 * kendi yaylarıyla. Değerler yüzde; Bake her kareye anahtar yazıp fiziği kapatır.
 */
function PhysicsFields({
  doc,
  store,
  layer,
  bone,
}: {
  doc: KareDocument;
  store: DocumentStore;
  layer: BoneLayer;
  bone: Bone;
}) {
  const physics = bone.physics;
  const pin = bone.pin === true || bone.length <= 0;
  const set = (patch: Partial<BonePhysics> | null, tx?: string) =>
    store.execute(
      setBonePhysics(
        store.getState().doc,
        layer.id,
        bone.id,
        patch === null
          ? null
          : // Kapatılan dinamikler (undefined) kayıttan çıkar.
            (Object.fromEntries(
              Object.entries({ ...(physics ?? DEFAULT_PHYSICS), ...patch }).filter(
                ([, v]) => v !== undefined,
              ),
            ) as unknown as BonePhysics),
      ),
      tx,
    );
  /** Ayarı yüzde alan olarak; `apply` yeni değeri (0–1) ayarlara yazar. */
  const percent = (
    label: string,
    value: number,
    min: number,
    title: string,
    apply: (value: number, tx?: string) => void,
  ) => (
    <div className="prop-row physics-sub" title={title}>
      <span className="prop-label">{label}</span>
      <NumberField
        className="axis-field"
        label="%"
        value={Math.round(value * 100)}
        min={min}
        max={100}
        onCommit={(v, tx) => apply(v / 100, tx)}
      />
    </div>
  );
  const springFields = (key: "position" | "scale") => {
    const spring = physics?.[key];
    if (!spring) return null;
    return (
      <>
        {percent(
          t("Stiffness"),
          spring.stiffness,
          1,
          t("How hard the spring pulls back: low values lag and wobble more"),
          (stiffness, tx) => set({ [key]: { ...spring, stiffness } }, tx),
        )}
        {percent(
          t("Damping"),
          spring.damping,
          0,
          t("How fast the wobbling dies down: 0 keeps wobbling for a long time"),
          (damping, tx) => set({ [key]: { ...spring, damping } }, tx),
        )}
      </>
    );
  };
  const swing = physics !== undefined && !pin && physics.angle !== false;
  return (
    <>
      <label
        className="check-row"
        title={t(
          "Physics: parts of the bone follow the motion like a weight on a spring (hair, a tail, ears, cheeks). It starts at rest on frame 0.",
        )}
      >
        <input
          type="checkbox"
          checked={physics !== undefined}
          onChange={(e) =>
            set(!e.target.checked ? null : pin ? { angle: false, position: DEFAULT_SPRING } : {})
          }
        />
        {t("Physics")}
      </label>
      {physics && !pin && (
        <label
          className="check-row physics-sub"
          title={t("The tip swings behind the motion: the bone turns")}
        >
          <input
            type="checkbox"
            checked={physics.angle !== false}
            onChange={(e) => set({ angle: e.target.checked ? undefined : false })}
          />
          {t("Swing")}
        </label>
      )}
      {swing &&
        percent(
          t("Stiffness"),
          physics.stiffness,
          1,
          t(
            "How hard the spring pulls the tip back where the animation wants it: low values swing loosely and lag more",
          ),
          (stiffness, tx) => set({ stiffness }, tx),
        )}
      {swing &&
        percent(
          t("Damping"),
          physics.damping,
          0,
          t("How fast the swinging dies down: 0 keeps swinging for a long time"),
          (damping, tx) => set({ damping }, tx),
        )}
      {swing &&
        percent(
          t("Gravity"),
          physics.gravity,
          -100,
          t("Pulls the tip down (negative: up), like a heavy ponytail"),
          (gravity, tx) => set({ gravity }, tx),
        )}
      {physics && (
        <label
          className="check-row physics-sub"
          title={t(
            "The bone's start lags behind the motion and springs back, like a cheek or a belly. Works on pin bones too.",
          )}
        >
          <input
            type="checkbox"
            checked={physics.position !== undefined}
            onChange={(e) => set({ position: e.target.checked ? DEFAULT_SPRING : undefined })}
          />
          {t("Position")}
        </label>
      )}
      {springFields("position")}
      {physics && !pin && (
        <label
          className="check-row physics-sub"
          title={t(
            "The bone stretches when its tip is pulled and squashes when it is pushed, then springs back, like jelly",
          )}
        >
          <input
            type="checkbox"
            checked={physics.scale !== undefined}
            onChange={(e) => set({ scale: e.target.checked ? DEFAULT_STRETCH : undefined })}
          />
          {t("Scale")}
        </label>
      )}
      {!pin && springFields("scale")}
      {physics && (
        <button
          type="button"
          className="wide"
          title={t(
            "Write the motion as keys on every frame of this bone (angle, position, scale) and turn its physics off, so you can adjust it by hand",
          )}
          onClick={() => store.execute(bakeBonePhysics(store.getState().doc, layer.id, [bone.id]))}
        >
          {t("Bake physics to keys")}
        </button>
      )}
      {physics && doc.meta.duration > 600 && (
        <p className="hint">
          {t("Long animations take a moment to simulate when the bone changes.")}
        </p>
      )}
    </>
  );
}

/**
 * Dönüşüm kısıtı (v2.15): kemik hedef kemiğin açısını, konumunu ve ölçeğini oranlarla kopyalar.
 * Hedef seçilince kaydırmalar dinlenme duruşundan alınır; kemik yerinden oynamaz.
 */
function TransformFields({
  layer,
  bone,
  constraints,
  setConstraints,
  replace,
}: {
  layer: BoneLayer;
  bone: Bone;
  constraints: BoneConstraints;
  setConstraints: (patch: Partial<BoneConstraints>, label?: string, tx?: string) => void;
  replace: (next: BoneConstraints, label: string) => void;
}) {
  const transform = constraints.transform;
  const set = (patch: Partial<TransformConstraint>, tx?: string) =>
    transform &&
    setConstraints({ transform: { ...transform, ...patch } }, "Copy bone transform", tx);
  const percent = (key: "rotate" | "translate" | "scale", label: string, title: string) =>
    transform && (
      <div className="prop-row" title={title}>
        <span className="prop-label">{label}</span>
        <NumberField
          className="axis-field"
          label="%"
          value={Math.round(transform[key] * 100)}
          min={0}
          max={100}
          onCommit={(value, tx) => set({ [key]: value / 100 }, tx)}
        />
      </div>
    );
  return (
    <>
      <div
        className="prop-row"
        title={t(
          "Copy transform: this bone takes the angle, place and size of the chosen bone (a sword in a hand, two characters holding hands). It keeps its distance from it as it is now.",
        )}
      >
        <span className="prop-label">{t("Copy from")}</span>
        <select
          className="prop-wide"
          aria-label={t("Copy transform from bone")}
          value={transform?.boneId ?? ""}
          onChange={(e) => {
            const targetId = e.target.value;
            if (!targetId) {
              const { transform: removed, ...rest } = constraints;
              void removed;
              replace(rest, "Stop copying transform");
              return;
            }
            setConstraints(
              {
                transform: {
                  boneId: targetId,
                  rotate: transform?.rotate ?? 1,
                  translate: transform?.translate ?? 1,
                  scale: transform?.scale ?? 1,
                  ...restTransformOffsets(layer.bones, bone.id, targetId),
                },
              },
              "Copy bone transform",
            );
          }}
        >
          <option value="">{t("None")}</option>
          {layer.bones
            .filter((b) => canTransformBone(layer.bones, bone.id, b.id))
            .map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
        </select>
      </div>
      {percent(
        "rotate",
        t("Rotate"),
        t("How much of the target's angle the bone takes (0: none, 100: all)"),
      )}
      {percent("translate", t("Move"), t("How much of the target's position the bone takes"))}
      {percent("scale", t("Scale"), t("How much of the target's size the bone takes"))}
      {transform && (
        <div
          className="prop-row"
          title={t("Offset from the target, in the target bone's own direction")}
        >
          <span className="prop-label">{t("Offset")}</span>
          <NumberField
            className="axis-field"
            label="X"
            value={round(transform.offsetX)}
            min={-100000}
            max={100000}
            onCommit={(offsetX, tx) => set({ offsetX }, tx)}
          />
          <NumberField
            className="axis-field"
            label="Y"
            value={round(transform.offsetY)}
            min={-100000}
            max={100000}
            onCommit={(offsetY, tx) => set({ offsetY }, tx)}
          />
        </div>
      )}
      {transform && (
        <div className="prop-row">
          <span className="prop-label" />
          <NumberField
            className="axis-field"
            label="°"
            value={round(transform.offsetAngle)}
            min={-36000}
            max={36000}
            onCommit={(offsetAngle, tx) => set({ offsetAngle }, tx)}
          />
          <NumberField
            className="axis-field"
            label="×"
            value={round(transform.offsetScale)}
            min={0.01}
            max={100}
            onCommit={(offsetScale, tx) => set({ offsetScale }, tx)}
          />
        </div>
      )}
      {transform && (
        <div className="prop-row">
          <span className="prop-label" />
          <button
            type="button"
            title={t("Put the bone right on the target bone (no offset)")}
            onClick={() => set({ offsetX: 0, offsetY: 0, offsetAngle: 0, offsetScale: 1 })}
          >
            {t("Snap to target")}
          </button>
          <button
            type="button"
            title={t("Keep the distance and angle the bone has from the target in the setup pose")}
            onClick={() => set(restTransformOffsets(layer.bones, bone.id, transform.boneId))}
          >
            {t("Keep setup offset")}
          </button>
        </div>
      )}
    </>
  );
}

/**
 * Yol kısıtı (v2.15): kemik ve üst kemikleri bir vektör şeklin yolu boyunca dizilir. Konum
 * canlandırılır (otomatik anahtar, kemiğin `path` kanalı).
 */
function PathFields({
  doc,
  store,
  layer,
  bone,
  constraints,
  frame,
  interpolation,
  setConstraints,
  replace,
}: {
  doc: KareDocument;
  store: DocumentStore;
  layer: BoneLayer;
  bone: Bone;
  constraints: BoneConstraints;
  frame: number;
  interpolation: string;
  setConstraints: (patch: Partial<BoneConstraints>, label?: string, tx?: string) => void;
  replace: (next: BoneConstraints, label: string) => void;
}) {
  const path = constraints.path;
  const choices = flattenLayers(doc.layers).flatMap(({ layer: l }) =>
    l.type === "vector"
      ? l.shapes.map((shape, i) => ({
          value: `${l.id}/${shape.id}`,
          label: `${l.name} · shape ${i + 1}`,
          layerId: l.id,
          shapeId: shape.id,
        }))
      : [],
  );
  const channel = getChannel(doc.animation, { kind: "bone", boneId: bone.id, property: "path" });
  const position =
    channel && channel.keys.length > 0
      ? (channelValue(channel as Channel<number>, frame) ?? path?.position ?? 0)
      : (path?.position ?? 0);
  const mark = channel ? (channel.keys.some((k) => k.frame === frame) ? "◆" : "◇") : "";
  const set = (patch: Partial<PathConstraint>, tx?: string) =>
    path && setConstraints({ path: { ...path, ...patch } }, "Follow path", tx);
  return (
    <>
      <div
        className="prop-row"
        title={t(
          "Follow path: this bone and its parents line up along the line of a shape, the top one first (a snake, a rope, a tail). Draw the path on a vector layer.",
        )}
      >
        <span className="prop-label">{t("Path")}</span>
        <select
          className="prop-wide"
          aria-label={t("Bone path")}
          value={path ? `${path.layerId}/${path.shapeId}` : ""}
          onChange={(e) => {
            const choice = choices.find((c) => c.value === e.target.value);
            if (!choice) {
              const { path: removed, ...rest } = constraints;
              void removed;
              replace(rest, "Stop following path");
              return;
            }
            setConstraints(
              {
                path: {
                  layerId: choice.layerId,
                  shapeId: choice.shapeId,
                  chain: path?.chain ?? Math.max(1, boneDepth(layer.bones, bone.id)),
                  position: path?.position ?? 0,
                  rotate: path?.rotate ?? 1,
                },
              },
              "Follow path",
            );
          }}
        >
          <option value="">{t("None")}</option>
          {path && !choices.some((c) => c.value === `${path.layerId}/${path.shapeId}`) && (
            <option value={`${path.layerId}/${path.shapeId}`}>{t("(missing path)")}</option>
          )}
          {choices.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      {choices.length === 0 && !path && (
        <p className="hint">{t("Draw the path as a shape on a vector layer first.")}</p>
      )}
      {path && (
        <div
          className="prop-row"
          title={t("How many bones line up on the path, counting this one")}
        >
          <span className="prop-label" />
          <NumberField
            className="axis-field"
            label={t("Bones")}
            value={path.chain}
            min={1}
            max={50}
            onCommit={(chain, tx) => set({ chain: Math.round(chain) }, tx)}
          />
        </div>
      )}
      {path && (
        <div
          className="prop-row"
          title={t(
            "Where the chain starts on the path, as a share of its length. Animate it to move the chain along the path; on a closed path it goes round.",
          )}
        >
          <span className="prop-label">Position {mark}</span>
          <NumberField
            className="axis-field"
            label="%"
            value={Math.round(position * 1000) / 10}
            min={-10000}
            max={10000}
            onCommit={(value, tx) =>
              store.execute(
                setBonePathPosition(
                  store.getState().doc,
                  layer.id,
                  bone.id,
                  value / 100,
                  frame,
                  interpolation,
                ),
                tx,
              )
            }
          />
        </div>
      )}
      {path && (
        <div
          className="prop-row"
          title={t(
            "How much the bones turn to follow the direction of the path (0: they only move)",
          )}
        >
          <span className="prop-label">{t("Rotate")}</span>
          <NumberField
            className="axis-field"
            label="%"
            value={Math.round(path.rotate * 100)}
            min={0}
            max={100}
            onCommit={(value, tx) => set({ rotate: value / 100 }, tx)}
          />
        </div>
      )}
    </>
  );
}

/** Kemiğin kökten derinliği (kök 1). */
function boneDepth(bones: readonly Bone[], id: Id): number {
  const byId = new Map(bones.map((b) => [b.id, b]));
  let depth = 0;
  let current = byId.get(id);
  while (current && depth < bones.length) {
    depth++;
    current = current.parentId === null ? undefined : byId.get(current.parentId);
  }
  return depth;
}
