import {
  activeSwitchChild,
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
  const visible = activeSwitchChild(layer, doc.animation, frame);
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
              title="Show this layer from the current frame on"
              onClick={() => store.execute(setSwitchChild(doc, layer.id, child.id, frame))}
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
      <p className="hint">Click: show from this frame. Double-click: edit that drawing.</p>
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
