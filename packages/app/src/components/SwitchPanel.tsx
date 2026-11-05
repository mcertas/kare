import {
  allBonesWithLayer,
  setSwitchDriver,
  switchChildAt,
  keySwitchFromLevels,
  keySwitchFromMarkers,
  setSwitchChild,
  type DocumentStore,
  type KareDocument,
  type SwitchLayer,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { useState } from "react";
import { audioEngine } from "../audio/engine";
import { PanelSection } from "./PanelSection";
import { NumberField } from "./NumberField";

interface SwitchPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  layer: SwitchLayer;
  frame: number;
  /** Kare kare: o karede yeni (veya kopya) çizim. */
  onAddDrawing: (copyCurrent: boolean) => void;
}

/**
 * Switch katmanının alt katmanları: bu karede hangisinin görüneceğini seç (otomatik anahtar)
 * ve kare kare çizim için yeni çizim ekle.
 */
export function SwitchPanel({ doc, store, editor, layer, frame, onAddDrawing }: SwitchPanelProps) {
  const visible = switchChildAt(doc, layer, frame);
  const bones = allBonesWithLayer(doc);
  const driver = layer.driver;
  const setDriver = (patch: { from?: number; to?: number }, tx?: string) => {
    if (!driver) return;
    store.execute(setSwitchDriver(store.getState().doc, layer.id, { ...driver, ...patch }), tx);
  };
  const children = [...layer.children].reverse();
  const [lipSync, setLipSync] = useState<string | null>(null);

  const [audioId, setAudioId] = useState<string>("");
  const track = doc.audio.find((t) => t.id === audioId) ?? doc.audio[0];

  /** Otomatik: sesin yüksekliğine göre ağız şekli (alttaki kapalı, üsttekiler daha açık). */
  const keyFromAudio = async () => {
    if (!track) return;
    const levels = await audioEngine.levels(track.src, doc.meta.fps);
    if (!levels) {
      setLipSync(`Couldn't read ${track.name}.`);
      return;
    }
    const current = store.getState().doc;
    const { command, count } = keySwitchFromLevels(current, layer.id, levels, track.startFrame);
    if (count > 0) store.execute(command);
    setLipSync(
      count > 0 ? `Keyed ${count} mouth changes from ${track.name}.` : "The audio is silent.",
    );
  };

  /** İşaretçi etiketleriyle aynı adlı alt katmanları o karelere anahtarla. */
  const keyFromMarkers = () => {
    const { command, count } = keySwitchFromMarkers(doc, layer.id);
    if (count > 0) store.execute(command);
    setLipSync(
      count > 0
        ? `Keyed ${count} ${count === 1 ? "marker" : "markers"}.`
        : "No marker label matches a layer name in this switch.",
    );
  };

  return (
    <PanelSection id="switch" title={`Switch · ${layer.name}`}>
      {children.length === 0 ? (
        <p className="hint">
          Add drawings with New drawing below, or drag layers into this switch layer. One of them is
          shown at a time.
        </p>
      ) : (
        <ul className="layer-list switch-list" aria-label="Switch layers">
          {children.map((child) => (
            <li
              key={child.id}
              className={`layer-row ${child.id === visible ? "active" : ""}`}
              aria-selected={child.id === visible}
              title={
                driver
                  ? "This switch follows its bone; turn the bone (or its dial) to change layers"
                  : "Show this layer from the current frame on"
              }
              onClick={() => {
                if (!driver) store.execute(setSwitchChild(doc, layer.id, child.id, frame));
              }}
              onDoubleClick={() => editor.setActiveLayer(child.id)}
            >
              <span className="switch-mark" aria-hidden="true">
                {child.id === visible ? "●" : "○"}
              </span>
              <span className="layer-name">{child.name}</span>
            </li>
          ))}
        </ul>
      )}
      <label
        className="prop-row"
        title="Let a bone choose the layer: turning it from the first angle to the second goes through the layers from top to bottom (it also gets a dial)"
      >
        <span className="prop-label">Driven by</span>
        <select
          className="prop-wide"
          aria-label="Switch driven by bone"
          value={driver?.boneId ?? ""}
          onChange={(e) => {
            const bone = bones.find((b) => b.bone.id === e.target.value)?.bone;
            const from = Math.round(bone?.angle ?? 0);
            store.execute(
              setSwitchDriver(
                store.getState().doc,
                layer.id,
                bone
                  ? { boneId: bone.id, from: driver?.from ?? from, to: driver?.to ?? from + 90 }
                  : null,
              ),
            );
          }}
        >
          <option value="">None (keys)</option>
          {bones.map(({ layer: owner, bone }) => (
            <option key={bone.id} value={bone.id}>
              {owner.name} · {bone.name}
            </option>
          ))}
        </select>
      </label>
      {driver && (
        <div className="prop-row" title="The bone angle range that goes through all the layers">
          <span className="prop-label">Angle</span>
          <NumberField
            className="axis-field"
            label="From°"
            value={driver.from}
            min={-36000}
            max={36000}
            onCommit={(from, tx) => setDriver({ from }, tx)}
          />
          <NumberField
            className="axis-field"
            label="To°"
            value={driver.to}
            min={-36000}
            max={36000}
            onCommit={(to, tx) => setDriver({ to }, tx)}
          />
        </div>
      )}
      <div className="button-grid">
        <button
          type="button"
          title="Add an empty drawing shown from this frame on (Shift+N)"
          onClick={() => onAddDrawing(false)}
        >
          New drawing
        </button>
        <button
          type="button"
          disabled={visible === null}
          title="Copy the drawing shown at this frame and show the copy from here on (Alt+Shift+N)"
          onClick={() => onAddDrawing(true)}
        >
          Duplicate drawing
        </button>
      </div>
      <p className="hint">
        {driver
          ? "Driven by a bone: turn it to change layers. Double-click: edit that drawing."
          : "Click: show from this frame. Double-click: edit that drawing."}
      </p>
      <button
        type="button"
        className="wide"
        disabled={doc.markers.length === 0}
        title="Lip-sync: at each marker whose label matches a layer name here (e.g. AI, O, MBP), show that layer"
        onClick={keyFromMarkers}
      >
        Key from markers
      </button>
      {doc.audio.length > 0 && (
        <div className="lip-sync-audio">
          {doc.audio.length > 1 && (
            <select
              aria-label="Audio for lip-sync"
              value={track?.id ?? ""}
              onChange={(e) => setAudioId(e.target.value)}
            >
              {doc.audio.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="wide"
            disabled={layer.children.length < 2}
            title="Automatic lip-sync by loudness: quiet = the bottom layer (closed mouth), louder = layers further up (more open). Replaces this switch's keys while the audio plays."
            onClick={() => void keyFromAudio()}
          >
            Lip-sync from audio
          </button>
        </div>
      )}
      {lipSync && <p className="hint">{lipSync}</p>}
      {doc.audio.length > 0 && (
        <p className="hint">
          Lip-sync from audio uses loudness: put the closed mouth at the bottom and more open shapes
          above it.
        </p>
      )}
    </PanelSection>
  );
}
