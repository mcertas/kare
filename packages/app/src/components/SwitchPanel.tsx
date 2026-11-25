import {
  allBonesWithLayer,
  setSwitchDriver,
  switchChildAt,
  keySwitchFromCues,
  keySwitchFromLevels,
  parseLipSyncFile,
  timeTextMouths,
  keySwitchFromMarkers,
  setSwitchChild,
  addSwitchToSkins,
  removeSwitchFromSkins,
  setSkinChoice,
  skinHolderFor,
  skinOwnerFor,
  type DocumentStore,
  type KareDocument,
  type SwitchLayer,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { useRef, useState } from "react";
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
  // Kostüm (v2.12): etkin kostüm bu switch'i seçiyorsa tıklamak kostümü değiştirir.
  const skinOwner = skinOwnerFor(doc, layer.id);
  const skinHolder = skinOwner ? undefined : skinHolderFor(doc, layer.id);
  const pick = (childId: string) => {
    if (skinOwner) {
      store.execute(setSkinChoice(doc, skinOwner.layer.id, skinOwner.skin.id, layer.id, childId));
    } else if (!driver) {
      store.execute(setSwitchChild(doc, layer.id, childId, frame));
    }
  };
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

  const [speech, setSpeech] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const report = (count: number, missing: readonly string[], source: string) =>
    setLipSync(
      count === 0
        ? "No mouth layer matches. Name the layers AI, E, O, U, etc, FV, L, MBP, WQ and rest."
        : `Keyed ${count} mouth changes from ${source}.` +
            (missing.length > 0
              ? ` No layer for ${missing.join(", ")}: similar mouths were used.`
              : ""),
    );

  /** Metinden fonem lip sync: ses varsa konuşulan karelere, yoksa geçerli kareden. */
  const keyFromText = async () => {
    if (!speech?.trim()) return;
    const levels = track ? await audioEngine.levels(track.src, doc.meta.fps) : null;
    const start = track && levels ? track.startFrame : frame;
    const words = speech.trim().split(/\s+/).length;
    const cues = timeTextMouths(speech, levels, levels ? levels.length : words * 10);
    const current = store.getState().doc;
    const { command, count, missing } = keySwitchFromCues(
      current,
      layer.id,
      cues,
      start,
      "Lip-sync from text",
    );
    if (count > 0) store.execute(command);
    report(count, missing, track && levels ? `the text and ${track.name}` : "the text");
    if (count > 0) setSpeech(null);
  };

  /** Papagayo / Moho (.dat) ya da Rhubarb (.tsv, .json) dosyası; sesin başından itibaren. */
  const importFile = async (file: File) => {
    const parsed = parseLipSyncFile(await file.text(), doc.meta.fps);
    if (!parsed) {
      setLipSync(`Couldn't read ${file.name}: not a Moho, Papagayo or Rhubarb lip-sync file.`);
      return;
    }
    const current = store.getState().doc;
    const { command, count, missing } = keySwitchFromCues(
      current,
      layer.id,
      parsed.cues,
      track?.startFrame ?? 0,
      "Import lip-sync",
    );
    if (count > 0) store.execute(command);
    report(count, missing, file.name);
  };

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
                skinOwner
                  ? `Show this layer in the skin ${skinOwner.skin.name}`
                  : driver
                    ? "This switch follows its bone; turn the bone (or its dial) to change layers"
                    : "Show this layer from the current frame on"
              }
              onClick={() => pick(child.id)}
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
      {skinOwner && (
        <div className="skin-note">
          <p className="hint">
            Controlled by the skin <strong>{skinOwner.skin.name}</strong> of {skinOwner.layer.name}:
            clicking a layer changes the skin, and this switch's keys are not used.
          </p>
          <button
            type="button"
            className="wide"
            title="Let this switch follow its own keys again in every skin"
            onClick={() => store.execute(removeSwitchFromSkins(doc, skinOwner.layer.id, layer.id))}
          >
            Remove from skins
          </button>
        </div>
      )}
      {skinHolder && visible !== null && (
        <button
          type="button"
          className="wide"
          title={`Let the skins of ${skinHolder.name} choose this switch's drawing (each skin starts with the one shown now)`}
          onClick={() => store.execute(addSwitchToSkins(doc, skinHolder.id, layer.id, visible))}
        >
          Add to skins
        </button>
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
      <div className="button-grid">
        <button
          type="button"
          disabled={layer.children.length < 2}
          title="Phoneme lip-sync: type what is said (English); the words are spread over the spoken part of the audio and turned into mouth shapes"
          onClick={() => setSpeech(speech === null ? "" : null)}
        >
          From text…
        </button>
        <button
          type="button"
          disabled={layer.children.length < 2}
          title="Import timed mouth shapes made with Papagayo or Moho (.dat) or Rhubarb Lip Sync (.tsv, .json); they start where the audio starts"
          onClick={() => fileInput.current?.click()}
        >
          Import file…
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept=".dat,.txt,.tsv,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void importFile(file);
        }}
      />
      {speech !== null && (
        <div className="lip-sync-text">
          <textarea
            className="text-content"
            aria-label="Spoken text"
            rows={3}
            placeholder="Type the words that are said, e.g. Hello, how are you?"
            value={speech}
            autoFocus
            onKeyDown={(e) => e.stopPropagation()}
            onChange={(e) => setSpeech(e.target.value)}
          />
          <button
            type="button"
            className="wide"
            disabled={!speech.trim()}
            onClick={() => void keyFromText()}
          >
            {track ? `Lip-sync with ${track.name}` : "Lip-sync from this frame"}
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
