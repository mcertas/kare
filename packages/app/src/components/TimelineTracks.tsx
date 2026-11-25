import {
  createId,
  deleteAudioTrack,
  deleteMarker,
  updateAudioTrack,
  updateMarker,
  type AudioTrack,
  type DocumentStore,
  type Id,
  type KareDocument,
  type Marker,
  gameClips,
  type MarkerGame,
} from "@kare/core";
import { useEffect, useRef, useState } from "react";
import { WAVEFORM_SAMPLES_PER_FRAME, type Waveform } from "../audio/useWaveforms";

/**
 * Yatay sürükleyerek kare cinsinden bir değeri değiştirir (işaretçi, ses başlangıcı). Fare hiç
 * kımıldamazsa `onClick` çağrılır. Bir sürükleme tek undo adımıdır.
 */
function frameDragHandler(
  frameWidth: number,
  apply: (start: number, delta: number, transaction: string) => void,
  onClick?: () => void,
) {
  return (e: React.PointerEvent<HTMLElement>, start: number) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const transaction = createId("tx");
    let moved = false;
    const move = (ev: PointerEvent) => {
      const delta = Math.round((ev.clientX - startX) / frameWidth);
      if (delta === 0 && !moved) return;
      moved = true;
      apply(start, delta, transaction);
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      if (!moved) onClick?.();
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };
}

interface MarkerTrackProps {
  doc: KareDocument;
  store: DocumentStore;
  frameWidth: number;
  onSelectFrame: (frame: number) => void;
  onEdit: (id: Id) => void;
}

/** İşaretçiler: bayraklar. Tıkla: o kareye git; sürükle: taşı; çift tıkla: düzenle. */
export function MarkerTrack({ doc, store, frameWidth, onSelectFrame, onEdit }: MarkerTrackProps) {
  return (
    <div className="track marker-track">
      {doc.markers.map((marker) => (
        <MarkerFlag
          key={marker.id}
          marker={marker}
          frameWidth={frameWidth}
          onMove={(frame, transaction) =>
            store.execute(
              updateMarker(store.getState().doc, marker.id, { frame }, "Move marker"),
              transaction,
            )
          }
          onClick={() => onSelectFrame(marker.frame)}
          onEdit={() => onEdit(marker.id)}
        />
      ))}
    </div>
  );
}

function MarkerFlag({
  marker,
  frameWidth,
  onMove,
  onClick,
  onEdit,
}: {
  marker: Marker;
  frameWidth: number;
  onMove: (frame: number, transaction: string) => void;
  onClick: () => void;
  onEdit: () => void;
}) {
  const drag = frameDragHandler(
    frameWidth,
    (start, delta, tx) => onMove(Math.max(0, start + delta), tx),
    onClick,
  );
  // Oyun rolü (v2.14): ▶ klip başlangıcı (↻ döngülü), ⚡ olay.
  const game = marker.game;
  const role =
    game?.kind === "clip" ? (game.loop ? "↻ " : "▶ ") : game?.kind === "event" ? "⚡ " : "";
  const roleText =
    game?.kind === "clip"
      ? `Clip start${game.loop ? " (loops)" : ""}${game.next ? `, then ${game.next}` : ""}`
      : game?.kind === "event"
        ? "Event"
        : "";
  const title = [marker.label || "(no label)", roleText, marker.note].filter(Boolean).join("\n");
  return (
    <button
      type="button"
      className="marker"
      style={{ left: marker.frame * frameWidth }}
      title={`${title}\nFrame ${marker.frame} · drag to move, double-click to edit`}
      onPointerDown={(e) => drag(e, marker.frame)}
      onDoubleClick={onEdit}
    >
      {role}
      {marker.label || "•"}
    </button>
  );
}

interface AudioTrackRowProps {
  store: DocumentStore;
  track: AudioTrack;
  waveform: Waveform | undefined;
  frameWidth: number;
  height: number;
}

