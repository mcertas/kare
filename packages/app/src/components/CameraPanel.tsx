import {
  evaluateCamera,
  getChannel,
  resetCamera,
  setCameraValues,
  type CameraProperty,
  type CameraValues,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";

import { t } from "../i18n";
interface CameraPanelProps {
  /** Ana doküman: kamera ana animasyona aittir. */
  doc: KareDocument;
  store: DocumentStore;
  /** Ana zaman çizelgesindeki kare. */
  frame: number;
  interpolation: string;
  /** Aksiyon düzenleniyorsa kamera değiştirilemez. */
  editingAction: boolean;
}

const round = (v: number) => Math.round(v * 100) / 100;

/** Sahne kamerasının bu karedeki değerleri; değiştirmek 0 dışındaki karede anahtar yazar. */
export function CameraPanel({ doc, store, frame, interpolation, editingAction }: CameraPanelProps) {
  if (editingAction) {
    return (
      <PanelSection id="camera" title={t("Camera")}>
        <p className="hint warn">
          {t("The camera belongs to the main timeline. Finish editing the action to move it.")}
        </p>
      </PanelSection>
    );
  }
  const camera = evaluateCamera(doc, frame);
  const keyMark = (property: CameraProperty) => {
    const channel = getChannel(doc.animation, { kind: "camera", property });
    if (!channel) return "";
    return channel.keys.some((k) => k.frame === frame) ? "◆" : "◇";
  };
  const set = (values: CameraValues, transaction?: string) =>
    store.execute(
      setCameraValues(store.getState().doc, values, frame, "Move camera", interpolation),
      transaction,
    );

  return (
    <PanelSection id="camera" title={t("Camera")}>
      <div className="prop-row">
        <span className="prop-label">{t("Move")}</span>
        <NumberField
          className="axis-field"
          label={`X${keyMark("x")}`}
          value={round(camera.x)}
          min={-100000}
          max={100000}
          onCommit={(x, tx) => set({ x }, tx)}
        />
        <NumberField
          className="axis-field"
          label={`Y${keyMark("y")}`}
          value={round(camera.y)}
          min={-100000}
          max={100000}
          onCommit={(y, tx) => set({ y }, tx)}
        />
      </div>
      <div className="prop-row">
        <span className="prop-label">{t("Zoom")}</span>
        <NumberField
          className="axis-field"
          label={`%${keyMark("zoom")}`}
          value={round(camera.zoom * 100)}
          min={1}
          max={10000}
          onCommit={(zoom, tx) => set({ zoom: zoom / 100 }, tx)}
        />
        <NumberField
          className="axis-field"
          label={`°${keyMark("rotation")}`}
          value={round(camera.rotation)}
          min={-36000}
          max={36000}
          onCommit={(rotation, tx) => set({ rotation }, tx)}
        />
      </div>
      <button
        type="button"
        className="wide"
        title={t("Remove the camera's keys and show the whole page again")}
        onClick={() => store.execute(resetCamera(store.getState().doc))}
      >
        {t("Reset camera")}
      </button>
    </PanelSection>
  );
}
