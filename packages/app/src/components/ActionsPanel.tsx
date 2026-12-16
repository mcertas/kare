import {
  addAction,
  addClip,
  createClip,
  createId,
  insertActionCopy,
  allBonesWithLayer,
  createAction,
  deleteAction,
  findAction,
  findLayer,
  rigOf,
  updateAction,
  type ActionDriver,
  type DocumentStore,
  type Id,
  type KareDocument,
} from "@kare/core";
import type { Editor, EditorState } from "@kare/tools";
import { useState } from "react";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";
import { useMenu } from "./MenuHost";
import { Icon } from "./Icon";

import { t } from "../i18n";
interface ActionsPanelProps {
  /** Asıl doküman ve depo: aksiyon listesi ana animasyona değil dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  editorState: EditorState;
}

/** Yeni aksiyonun sürücü açı aralığı: kemiğin şimdiki açısından bu kadar ileri. */
const DEFAULT_DRIVER_RANGE = 90;

export const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Aksiyonlar (smart bone pozları): listele, oluştur, düzenlemeye gir/çık, adını, uzunluğunu ve
 * onu süren kemiği (smart bone) ve açı aralığını ayarla.
 */
export function ActionsPanel({ doc, store, editor, editorState }: ActionsPanelProps) {
  const menu = useMenu();
  const [selectedId, setSelectedId] = useState<Id | null>(null);
  const [renaming, setRenaming] = useState<Id | null>(null);
  const editingId = editorState.actionId;
  const shownId = findAction(doc, selectedId ?? "") ? selectedId : editingId;
  const shown = shownId === null ? undefined : findAction(doc, shownId);
  const bones = allBonesWithLayer(doc);

  /** Etkin iskeletteki seçili kemik (yeni aksiyonun sürücüsü olur). */
  const selectedBone = () => {
    const { activeLayerId, selectedBoneId } = editorState;
    if (activeLayerId === null || selectedBoneId === null) return null;
    const layer = findLayer(doc, activeLayerId);
    const skeleton = layer?.type === "bone" ? layer : rigOf(doc, activeLayerId);
    return skeleton?.bones.find((b) => b.id === selectedBoneId) ?? null;
  };

  const createNew = () => {
    const bone = selectedBone();
    let driver: ActionDriver | null = null;
    if (bone) {
      // Kemiğin bu karedeki kendi açısından başlar; Dials'ta çevrilince aksiyon oynar.
      const resolved = editor
        .getScene()
        .layers.flatMap((l) => (l.kind === "bone" ? l.bones : []))
        .find((b) => b.id === bone.id);
      const from = round(resolved?.ownValues.angle ?? bone.angle);
      driver = { boneId: bone.id, from, to: from + DEFAULT_DRIVER_RANGE };
    }
    const action = createAction(`Action ${doc.actions.length + 1}`, driver);
    store.execute(addAction(doc, action));
    setSelectedId(action.id);
    editor.setEditingAction(action.id);
  };

  const rename = (id: Id, name: string) => {
    setRenaming(null);
    const trimmed = name.trim();
    const action = findAction(doc, id);
    if (action && trimmed && trimmed !== action.name) {
      store.execute(updateAction(doc, id, { name: trimmed }, "Rename action"));
    }
  };

  const setDriver = (patch: Partial<ActionDriver>, transaction?: string) => {
    if (!shown?.driver) return;
    store.execute(
      updateAction(doc, shown.id, { driver: { ...shown.driver, ...patch } }, "Set smart bone"),
      transaction,
    );
  };

  const boneName = (id: Id) => bones.find((b) => b.bone.id === id)?.bone.name ?? t("missing bone");

  return (
    <PanelSection id="actions" title={t("Actions")} className="actions-panel">
      {doc.actions.length > 0 && (
        <ul className="layer-list action-list" aria-label={t("Actions")}>
          {doc.actions.map((action) => (
            <li
              key={action.id}
              className={`layer-row ${action.id === shownId ? "active" : ""} ${
                action.id === editingId ? "editing" : ""
              }`}
              aria-selected={action.id === shownId}
              onClick={() => setSelectedId(action.id)}
              onContextMenu={(e) => {
                setSelectedId(action.id);
                menu.open(e, action.name, () => [
                  {
                    label: action.id === editingId ? t("Done editing") : t("Edit action"),
                    onSelect: () =>
                      editor.setEditingAction(action.id === editingId ? null : action.id),
                  },
                  { label: t("Rename"), onSelect: () => setRenaming(action.id) },
                  {
                    label: t("Duplicate"),
                    title: t("A copy without a smart bone, so that the two don't play together"),
                    onSelect: () =>
                      store.execute(
                        addAction(store.getState().doc, {
                          ...action,
                          id: createId("act"),
                          name: `${action.name} copy`,
                          driver: null,
                        }),
                      ),
                  },
                  "separator",
                  editingId === null && {
                    label: t("Insert clip"),
                    title: t("On the timeline at the current frame; follows later changes"),
                    onSelect: () =>
                      store.execute(
                        addClip(store.getState().doc, createClip(action.id, editorState.frame)),
                      ),
                  },
                  editingId === null && {
                    label: t("Insert copy"),
                    title: t("Its keys, copied into the animation at the current frame"),
                    onSelect: () =>
                      store.execute(
                        insertActionCopy(store.getState().doc, action.id, editorState.frame),
                      ),
                  },
                  "separator",
                  {
                    label: t("Delete"),
                    onSelect: () => store.execute(deleteAction(store.getState().doc, action.id)),
                  },
                ]);
              }}
            >
              {renaming === action.id ? (
                <input
                  className="layer-name-input"
                  defaultValue={action.name}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => rename(action.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") setRenaming(null);
                    e.stopPropagation();
                  }}
                />
              ) : (
                <span className="layer-name" onDoubleClick={() => setRenaming(action.id)}>
                  {action.name}
                  <span className="action-driver">
                    {action.driver
                      ? ` · ${boneName(action.driver.boneId)}`
                      : ` · ${t("no smart bone")}`}
                  </span>
                </span>
              )}
              <button
                type="button"
                className="action-edit"
                aria-pressed={action.id === editingId}
                title={
                  action.id === editingId
                    ? t("Stop editing and go back to the main animation")
                    : t("Edit this action: changes go into the action")
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(action.id);
                  editor.setEditingAction(action.id === editingId ? null : action.id);
                }}
              >
                {action.id === editingId ? t("Done") : t("Edit")}
              </button>
              <button
                type="button"
                className="icon-button"
                title={t("Delete action")}
                aria-label={t("Delete action")}
                onClick={(e) => {
                  e.stopPropagation();
                  store.execute(deleteAction(doc, action.id));
                }}
              >
                <Icon name="trash" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="wide"
        title={t("Make a new action; the selected bone becomes its smart bone")}
        onClick={createNew}
      >
        {t("New action")}
      </button>

      {shown && (
        <>
          <label className="prop-row" title={t("The bone whose angle plays this action")}>
            <span className="prop-label">{t("Smart bone")}</span>
            <select
              className="prop-wide"
              value={shown.driver?.boneId ?? ""}
              onChange={(e) => {
                const id = e.target.value;
                const bone = bones.find((b) => b.bone.id === id)?.bone;
                store.execute(
                  updateAction(
                    doc,
                    shown.id,
                    {
                      driver: bone
                        ? {
                            boneId: bone.id,
                            from: shown.driver?.from ?? round(bone.angle),
                            to: shown.driver?.to ?? round(bone.angle) + DEFAULT_DRIVER_RANGE,
                          }
                        : null,
                    },
                    bone ? "Set smart bone" : "Remove smart bone",
                  ),
                );
              }}
            >
              <option value="">{t("None")}</option>
              {bones.map(({ layer, bone }) => (
                <option key={bone.id} value={bone.id}>
                  {layer.name} · {bone.name}
                </option>
              ))}
            </select>
          </label>
          {shown.driver && (
            <div
              className="prop-row"
              title={t(
                "Turning the smart bone from the first angle to the second plays the action from its frame 0 to its last frame",
              )}
            >
              <span className="prop-label">{t("Angle")}</span>
              <NumberField
                className="axis-field"
                label={t("From°")}
                value={shown.driver.from}
                min={-36000}
                max={36000}
                onCommit={(from, tx) => setDriver({ from }, tx)}
              />
              <NumberField
                className="axis-field"
                label={t("To°")}
                value={shown.driver.to}
                min={-36000}
                max={36000}
                onCommit={(to, tx) => setDriver({ to }, tx)}
              />
            </div>
          )}
          <div className="prop-row" title={t("Last frame of the action")}>
            <span className="prop-label">{t("Length")}</span>
            <NumberField
              className="axis-field"
              label={t("Frames")}
              live={false}
              value={shown.duration}
              min={1}
              max={10000}
              onCommit={(duration) =>
                store.execute(
                  updateAction(doc, shown.id, { duration: Math.round(duration) }, "Action length"),
                )
              }
            />
          </div>
          {editingId === null && (
            <div className="button-grid">
              <button
                type="button"
                title={t(
                  "Place this action on the timeline at the current frame as a clip. The clip plays the action on top of the animation and follows later changes to the action.",
                )}
                onClick={() => store.execute(addClip(doc, createClip(shown.id, editorState.frame)))}
              >
                {t("Insert clip")}
              </button>
              <button
                type="button"
                title={t(
                  "Copy the action's keys into the animation at the current frame. The copied keys are normal keys and don't change when the action changes.",
                )}
                onClick={() => store.execute(insertActionCopy(doc, shown.id, editorState.frame))}
              >
                {t("Insert copy")}
              </button>
            </div>
          )}
        </>
      )}
    </PanelSection>
  );
}