/** Ses izinin dalga formu; yatay sürükleyerek başladığı kare değişir. */
export function AudioTrackRow({ store, track, waveform, frameWidth, height }: AudioTrackRowProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const columns = waveform ? waveform.peaks.length / 2 : 0;
  const pixelsPerColumn = frameWidth / WAVEFORM_SAMPLES_PER_FRAME;
  const width = Math.max(frameWidth, Math.round(columns * pixelsPerColumn));

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !waveform) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = getComputedStyle(canvas).color;
    const middle = height / 2;
    for (let i = 0; i < columns; i++) {
      const min = waveform.peaks[i * 2] ?? 0;
      const max = waveform.peaks[i * 2 + 1] ?? 0;
      const top = middle - max * middle;
      ctx.fillRect(
        i * pixelsPerColumn,
        top,
        Math.max(1, pixelsPerColumn - 0.5),
        Math.max(1, (max - min) * middle),
      );
    }
  }, [waveform, width, height, columns, pixelsPerColumn]);

  const drag = frameDragHandler(frameWidth, (start, delta, tx) =>
    store.execute(
      updateAudioTrack(store.getState().doc, track.id, { startFrame: start + delta }, "Move audio"),
      tx,
    ),
  );

  return (
    <div className={`track audio-track ${track.muted ? "muted" : ""}`} style={{ height }}>
      <canvas
        ref={canvasRef}
        className="waveform"
        style={{ left: track.startFrame * frameWidth, width, height }}
        title={`${track.name} · drag to move in time`}
        onPointerDown={(e) => drag(e, track.startFrame)}
      />
      {!waveform && <span className="waveform-loading">Loading {track.name}…</span>}
    </div>
  );
}

/** Ses izinin etiket satırı: ad (tıkla: ayarlar), sessize al, sil. */
export function AudioTrackLabel({
  store,
  track,
  height,
  onEdit,
}: {
  store: DocumentStore;
  track: AudioTrack;
  height: number;
  onEdit: () => void;
}) {
  return (
    <div className="timeline-label audio-label" style={{ height }}>
      <button
        type="button"
        className="audio-name"
        title={`${track.name} · volume ${Math.round(track.volume * 100)}% · click for settings`}
        onClick={onEdit}
      >
        ♪ {track.name}
      </button>
      <button
        type="button"
        className="icon-button"
        aria-pressed={track.muted}
        aria-label={track.muted ? "Unmute" : "Mute"}
        title={track.muted ? "Unmute" : "Mute"}
        onClick={() =>
          store.execute(
            updateAudioTrack(
              store.getState().doc,
              track.id,
              { muted: !track.muted },
              track.muted ? "Unmute audio" : "Mute audio",
            ),
          )
        }
      >
        {track.muted ? "🔇" : "🔊"}
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label="Remove audio"
        title="Remove audio"
        onClick={() => store.execute(deleteAudioTrack(store.getState().doc, track.id))}
      >
        ×
      </button>
    </div>
  );
}

interface MarkerDialogProps {
  doc: KareDocument;
  store: DocumentStore;
  markerId: Id;
  onClose: () => void;
}

