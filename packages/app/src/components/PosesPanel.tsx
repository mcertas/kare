import {
  applyPose,
  deletePose,
  mirrorPose,
  writePose,
  renamePose,
  savePose,
  type BoneLayer,
  type BoneValues,
  type DocumentStore,
  type Id,
  type KareDocument,
  type ResolvedBoneLayer,
} from "@kare/core";
import { useState } from "react";
import { Icon } from "./Icon";
import { PanelSection } from "./PanelSection";
import { useMenu } from "./MenuHost";

import { t } from "../i18n";
interface PosesPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: BoneLayer;
  /** Kemik katmanının geçerli karedeki hali (kaydedilecek duruş). */
  resolved: ResolvedBoneLayer | undefined;
  /** Anahtarların yazıldığı kare. */
  frame: number;
  interpolation: string;
}

/**
 * Poz kütüphanesi: kemik katmanının o karedeki duruşunu adıyla kaydet; listeden bir poza
 * tıklayınca duruş geçerli kareye anahtar olarak yazılır.
 */
export function PosesPanel({ doc, store, layer, resolved, frame, interpolation }: PosesPanelProps) {
  const menu = useMenu();
  const [renaming, setRenaming] = useState<Id | null>(null);
  const poses = layer.poses ?? [];

  const save = () => {
    if (!resolved) return;
    const bones: Record<Id, BoneValues> = {};
    for (const bone of resolved.bones) bones[bone.id] = bone.ownValues;
    const { command, poseId } = savePose(doc, layer.id, `Pose ${poses.length + 1}`, bones);
    store.execute(command);
    setRenaming(poseId);
  };

  const rename = (id: Id, name: string) => {
    setRenaming(null);
    const trimmed = name.trim();
    const pose = poses.find((p) => p.id === id);
    if (trimmed && pose && trimmed !== pose.name) {
      store.execute(renamePose(store.getState().doc, layer.id, id, trimmed));
    }
  };

  return (
    <PanelSection id="poses" title={t("Poses")}>
      {poses.length > 0 && (
        <ul className="layer-list pose-list" aria-label={t("Poses")}>
          {poses.map((pose) => (
            <li
              key={pose.id}
              className="layer-row"
              title={t("Click to apply this pose at the current frame (a key is made)")}
              onClick={() =>
                store.execute(
                  applyPose(store.getState().doc, layer.id, pose.id, frame, interpolation),
                )
              }
              onContextMenu={(e) =>
                menu.open(e, pose.name, () => [
                  {
                    label: t("Apply on this frame"),
                    onSelect: () =>
                      store.execute(
                        applyPose(store.getState().doc, layer.id, pose.id, frame, interpolation),
                      ),
                  },
                  {
                    label: t("Apply mirrored"),
                    title: t("Left and right bones swap; they pair by name (Left Arm, Right Arm)"),
                    onSelect: () =>
                      store.execute(
                        writePose(
                          store.getState().doc,
                          layer.id,
                          mirrorPose(layer, pose.bones),
                          frame,
                          "Apply mirrored pose",
                          interpolation,
                        ),
                      ),
                  },
                  "separator",
                  { label: t("Rename"), onSelect: () => setRenaming(pose.id) },
                  {
                    label: t("Delete"),
                    onSelect: () =>
                      store.execute(deletePose(store.getState().doc, layer.id, pose.id)),
                  },
                ])
              }
            >
              {renaming === pose.id ? (
                <input
                  className="layer-name-input"
                  defaultValue={pose.name}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => rename(pose.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") setRenaming(null);
                    e.stopPropagation();
                  }}
                />
              ) : (
                <span
                  className="layer-name"
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setRenaming(pose.id);
                  }}
                >
                  {pose.name}
                </span>
              )}
              <button
                type="button"
                className="icon-button"
                title={t("Delete pose")}
                aria-label={t("Delete pose")}
                onClick={(e) => {
                  e.stopPropagation();
                  store.execute(deletePose(store.getState().doc, layer.id, pose.id));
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
        title={t(
          "Save the bones' pose at this frame under a name; click it later to apply it on any frame",
        )}
        onClick={save}
      >
        {t("Save pose")}
      </button>
    </PanelSection>
  );
}
