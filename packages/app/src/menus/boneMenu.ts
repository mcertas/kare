import {
  baseBoneValues,
  bonesAtFrame,
  canTargetBone,
  resetBones,
  canReparentBone,
  deleteBone,
  evaluateBoneValues,
  findLayer,
  keyedVisible,
  layerKeyFrame,
  savePose,
  setBoneConstraints,
  setBoneParentAt,
  setBonePin,
  setBoneValues,
  setBoneVisibility,
  updateBone,
  type Bone,
  type BoneLayer,
  type BoneValues,
  type Id,
} from "@kare/core";
import { boneStretchReset } from "../boneStretch";
import { t } from "../i18n";
import type { MenuEnv } from "./env";
import type { MaybeItem } from "./menu";

/** Etkin kemik katmanı ve seçili kemiği, anahtarların yazıldığı kareyle. */
function selected(env: MenuEnv): { layer: BoneLayer; bone: Bone; frame: number } | null {
  const { activeLayerId, selectedBoneId, frame, actionId } = env.editor.getState();
  const doc = env.store.getState().doc;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  if (layer?.type !== "bone") return null;
  const bone = layer.bones.find((b) => b.id === selectedBoneId);
  const at = actionId === null ? layerKeyFrame(doc, layer.id, frame) : frame;
  return bone ? { layer, bone, frame: at } : null;
}

/** İskeletin bu karedeki duruşunu poz kitaplığına ekler. */
function saveCurrentPose(env: MenuEnv, layer: BoneLayer) {
  const resolved = env.editor.getScene().layers.find((l) => l.id === layer.id);
  if (resolved?.kind !== "bone") return;
  const bones: Record<Id, BoneValues> = {};
  for (const bone of resolved.bones) bones[bone.id] = bone.ownValues;
  const name = `Pose ${(layer.poses ?? []).length + 1}`;
  env.store.execute(savePose(env.store.getState().doc, layer.id, name, bones).command);
  env.openPanel("poses");
}

/**
 * Seçili kemiğin menüsü: tuvalde ve kemik listesinde aynı. `rename` yalnızca listede verilir
 * (ad orada yerinde düzenlenir).
 */
