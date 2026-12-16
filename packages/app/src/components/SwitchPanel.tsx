import { largeFileMessage } from "../fileLimits";
import {
  allBonesWithLayer,
  deleteLayer,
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
import { useMenu } from "./MenuHost";
import { NumberField } from "./NumberField";

import { t } from "../i18n";
import { holdMenu } from "../menus/drawingMenu";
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
  const menu = useMenu();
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
        ? t("No mouth layer matches. Name the layers AI, E, O, U, etc, FV, L, MBP, WQ and rest.")
        : t("Keyed {n} mouth changes from {source}.", { n: count, source }) +
            (missing.length > 0
              ? ` ${t("No layer for {names}: similar mouths were used.", { names: missing.join(", ") })}`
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
    report(
      count,
      missing,
      track && levels ? t("the text and {name}", { name: track.name }) : t("the text"),
    );
    if (count > 0) setSpeech(null);
  };

  /** Papagayo / Moho (.dat) ya da Rhubarb (.tsv, .json) dosyası; sesin başından itibaren. */
  const importFile = async (file: File) => {
    const large = largeFileMessage(file);
    if (large) {
      setLipSync(large);
      return;
    }
    const parsed = parseLipSyncFile(await file.text(), doc.meta.fps);
    if (!parsed) {
      setLipSync(
        t("Couldn't read {file}: not a Moho, Papagayo or Rhubarb lip-sync file.", {
          file: file.name,
        }),
      );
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
      setLipSync(t("Couldn't read {file}.", { file: track.name }));
      return;
    }
    const current = store.getState().doc;
    const { command, count } = keySwitchFromLevels(current, layer.id, levels, track.startFrame);
    if (count > 0) store.execute(command);
    setLipSync(
      count > 0
        ? t("Keyed {n} mouth changes from {source}.", { n: count, source: track.name })
        : t("The audio is silent."),
    );
  };

  /** İşaretçi etiketleriyle aynı adlı alt katmanları o karelere anahtarla. */
  const keyFromMarkers = () => {
    const { command, count } = keySwitchFromMarkers(doc, layer.id);
    if (count > 0) store.execute(command);
    setLipSync(
      count > 0
        ? count === 1
          ? t("Keyed {n} marker.", { n: count })
          : t("Keyed {n} markers.", { n: count })
        : t("No marker label matches a layer name in this switch."),
    );
  };

  return (
    <PanelSection id="switch" title={t("Switch · {name}", { name: layer.name })}>
      {children.length === 0 ? (
        <p className="hint">
          {t(
            "Add drawings with New drawing below, or drag layers into this switch layer. One of them is shown at a time.",
          )}
        </p>
      ) : (
        <ul className="layer-list switch-list" aria-label={t("Switch layers")}>
          {children.map((child) => (
            <li
              key={child.id}
              className={`layer-row ${child.id === visible ? "active" : ""}`}
              aria-selected={child.id === visible}
              title={
                skinOwner
                  ? t("Show this layer in the skin {name}", { name: skinOwner.skin.name })
                  : driver
                    ? t(
                        "This switch follows its bone; turn the bone (or its dial) to change layers",
                      )
                    : t("Show this layer from the current frame on")
              }
              onClick={() => pick(child.id)}
              onDoubleClick={() => editor.setActiveLayer(child.id)}
              onContextMenu={(e) =>
                menu.open(e, child.name, (env) => [
                  (skinOwner !== null || !driver) &&
                    child.id !== visible && {
                      label: skinOwner ? t("Show in this skin") : t("Show from this frame on"),
                      onSelect: () => pick(child.id),
                    },
                  {
                    label: t("Edit this drawing"),
                    title: t("Makes it the active layer (double-click)"),
                    onSelect: () => editor.setActiveLayer(child.id),
                  },
                  child.id === visible && holdMenu(env, layer.id),
                  "separator",
                  { label: t("New drawing"), onSelect: () => onAddDrawing(false) },
                  child.id === visible && {
                    label: t("Duplicate drawing"),
                    title: t("A copy on the current frame, to change it a little"),
                    onSelect: () => onAddDrawing(true),
                  },
                  "separator",
                  {
                    label: t("Delete"),
                    onSelect: () => store.execute(deleteLayer(store.getState().doc, child.id)),
                  },
                ])
              }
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
            {t(
              "Controlled by the skin {skin} of {layer}: clicking a layer changes the skin, and this switch's keys are not used.",
              { skin: skinOwner.skin.name, layer: skinOwner.layer.name },
            )}
          </p>
          <button
            type="button"
            className="wide"
            title={t("Let this switch follow its own keys again in every skin")}
            onClick={() => store.execute(removeSwitchFromSkins(doc, skinOwner.layer.id, layer.id))}
          >
            {t("Remove from skins")}
          </button>
        </div>
      )}
      {skinHolder && visible !== null && (
        <button
          type="button"
          className="wide"
          title={t(
            "Let the skins of {name} choose this switch's drawing (each skin starts with the one shown now)",
            { name: skinHolder.name },
          )}
          onClick={() => store.execute(addSwitchToSkins(doc, skinHolder.id, layer.id, visible))}
        >
          {t("Add to skins")}
        </button>
      )}
      <label
        className="prop-row"
        title={t(
          "Let a bone choose the layer: turning it from the first angle to the second goes through the layers from top to bottom (it also gets a dial)",
        )}
      >
        <span className="prop-label">{t("Driven by")}</span>
        <select
          className="prop-wide"
          aria-label={t("Switch driven by bone")}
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
          <option value="">{t("None (keys)")}</option>
          {bones.map(({ layer: owner, bone }) => (
            <option key={bone.id} value={bone.id}>
              {owner.name} · {bone.name}
            </option>
          ))}
        </select>
      </label>
      {driver && (
        <div
          className="prop-row"
          title={t("The bone angle range that goes through all the layers")}
        >
          <span className="prop-label">{t("Angle")}</span>
          <NumberField
            className="axis-field"
            label={t("From°")}
            value={driver.from}
            min={-36000}
            max={36000}
            onCommit={(from, tx) => setDriver({ from }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("To°")}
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
          title={t("Add an empty drawing shown from this frame on (Shift+N)")}
          onClick={() => onAddDrawing(false)}
        >
          {t("New drawing")}
        </button>
        <button
          type="button"
          disabled={visible === null}
          title={t(
            "Copy the drawing shown at this frame and show the copy from here on (Alt+Shift+N)",
          )}
          onClick={() => onAddDrawing(true)}
        >
          {t("Duplicate drawing")}
        </button>
      </div>
      <p className="hint">
        {driver
          ? t("Driven by a bone: turn it to change layers. Double-click: edit that drawing.")
          : t("Click: show from this frame. Double-click: edit that drawing.")}
      </p>
      <button
        type="button"
        className="wide"
        disabled={doc.markers.length === 0}
        title={t(
          "Lip-sync: at each marker whose label matches a layer name here (e.g. AI, O, MBP), show that layer",
        )}
        onClick={keyFromMarkers}
      >
        {t("Key from markers")}
      </button>
      {doc.audio.length > 0 && (
        <div className="lip-sync-audio">
          {doc.audio.length > 1 && (
            <select
              aria-label={t("Audio for lip-sync")}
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
            title={t(
              "Automatic lip-sync by loudness: quiet = the bottom layer (closed mouth), louder = layers further up (more open). Replaces this switch's keys while the audio plays.",
            )}
            onClick={() => void keyFromAudio()}
          >
            {t("Lip-sync from audio")}
          </button>
        </div>
      )}
      <div className="button-grid">
        <button
          type="button"
          disabled={layer.children.length < 2}
          title={t(
            "Phoneme lip-sync: type what is said (English); the words are spread over the spoken part of the audio and turned into mouth shapes",
          )}
          onClick={() => setSpeech(speech === null ? "" : null)}
        >
          {t("From text…")}
        </button>
        <button
          type="button"
          disabled={layer.children.length < 2}
          title={t(
            "Import timed mouth shapes made with Papagayo or Moho (.dat) or Rhubarb Lip Sync (.tsv, .json); they start where the audio starts",
          )}
          onClick={() => fileInput.current?.click()}
        >
          {t("Import file…")}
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
            aria-label={t("Spoken text")}
            rows={3}
            placeholder={t("Type the words that are said, e.g. Hello, how are you?")}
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
            {track
              ? t("Lip-sync with {name}", { name: track.name })
              : t("Lip-sync from this frame")}
          </button>
        </div>
      )}
      {lipSync && <p className="hint">{lipSync}</p>}
      {doc.audio.length > 0 && (
        <p className="hint">
          {t(
            "Lip-sync from audio uses loudness: put the closed mouth at the bottom and more open shapes above it.",
          )}
        </p>
      )}
    </PanelSection>
  );
}
