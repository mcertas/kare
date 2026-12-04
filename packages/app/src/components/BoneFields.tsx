// Kemik panelinin alt bölümleri (BonePanel.tsx'ten ayrıldı): fizik (salınım, konum, ölçek),
// dönüşüm ve yol izleme alanları.

import {
  type Id,
  type BoneConstraints,
  getChannel,
  bakeBonePhysics,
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
  type Bone,
  type BoneLayer,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";

import { NumberField } from "./NumberField";

import { t } from "../i18n";

/** Gösterilen değerler üç basamağa yuvarlanır. */
export const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Kemik fiziği (v2.13): uç, animasyonun arkasından bir yay gibi sallanır. v2.23: açı sallanması
 * kapatılabilir; konum (başlangıç geride kalır) ve ölçek (kemik uzayıp kısalır) dinamikleri
 * kendi yaylarıyla. Değerler yüzde; Bake her kareye anahtar yazıp fiziği kapatır.
 */
export function PhysicsFields({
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
export function TransformFields({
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
export function PathFields({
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
export function boneDepth(bones: readonly Bone[], id: Id): number {
  const byId = new Map(bones.map((b) => [b.id, b]));
  let depth = 0;
  let current = byId.get(id);
  while (current && depth < bones.length) {
    depth++;
    current = current.parentId === null ? undefined : byId.get(current.parentId);
  }
  return depth;
}
