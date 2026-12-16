import {
  clipEnd,
  findAction,
  updateClip,
  type DocumentStore,
  type Id,
  type KareDocument,
} from "@kare/core";
import { useState } from "react";
import { t } from "../i18n";
import { clipMenu } from "../menus/timelineMenu";
import { useMenu } from "./MenuHost";

interface ClipTrackProps {
  doc: KareDocument;
  store: DocumentStore;
  frameWidth: number;
  selectedId: Id | null;
  onSelect: (id: Id | null) => void;
  onFrame: (frame: number) => void;
}

/**
 * Aksiyon klipleri satırı: her klip başlangıcından bitişine bir çubuk. Tıkla: seç ve başına
 * git; sürükle: taşı (bırakınca tek undo adımı).
 */
export function ClipTrack({
  doc,
  store,
  frameWidth,
  selectedId,
  onSelect,
  onFrame,
}: ClipTrackProps) {
  const menu = useMenu();
  const [drag, setDrag] = useState<{ id: Id; delta: number } | null>(null);

  return (
    <div className="track clip-track" onPointerDown={() => onSelect(null)}>
      {(doc.clips ?? []).map((clip) => {
        const action = findAction(doc, clip.actionId);
        if (!action) return null;
        const delta = drag?.id === clip.id ? drag.delta : 0;
        const start = Math.max(0, clip.start + delta);
        const end = clipEnd({ ...clip, start }, action.duration);
        const repeat = clip.repeat > 1 ? ` ×${clip.repeat}` : "";
        const speed = clip.speed !== 1 ? ` · ${Math.round(clip.speed * 100)}%` : "";
        return (
          <span
            key={clip.id}
            className={`clip-bar ${clip.id === selectedId ? "selected" : ""}`}
            style={{ left: start * frameWidth, width: Math.max(4, (end - start) * frameWidth) }}
            title={t("{name}: frames {start}–{end}{extra}. Drag to move, Delete removes it.", {
              name: action.name,
              start,
              end: Math.round(end),
              extra: `${repeat}${speed}`,
            })}
            onContextMenu={(e) => {
              onSelect(clip.id);
              menu.open(e, action.name, (env) => clipMenu(env, clip));
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button !== 0) return;
              onSelect(clip.id);
              onFrame(clip.start);
              const target = e.currentTarget;
              target.setPointerCapture(e.pointerId);
              const startX = e.clientX;
              const shift = (ev: PointerEvent) => Math.round((ev.clientX - startX) / frameWidth);
              const move = (ev: PointerEvent) => setDrag({ id: clip.id, delta: shift(ev) });
              const up = (ev: PointerEvent) => {
                target.removeEventListener("pointermove", move);
                target.removeEventListener("pointerup", up);
                setDrag(null);
                const next = Math.max(0, clip.start + shift(ev));
                if (next === clip.start) return;
                store.execute(updateClip(store.getState().doc, clip.id, { start: next }));
                onFrame(next);
              };
              target.addEventListener("pointermove", move);
              target.addEventListener("pointerup", up);
            }}
          >
            {action.name}
            {repeat}
          </span>
        );
      })}
    </div>
  );
}