export function boneMenu(env: MenuEnv, rename?: () => void): MaybeItem[] {
  const found = selected(env);
  if (!found) return [];
  const { layer, bone, frame } = found;
  const { store, editor } = env;
  const { interpolation, actionId } = editor.getState();
  const doc = () => store.getState().doc;
  const parentId =
    bonesAtFrame(layer.bones, doc().animation, frame).find((b) => b.id === bone.id)?.parentId ??
    null;
  const setParent = (id: Id | null) =>
    store.execute(setBoneParentAt(doc(), layer.id, bone.id, id, frame, interpolation));
  const reset = boneStretchReset(editor, doc());
  const now = evaluateBoneValues(doc().animation, bone, frame);
  const rest = baseBoneValues(bone);
  const posed = (Object.keys(rest) as (keyof BoneValues)[]).some(
    (p) => Math.abs(now[p] - rest[p]) > 1e-9,
  );
  const shown = keyedVisible(doc().animation, bone.id, frame);
  const { target, ...withoutTarget } = bone.constraints ?? {};
  const targetBone = target && layer.bones.find((b) => b.id === target.boneId);

  return [
    rename && { label: t("Rename"), onSelect: rename },
    frame > 0 && {
      label: t("Add key"),
      title: t("Keep this bone as it is on this frame"),
      onSelect: () =>
        store.execute(
          setBoneValues(
            doc(),
            layer.id,
            bone.id,
            evaluateBoneValues(doc().animation, bone, frame),
            frame,
            "Add key",
            interpolation,
          ),
        ),
    },
    posed && {
      label: t("Reset bone"),
      title: t("Back to the setup pose on this frame"),
      onSelect: () =>
        store.execute(resetBones(doc(), layer.id, frame, new Set([bone.id]), interpolation)),
    },
    reset && {
      label: t("Reset stretch"),
      title: t("Back to its setup length on this frame"),
      onSelect: () => store.execute(reset),
    },
    "separator",
    {
      label: t("Copy pose"),
      title: t("The whole skeleton as it is on this frame"),
      onSelect: () => {
        const text = env.clipboard.copyPose();
        if (text) env.notify(text);
      },
    },
    env.clipboard.canPastePose() && {
      label: t("Paste pose"),
      onSelect: () => void env.clipboard.pastePose(false),
    },
    env.clipboard.canPastePose() && {
      label: t("Paste mirrored pose"),
      title: t(
        "Left and right swap, for the other step of a walk. Bones pair by name: Left Arm and Right Arm, leg_L and leg_R.",
      ),
      onSelect: () => void env.clipboard.pastePose(true),
    },
    frame > 0 && {
      label: t("Reset whole pose"),
      title: t("Every bone back to the setup pose on this frame"),
      onSelect: () => store.execute(resetBones(doc(), layer.id, frame, undefined, interpolation)),
    },
    {
      label: t("Save pose"),
      title: t("Keep the whole skeleton's pose in the pose library"),
      onSelect: () => saveCurrentPose(env, layer),
    },
    env.action("animation.poses"),
    "separator",
    {
      label: t("Parent"),
      title:
        frame === 0 ? t("The setup parent") : t("From this frame on; the bone stays where it is"),
      items: [
        {
          label: t("None (root)"),
          checked: parentId === null,
          onSelect: () => setParent(null),
        },
        "separator",
        ...layer.bones
          .filter((b) => canReparentBone(layer.bones, bone.id, b.id))
          .map((b) => ({
            label: b.name,
            checked: b.id === parentId,
            onSelect: () => setParent(b.id),
          })),
      ],
    },
    {
      label: t("Use as IK target for"),
      title: t("That bone and its parent turn so that its tip reaches this bone"),
      items: layer.bones
        .filter(
          (b) =>
            b.id !== bone.id &&
            canTargetBone(layer.bones, b.id, bone.id, b.constraints?.target?.chain ?? 2),
        )
        .map((b) => ({
          label: b.name,
          checked: b.constraints?.target?.boneId === bone.id,
          onSelect: () =>
            store.execute(
              setBoneConstraints(
                doc(),
                layer.id,
                b.id,
                {
                  ...b.constraints,
                  target: { chain: 2, ...b.constraints?.target, boneId: bone.id },
                },
                "Set IK target",
              ),
            ),
        })),
    },
    target && {
      label: targetBone
        ? t('Remove IK target "{name}"', { name: targetBone.name })
        : t("Remove IK target"),
      onSelect: () =>
        store.execute(
          setBoneConstraints(doc(), layer.id, bone.id, withoutTarget, "Remove IK target"),
        ),
    },
    {
      label: t("Pin bone"),
      checked: bone.pin === true,
      title: t("A bone without length that moves the points around it"),
      onSelect: () => store.execute(setBonePin(doc(), layer.id, bone.id, !bone.pin)),
    },
    "separator",
    actionId === null && {
      label: shown ? t("Hide its drawing") : t("Show its drawing"),
      title: t("What this bone moves, from this frame on (adds a key)"),
      onSelect: () => store.execute(setBoneVisibility(doc(), layer.id, bone.id, !shown, frame)),
    },
    {
      label: bone.hidden ? t("Show bone") : t("Hide bone"),
      title: t("Only the bone on the canvas, while editing"),
      onSelect: () =>
        store.execute(
          updateBone(
            doc(),
            layer.id,
            bone.id,
            { hidden: !bone.hidden },
            bone.hidden ? "Show bone" : "Hide bone",
          ),
        ),
    },
    "separator",
    {
      label: t("Delete bone"),
      title: t("Its children stay where they are"),
      shortcut: "Delete",
      onSelect: () => {
        store.execute(deleteBone(doc(), layer.id, bone.id));
        editor.setSelectedBone(null);
      },
    },
  ];
}