/** İşaretçinin etiketi, notu ve karesi; silme. */
export function MarkerDialog({ doc, store, markerId, onClose }: MarkerDialogProps) {
  const marker = doc.markers.find((m) => m.id === markerId);
  const [label, setLabel] = useState(marker?.label ?? "");
  const [note, setNote] = useState(marker?.note ?? "");
  const [frame, setFrame] = useState(String(marker?.frame ?? 0));
  /** Oyun çıktısındaki rolü (v2.14). */
  const [role, setRole] = useState<"none" | "clip" | "event">(marker?.game?.kind ?? "none");
  const [loop, setLoop] = useState(marker?.game?.kind === "clip" ? marker.game.loop : true);
  const [next, setNext] = useState(marker?.game?.kind === "clip" ? (marker.game.next ?? "") : "");
  if (!marker) return null;
  // Geçilecek klip seçenekleri: öteki klip işaretçilerinin adları.
  const otherClips = gameClips(doc)
    .filter((c) => c.from !== marker.frame)
    .map((c) => c.name);

  const save = () => {
    const parsed = Number(frame);
    const game: MarkerGame | null =
      role === "clip"
        ? { kind: "clip", loop, ...(next ? { next } : {}) }
        : role === "event"
          ? { kind: "event" }
          : null;
    const patch = {
      label: label.trim(),
      note,
      // Boş alan 0 sayılmasın: değer yoksa ya da geçersizse işaretçi yerinde kalır.
      frame: frame.trim() !== "" && Number.isFinite(parsed) ? parsed : marker.frame,
      game,
    };
    if (
      patch.label !== marker.label ||
      patch.note !== marker.note ||
      patch.frame !== marker.frame ||
      JSON.stringify(game) !== JSON.stringify(marker.game ?? null)
    ) {
      store.execute(updateMarker(store.getState().doc, marker.id, patch));
    }
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="marker-title"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          e.stopPropagation();
        }}
      >
        <h2 id="marker-title">Marker</h2>
        <label className="field">
          <span>Label</span>
          <input
            className="text-input"
            autoFocus
            value={label}
            placeholder="e.g. AI, O, MBP for lip-sync"
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Frame</span>
          <input
            className="text-input"
            type="number"
            min={0}
            value={frame}
            onChange={(e) => setFrame(e.target.value)}
          />
        </label>
        <label
          className="field"
          title="For the sprite sheet export (games): a clip start begins a named animation that runs to the next clip start; an event (footstep, sound, effect) fires on this frame"
        >
          <span>In games</span>
          <select
            className="text-input"
            value={role}
            onChange={(e) => setRole(e.target.value as "none" | "clip" | "event")}
          >
            <option value="none">Just a marker</option>
            <option value="clip">Clip start (label = clip name)</option>
            <option value="event">Event (label = event name, note = data)</option>
          </select>
        </label>
        {role === "clip" && (
          <>
            <label className="check-row">
              <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
              Loop (walk, idle)
            </label>
            {otherClips.length > 0 && (
              <label className="field" title="The clip a game plays when this one ends">
                <span>Then play</span>
                <select
                  className="text-input"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                >
                  <option value="">—</option>
                  {otherClips.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        <label className="field">
          <span>Note</span>
          <textarea
            className="text-input"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="modal-actions">
          <button
            type="button"
            onClick={() => {
              store.execute(deleteMarker(store.getState().doc, marker.id));
              onClose();
            }}
          >
            Delete
          </button>
          <button type="submit" className="primary">
            Done
          </button>
        </div>
      </form>
    </div>
  );
}

interface AudioDialogProps {
  doc: KareDocument;
  store: DocumentStore;
  trackId: Id;
  onClose: () => void;
}

/** Ses izi ayarları: ad, başlangıç karesi, ses düzeyi, sessize alma, kaldırma. */
export function AudioDialog({ doc, store, trackId, onClose }: AudioDialogProps) {
  const track = doc.audio.find((t) => t.id === trackId);
  // Kaydırıcıyı sürüklerken gelen değişiklikler tek undo adımı olsun.
  const volumeTx = useRef<string | undefined>(undefined);
  if (!track) return null;

  const change = (patch: Parameters<typeof updateAudioTrack>[2], label: string, tx?: string) =>
    store.execute(updateAudioTrack(store.getState().doc, track.id, patch, label), tx);

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="audio-title"
        onKeyDown={(e) => {
          if (e.key === "Escape" || e.key === "Enter") onClose();
          e.stopPropagation();
        }}
      >
        <h2 id="audio-title">Audio</h2>
        <label className="field">
          <span>Name</span>
          <input
            className="text-input"
            defaultValue={track.name}
            onBlur={(e) => {
              const name = e.target.value.trim();
              if (name && name !== track.name) change({ name }, "Rename audio");
            }}
          />
        </label>
        <label className="field">
          <span>Start frame</span>
          <input
            className="text-input"
            type="number"
            min={0}
            defaultValue={track.startFrame}
            onBlur={(e) => {
              const frame = Math.round(Number(e.target.value));
              if (Number.isFinite(frame) && frame !== track.startFrame) {
                change({ startFrame: frame }, "Move audio");
              }
            }}
          />
        </label>
        <div className="field">
          <span>Volume</span>
          <div className="range-field">
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(track.volume * 100)}
              aria-label="Volume"
              onPointerDown={() => (volumeTx.current = createId("tx"))}
              onPointerUp={() => (volumeTx.current = undefined)}
              onChange={(e) =>
                change({ volume: Number(e.target.value) / 100 }, "Audio volume", volumeTx.current)
              }
            />
            <span>{Math.round(track.volume * 100)}%</span>
          </div>
        </div>
        <label className="inline-field">
          <input
            type="checkbox"
            checked={track.muted}
            onChange={(e) =>
              change({ muted: e.target.checked }, e.target.checked ? "Mute audio" : "Unmute audio")
            }
          />
          Mute
        </label>
        <div className="modal-actions">
          <button
            type="button"
            onClick={() => {
              store.execute(deleteAudioTrack(store.getState().doc, track.id));
              onClose();
            }}
          >
            Remove
          </button>
          <button type="button" className="primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
