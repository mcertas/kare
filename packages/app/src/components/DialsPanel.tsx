import {
  createId,
  findBoneOwner,
  flattenLayers,
  setBoneValues,
  type Action,
  type DocumentStore,
  type Id,
  type KareDocument,
  type ResolvedScene,
} from "@kare/core";
import { useRef } from "react";
import { PanelSection } from "./PanelSection";

import { t } from "../i18n";
interface DialsPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  scene: ResolvedScene;
  frame: number;
  interpolation: string;
}

interface Dial {
  readonly boneId: Id;
  readonly layerId: Id;
  readonly name: string;
  readonly min: number;
  readonly max: number;
  readonly actions: readonly Action[];
  /** Kemiğin sürdüğü switch katmanlarının adları. */
  readonly switches: readonly string[];
}

/** Aksiyonları süren kemikler; bir kemik birden çok aksiyonu sürebilir. */
function dialsOf(doc: KareDocument): Dial[] {
  const byBone = new Map<Id, Dial>();
  for (const action of doc.actions) {
    const driver = action.driver;
    const owner = driver && findBoneOwner(doc, driver.boneId);
    if (!driver || !owner) continue;
    const low = Math.min(driver.from, driver.to);
    const high = Math.max(driver.from, driver.to);
    const known = byBone.get(driver.boneId);
    byBone.set(driver.boneId, {
      boneId: driver.boneId,
      layerId: owner.layer.id,
      name: owner.bone.name,
      min: Math.min(known?.min ?? low, low),
      max: Math.max(known?.max ?? high, high),
      actions: [...(known?.actions ?? []), action],
      switches: known?.switches ?? [],
    });
  }
  // Switch katmanlarını süren kemikler de kadran olur.
  for (const { layer } of flattenLayers(doc.layers)) {
    const driver = layer.type === "switch" ? layer.driver : undefined;
    const owner = driver && findBoneOwner(doc, driver.boneId);
    if (!driver || !owner) continue;
    const low = Math.min(driver.from, driver.to);
    const high = Math.max(driver.from, driver.to);
    const known = byBone.get(driver.boneId);
    byBone.set(driver.boneId, {
      boneId: driver.boneId,
      layerId: owner.layer.id,
      name: owner.bone.name,
      min: Math.min(known?.min ?? low, low),
      max: Math.max(known?.max ?? high, high),
      actions: known?.actions ?? [],
      switches: [...(known?.switches ?? []), layer.name],
    });
  }
  return [...byBone.values()];
}

/**
 * Kadranlar: aksiyonları süren kemiklerin (smart bone) açısı kaydırıcıyla, geçerli kareye
 * (otomatik anahtar) yazılır. Kaydırıcı kemiği tuvalde döndürmekle aynıdır.
 */
export function DialsPanel({ doc, store, scene, frame, interpolation }: DialsPanelProps) {
  const transaction = useRef<string | null>(null);
  const dials = dialsOf(doc);
  if (dials.length === 0) return null;
  const ownAngle = (boneId: Id) =>
    scene.layers.flatMap((l) => (l.kind === "bone" ? l.bones : [])).find((b) => b.id === boneId)
      ?.ownValues.angle;

  return (
    <PanelSection id="dials" title={t("Dials")}>
      {dials.map((dial) => {
        const angle = ownAngle(dial.boneId) ?? dial.min;
        return (
          <label
            key={dial.boneId}
            className="dial-row"
            title={t("Turns {name}: {effects}", {
              name: dial.name,
              effects: [
                ...dial.actions.map((a) => t("plays {name}", { name: a.name })),
                ...dial.switches.map((s) => t("switches {name}", { name: s })),
              ].join(", "),
            })}
          >
            <span className="dial-name">
              {dial.name}
              <span className="dial-value">{Math.round(angle)}°</span>
            </span>
            <input
              type="range"
              min={dial.min}
              max={dial.max}
              step={1}
              value={Math.min(dial.max, Math.max(dial.min, angle))}
              aria-label={t("{name} dial", { name: dial.name })}
              onPointerDown={() => {
                transaction.current = createId("tx");
              }}
              onPointerUp={() => {
                transaction.current = null;
              }}
              onChange={(e) =>
                store.execute(
                  setBoneValues(
                    store.getState().doc,
                    dial.layerId,
                    dial.boneId,
                    { angle: Number(e.target.value) },
                    frame,
                    "Turn dial",
                    interpolation,
                  ),
                  transaction.current ?? undefined,
                )
              }
            />
          </label>
        );
      })}
    </PanelSection>
  );
}
