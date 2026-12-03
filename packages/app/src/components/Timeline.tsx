import {
  channelKey,
  channelOwners,
  copyKeys,
  deleteClips,
  updateClip,
  createId,
  deleteKeys,
  findLayer,
  getChannel,
  getInterpolation,
  keyLayer,
  layerKeyFrame,
  layerTimeMap,
  layerChannelRefs,
  listInterpolations,
  locateLayer,
  moveKeys,
  pasteKeys,
  scaleKeys,
  setKeysInterpolation,
  setKeysParams,
  updateMeta,
  type BoneValues,
  type ClipboardKey,
  type DocumentStore,
  type Id,
  type KareDocument,
  type KeyRef,
  type LayerTimeMap,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import type { Editor, EditorState } from "@kare/tools";
import { useCallback, useRef, useState } from "react";
import type { Playback } from "../usePlayback";
import type { OnionSettings } from "../onionSettings";
import { OnionMenu } from "./OnionMenu";
import { ContextMenu, type ContextMenuItem } from "./ContextMenu";
import { useWaveforms } from "../audio/useWaveforms";
import { AudioDialog, AudioTrackLabel, AudioTrackRow, MarkerTrack } from "./TimelineTracks";
import { NumberField } from "./NumberField";
import { ClipTrack } from "./ClipTrack";
import { Icon } from "./Icon";
import { isTypingTarget } from "../keyboard";
import { TreeGuides } from "./TreeGuides";
import { usePreference } from "../preferences";
import { cameraRows, rowsFor, timelineTree, type Row } from "./timelineRows";
import { CurveEditor, refId } from "./CurveEditor";
import { curvesFor } from "./curves";
import { useElementHeight } from "../useElementHeight";

import { t, translate } from "../i18n";
const FRAME_WIDTH = 12;
const RULER_HEIGHT = 22;
/** Ses izi satırının yüksekliği (dalga formu). */
const AUDIO_HEIGHT = 40;

/** Kanalın katman zamanı (katman zamanı kaydırılmışsa anahtarlar ana zamanda başka yerde). */
type TimeOf = (ref: KeyRef["channel"]) => LayerTimeMap;

function timeLookup(doc: KareDocument): TimeOf {
  const owners = channelOwners(doc);
  const maps = new Map<string | null, LayerTimeMap>();
  return (ref) => {
    const owner = owners.get(channelKey(ref)) ?? null;
    let map = maps.get(owner);
    if (!map) {
      map = layerTimeMap(doc, owner);
      maps.set(owner, map);
    }
    return map;
  };
}

/** Kesirli ana zaman yerlerini karşılaştırmak için. */
const place = (frame: number) => Math.round(frame * 1000) / 1000;

/** Satırdaki anahtarların ana zamandaki yerleri (sıralı, tekil). */
function rowFrames(doc: KareDocument, row: Row, timeOf: TimeOf): number[] {
  const frames = new Set<number>();
  for (const ref of row.channels) {
    const time = timeOf(ref);
    for (const key of getChannel(doc.animation, ref)?.keys ?? []) {
      frames.add(place(time.toGlobal(key.frame)));
    }
  }
  return [...frames].sort((a, b) => a - b);
}

/** Satırda ana zamanın `frame` yerindeki anahtarlar (kendi karelerinde). */
function rowKeysAt(doc: KareDocument, row: Row, frame: number, timeOf: TimeOf): KeyRef[] {
  return row.channels.flatMap((channel) => {
    const time = timeOf(channel);
    const key = getChannel(doc.animation, channel)?.keys.find(
      (k) => place(time.toGlobal(k.frame)) === frame,
    );
    return key ? [{ channel, frame: key.frame }] : [];
  });
}

/** Eğri görünümünde iz alanının en az yüksekliği (piksel, v2.16). */
const CURVES_MIN_HEIGHT = 180;

interface TimelineProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  editorState: EditorState;
  playback: Playback;
  onion: OnionSettings;
  onOnionChange: (onion: OnionSettings) => void;
  /**
   * Işık masası (v2.22): önceki (-1) ya da sonraki (1) çizime bas-git; bırakınca (uzun
   * basıldıysa) geri dön. `available`: etkin katman kare kare çizim mi.
   */
  flip?: { press(direction: -1 | 1): void; release(): void; available: boolean };
  /**
   * Eğri görünümüne geçerken iz alanı çok alçaksa zaman çizelgesini bu kadar piksel büyütür
   * (v2.16); verilmezse büyütülmez.
   */
  onGrow?: (pixels: number) => void;
  /** İşaretçi düzenleme penceresini aç. */
  onEditMarker: (id: Id) => void;
}

export function Timeline({
  doc,
  store,
  editor,
  editorState,
  playback,
  onion,
  onOnionChange,
  flip,
  onGrow,
  onEditMarker,
}: TimelineProps) {
  const { frame, activeLayerId } = editorState;
  const { fps, duration } = doc.meta;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  // Açık katmanlar tarayıcıda saklanır; etkin katmanın üst katmanları her zaman açık görünür
  // ki etkin katman listede bulunsun.
  const [openIds, setOpenIds] = usePreference<readonly Id[]>("timeline.open", []);
  const open = new Set(openIds);
  const ancestors = activeLayerId ? (locateLayer(doc.layers, activeLayerId)?.ancestors ?? []) : [];
  for (const ancestor of ancestors) open.add(ancestor.id);
  const tree = timelineTree(doc, open);
  const rows = tree.map((entry) => entry.item.row);
  const toggleOpen = (id: Id) =>
    setOpenIds(openIds.includes(id) ? openIds.filter((o) => o !== id) : [...openIds, id]);
  const activeRefs = layer ? layerChannelRefs(doc, layer) : [];
  const timeOf = timeLookup(doc);
  // Etkin katmana anahtar yazılan kare (katman zamanı kaydırılmışsa kendi karesi).
  const keyFrame = layerKeyFrame(doc, activeLayerId, frame);

  const [selected, setSelected] = useState<ReadonlyMap<string, KeyRef>>(new Map());
  const [dragDelta, setDragDelta] = useState(0);
  // Seçili aksiyon klibi (zaman çizelgesinin Clips satırında).
  const [clipId, setClipId] = useState<Id | null>(null);
  // Klipler ana animasyona aittir; aksiyon düzenlenirken gösterilmez.
  const clips = editorState.actionId === null ? (doc.clips ?? []) : [];
  const selectedClip = clips.find((c) => c.id === clipId);
  const clipboard = useRef<ClipboardKey[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const waveforms = useWaveforms(doc.audio, fps);
  const [editingAudio, setEditingAudio] = useState<Id | null>(null);
  // Ripple: taşınan anahtarlardan sonrakiler de birlikte kayar.
  const [ripple, setRipple] = usePreference("timeline.ripple", false);
  // Görünüm: anahtar satırları ya da hareket eğrileri.
  const [view, setView] = usePreference<"keys" | "curves">("timeline.view", "keys");
  // Eğri görünümünde değer ya da hız grafiği (v2.23).
  const [curveMode, setCurveMode] = usePreference<"value" | "speed">("timeline.curveMode", "value");
  // Eğri görünümünde seçilen kanal satırları; boşsa etkin katmanın bütün kanalları.
  const [curveRows, setCurveRows] = useState<readonly string[]>([]);
  const bodyRef = useRef<HTMLDivElement>(null);
  const bodyHeight = useElementHeight(bodyRef);
  const rippleRef = useRef(ripple);
  rippleRef.current = ripple;

  // Silinmiş/taşınmış anahtarlar seçimde kalmasın.
  const selection = [...selected.values()].filter((ref) =>
    getChannel(doc.animation, ref.channel)?.keys.some((k) => k.frame === ref.frame),
  );
  const selectedIds = new Set(selection.map(refId));

  const frameAt = (clientX: number) => {
    const el = scrollRef.current;
    if (!el) return 0;
    const x = clientX - el.getBoundingClientRect().left + el.scrollLeft;
    return Math.floor(x / FRAME_WIDTH);
  };

  /** Cetvelde veya boş alanda sürükleyerek kare değiştir. */
  const scrub = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    playback.stop();
    if (!e.shiftKey) setSelected(new Map());
    e.currentTarget.setPointerCapture(e.pointerId);
    editor.setFrame(frameAt(e.clientX));
  };

  const scrubMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.buttons === 1) editor.setFrame(frameAt(e.clientX));
  };

  // Kutu seçimi (v2.22): satırların boş yerinde sürükleyince kutunun içindeki anahtarlar
  // seçilir (Shift: eklenir). Sürüklemeden tıklamak o kareye gider. Kareler arasında sürükleyerek
  // gezinmek yalnızca cetveldedir.
  const [box, setBox] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  /** Çizilen anahtar işaretlerinin kimliği → anahtarları (kutu seçimi için, her çizimde yenilenir). */
  const keyLookup = useRef(new Map<string, KeyRef[]>());

  // Sağ tık menüsü (v2.22): anahtarda ara değerleme, kopyala, yapıştır, sil; boş yerde yeni
  // anahtarların ara değerlemesi ve yapıştır. Üstteki Interpolation listesinin yerini aldı.
  const [menu, setMenu] = useState<{ x: number; y: number; refs: KeyRef[] } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);

  const keyContextMenu = (e: React.MouseEvent<HTMLElement>, refs: KeyRef[]) => {
    e.preventDefault();
    e.stopPropagation();
    playback.stop();
    const ids = refs.map(refId);
    const target = ids.every((id) => selectedIds.has(id)) ? selection : refs;
    if (target === refs) setSelected(new Map(refs.map((r) => [refId(r), r])));
    setMenu({ x: e.clientX, y: e.clientY, refs: target });
  };

  const trackContextMenu = (e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    playback.stop();
    setSelected(new Map());
    editor.setFrame(frameAt(e.clientX));
    setMenu({ x: e.clientX, y: e.clientY, refs: [] });
  };

  const menuItems = (refs: KeyRef[]): ContextMenuItem[] => {
    const types = new Set(
      refs.map(
        (ref) =>
          getChannel(doc.animation, ref.channel)?.keys.find((k) => k.frame === ref.frame)
            ?.interpolation ?? "linear",
      ),
    );
    const current =
      refs.length > 0 ? (types.size === 1 ? [...types][0] : null) : editorState.interpolation;
    const paste: ContextMenuItem = {
      label: t("Paste keys"),
      shortcut: "Ctrl+V",
      disabled: clipboard.current.length === 0,
      title: t("Paste the copied keys at the current frame"),
      onSelect: () => store.execute(pasteKeys(store.getState().doc, clipboard.current, keyFrame)),
    };
    return [
      {
        heading: refs.length > 0 ? t("Interpolation") : t("Interpolation for new keys"),
      },
      ...listInterpolations().map((i): ContextMenuItem => ({
        label: translate(i.label),
        checked: i.id === current,
        title:
          refs.length > 0
            ? t("Use this for the selected keys and for keys you create from now on")
            : t("Use this for keys you create from now on"),
        onSelect: () => {
          editor.setInterpolation(i.id);
          if (refs.length > 0) {
            store.execute(setKeysInterpolation(store.getState().doc, refs, i.id));
          }
        },
      })),
      "separator",
      ...(refs.length > 0
        ? [
            {
              label: t("Copy keys"),
              shortcut: "Ctrl+C",
              onSelect: () => {
                clipboard.current = copyKeys(store.getState().doc, refs);
              },
            },
            paste,
            {
              label: t("Delete keys"),
              shortcut: "Delete",
              onSelect: () => {
                store.execute(deleteKeys(store.getState().doc, refs));
                setSelected(new Map());
              },
            },
          ]
        : [paste]),
    ];
  };

  const trackPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    playback.stop();
    const content = e.currentTarget.closest<HTMLElement>(".timeline-content");
    if (!content) return;
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const start = { x: e.clientX, y: e.clientY };
    const base = e.shiftKey ? selection : [];
    let dragging = false;
    const move = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 4) return;
      dragging = true;
      const left = Math.min(start.x, ev.clientX);
      const right = Math.max(start.x, ev.clientX);
      const top = Math.min(start.y, ev.clientY);
      const bottom = Math.max(start.y, ev.clientY);
      const area = content.getBoundingClientRect();
      setBox({
        left: left - area.left,
        top: top - area.top,
        width: right - left,
        height: bottom - top,
      });
      const found = new Map(base.map((r) => [refId(r), r]));
      for (const el of content.querySelectorAll<HTMLElement>(".key[data-key]")) {
        const r = el.getBoundingClientRect();
        if (r.right < left || r.left > right || r.bottom < top || r.top > bottom) continue;
        for (const ref of keyLookup.current.get(el.dataset["key"] ?? "") ?? []) {
          found.set(refId(ref), ref);
        }
      }
      setSelected(found);
    };
    const up = (ev: PointerEvent) => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      setBox(null);
      if (dragging) return;
      // Sürüklemeden tıklama: o kareye git (Shift'siz seçimi bırakır).
      if (!ev.shiftKey) setSelected(new Map());
      editor.setFrame(frameAt(ev.clientX));
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };

  const keyPointerDown = (e: React.PointerEvent<HTMLElement>, refs: KeyRef[]) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    playback.stop();
    const ids = refs.map(refId);
    const allSelected = ids.every((id) => selectedIds.has(id));
    let next = new Map(selection.map((r) => [refId(r), r]));
    if (e.shiftKey) {
      for (const ref of refs) {
        if (allSelected) next.delete(refId(ref));
        else next.set(refId(ref), ref);
      }
    } else if (!allSelected) {
      next = new Map(refs.map((r) => [refId(r), r]));
    }
    setSelected(next);
    const first = refs[0];
    const firstGlobal = first ? Math.round(timeOf(first.channel).toGlobal(first.frame)) : 0;
    if (first) editor.setFrame(firstGlobal);
    if (e.shiftKey) return;

    // Sürükleyerek seçili anahtarları taşı; bırakınca tek komut (tek undo adımı).
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const moving = [...next.values()];
    const move = (ev: PointerEvent) =>
      setDragDelta(Math.round((ev.clientX - startX) / FRAME_WIDTH));
    const up = (ev: PointerEvent) => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      const delta = Math.round((ev.clientX - startX) / FRAME_WIDTH);
      setDragDelta(0);
      if (delta === 0) return;
      // Ana zamandaki kayma her katmanın kendi karelerine çevrilir (hızı farklı katmanlar).
      const groups = new Map<number, KeyRef[]>();
      for (const ref of moving) {
        const time = timeOf(ref.channel);
        const local = Math.round(time.toLocal(time.toGlobal(ref.frame) + delta) - ref.frame);
        groups.set(local, [...(groups.get(local) ?? []), ref]);
      }
      const transaction = createId("tx");
      const movedRefs: KeyRef[] = [];
      for (const [local, refsInGroup] of groups) {
        if (local === 0) {
          movedRefs.push(...refsInGroup);
          continue;
        }
        const current = store.getState().doc;
        store.execute(
          moveKeys(current, refsInGroup, local, { ripple: rippleRef.current }),
          transaction,
        );
        for (const r of refsInGroup) movedRefs.push({ ...r, frame: Math.max(0, r.frame + local) });
      }
      setSelected(new Map(movedRefs.map((r) => [refId(r), r])));
      editor.setFrame(Math.max(0, firstGlobal + delta));
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };

  /** Etkin katmanın bu karedeki değerlerini anahtar yap. */
  const addKeys = () => {
    if (!layer) return;
    const resolved = editor.getScene().layers.find((l) => l.id === layer.id);
    if (!resolved) return;
    const { x, y, rotation, scaleX, scaleY } = resolved.transform;
    const points = new Map<string, Vec2>();
    if (resolved.kind === "vector") {
      // Yalnızca seçili noktalar; seçim yoksa katmanın tüm noktaları.
      const selectedPoints = editorState.selection;
      for (const shape of resolved.shapes) {
        for (const contour of shape.contours) {
          for (const p of contour.points) {
            if (selectedPoints.size === 0 || selectedPoints.has(p.id)) points.set(p.id, p);
          }
        }
      }
    }
    // Kemik katmanında seçili kemik; seçim yoksa bütün kemikler.
    const bones = new Map<string, BoneValues>();
    if (resolved.kind === "bone") {
      for (const bone of resolved.bones) {
        const { selectedBoneId } = editorState;
        if (selectedBoneId === null || selectedBoneId === bone.id)
          bones.set(bone.id, bone.ownValues);
      }
    }
    store.execute(
      keyLayer(
        doc,
        layer.id,
        keyFrame,
        {
          layer: { x, y, rotation, scaleX, scaleY, opacity: resolved.ownOpacity },
          points,
          bones,
          ...(resolved.kind === "switch" && resolved.activeChildId
            ? { switchChild: resolved.activeChildId }
            : {}),
        },
        editorState.interpolation,
      ),
    );
  };

  const removeKeys = () => {
    const activeRow = { id: "active", label: "", channels: activeRefs };
    const refs =
      selection.length > 0
        ? selection
        : activeRow.channels.flatMap((channel) =>
            getChannel(doc.animation, channel)?.keys.some((k) => k.frame === keyFrame)
              ? [{ channel, frame: keyFrame }]
              : [],
          );
    if (refs.length > 0) store.execute(deleteKeys(doc, refs));
    setSelected(new Map());
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Zaman çizelgesindeki alanlara (FPS, Duration...) yazarken tuşlar alanın kendisinindir.
    if (isTypingTarget(e.target, e.key)) return;
    const mod = e.ctrlKey || e.metaKey;
    if ((e.key === "Delete" || e.key === "Backspace") && selectedClip) {
      store.execute(deleteClips(doc, new Set([selectedClip.id])));
      setClipId(null);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      removeKeys();
    } else if (mod && e.key.toLowerCase() === "c" && selection.length > 0) {
      clipboard.current = copyKeys(doc, selection);
    } else if (mod && e.key.toLowerCase() === "v" && clipboard.current.length > 0) {
      store.execute(pasteKeys(doc, clipboard.current, keyFrame));
    } else {
      return;
    }
    // Editörün aynı tuşlarla nokta silmesini/yapıştırmasını engelle.
    e.preventDefault();
    e.stopPropagation();
  };

  // Seçili anahtarların hepsi aynı ayarlı geçişteyse ayarları gösterilir (ör. esneme genliği).
  const selectedKeys = selection.flatMap((ref) => {
    const key = getChannel(doc.animation, ref.channel)?.keys.find((k) => k.frame === ref.frame);
    return key ? [key] : [];
  });
  const selectedTypes = new Set(selectedKeys.map((k) => k.interpolation));
  const sharedType =
    selectedTypes.size === 1 ? getInterpolation([...selectedTypes][0] ?? "") : undefined;
  const paramValues =
    sharedType?.params && selectedKeys[0]
      ? (selectedKeys[0].params ?? sharedType.defaultParams ?? [])
      : [];
  const firstSelectedFrame = selection.length > 0 ? Math.min(...selection.map((r) => r.frame)) : 0;

  // Camera aracı seçiliyken eğri görünümü kameranın eğrilerini gösterir.
  const activeRows =
    editorState.toolId === "camera" ? cameraRows(doc) : layer ? rowsFor(doc, layer) : [];
  const allChannelRows = [
    ...activeRows,
    ...tree.flatMap((entry) => (entry.item.kind === "channel" ? [entry.item.row] : [])),
  ];
  const chosenRows =
    curveRows.length > 0
      ? allChannelRows.filter(
          (row, i, list) => curveRows.includes(row.id) && list.indexOf(row) === i,
        )
      : activeRows;
  const curves = curvesFor(chosenRows);
  const curveColor = new Map(curves.map((c) => [c.rowId, c.color]));
  const toggleCurve = (rowId: string) => {
    const current = curveRows.length > 0 ? curveRows : activeRows.map((r) => r.id);
    setCurveRows(
      current.includes(rowId) ? current.filter((id) => id !== rowId) : [...current, rowId],
    );
  };
  // Eğri alanı, zaman çizelgesinde cetvel, işaretçi ve ses satırlarından kalan yükseklik.
  const curveHeight = Math.max(
    120,
    bodyHeight -
      RULER_HEIGHT -
      23 -
      (clips.length > 0 ? 23 : 0) -
      doc.audio.length * (AUDIO_HEIGHT + 1) -
      4,
  );

  const lastFrame = duration - 1;
  const width = duration * FRAME_WIDTH;
  /** Kareye git; oynatma sürüyorsa önce durur (yoksa oynatma kareyi hemen geri alır). */
  const jump = (target: number) => {
    playback.stop();
    editor.setFrame(target);
  };

  const lookup = new Map<string, KeyRef[]>();
  keyLookup.current = lookup;

  return (
    <section className="timeline" tabIndex={0} onKeyDown={onKeyDown} aria-label={t("Timeline")}>
      <div className="timeline-controls">
        <button
          type="button"
          className="transport"
          title={t("Go to start (Home)")}
          aria-label={t("Go to start")}
          onClick={() => jump(0)}
        >
          <Icon name="go-first" size={14} />
        </button>
        <button
          type="button"
          className="transport"
          title={t("Previous frame (,)")}
          aria-label={t("Previous frame")}
          onClick={() => jump(frame - 1)}
        >
          <Icon name="step-back" size={14} />
        </button>
        <button
          type="button"
          className="transport play-button"
          title={t("Play / pause (Space or Enter)")}
          aria-label={playback.playing ? t("Pause") : t("Play")}
          aria-pressed={playback.playing}
          onClick={playback.toggle}
        >
          <Icon name={playback.playing ? "pause" : "play"} size={14} />
        </button>
        <button
          type="button"
          className="transport"
          title={t("Next frame (.)")}
          aria-label={t("Next frame")}
          onClick={() => jump(frame + 1)}
        >
          <Icon name="step-forward" size={14} />
        </button>
        <button
          type="button"
          className="transport"
          title={t("Go to end (End)")}
          aria-label={t("Go to end")}
          onClick={() => jump(lastFrame)}
        >
          <Icon name="go-last" size={14} />
        </button>
        <button
          type="button"
          className="transport loop-toggle"
          title={t("Loop")}
          aria-label={t("Loop")}
          aria-pressed={playback.loop}
          onClick={() => playback.setLoop(!playback.loop)}
        >
          <Icon name="loop" size={14} />
        </button>
        <button
          type="button"
          className="transport onion-toggle"
          title={t("Onion skin: show nearby frames faintly (Shift+O)")}
          aria-label={t("Onion skin")}
          aria-pressed={onion.enabled}
          onClick={() => onOnionChange({ ...onion, enabled: !onion.enabled })}
        >
          <Icon name="onion" size={16} />
        </button>
        {/* Ayarlar yalnızca soğan kabuğu açıkken görünür; yeri hep ayrılır ki yandaki düğmeler
            kaymasın (v2.16). Ayarlar menüsü v2.22. */}
        <OnionMenu onion={onion} onChange={onOnionChange} />
        {flip && <FlipButtons flip={flip} />}
        <div className="view-switch" role="group" aria-label={t("Timeline view")}>
          <button
            type="button"
            aria-pressed={view === "keys"}
            title={t("Key rows")}
            onClick={() => setView("keys")}
          >
            {t("Keys")}
          </button>
          <button
            type="button"
            aria-pressed={view === "curves"}
            title={t(
              "Motion curves: drag keys to change values, drag Bezier handles to shape the motion",
            )}
            onClick={() => {
              setView("curves");
              // Eğriler alçak alanda okunmaz: iz alanı en az CURVES_MIN_HEIGHT olsun.
              const body = bodyRef.current?.clientHeight ?? CURVES_MIN_HEIGHT;
              if (body < CURVES_MIN_HEIGHT) onGrow?.(CURVES_MIN_HEIGHT - body);
            }}
          >
            {t("Curves")}
          </button>
        </div>
        {view === "curves" && (
          <button
            type="button"
            className="speed-toggle"
            aria-pressed={curveMode === "speed"}
            title={t(
              "Speed graph: how fast each value changes, per frame. Flat is steady, a hill speeds up then slows down, 0 is still.",
            )}
            onClick={() => setCurveMode(curveMode === "speed" ? "value" : "speed")}
          >
            {t("Speed")}
          </button>
        )}
        <span className="frame-readout" title={t("Current frame / last frame")}>
          {frame} / {lastFrame} · {(frame / fps).toFixed(2)} s
        </span>

        <span className="divider" />
        <button
          type="button"
          disabled={!layer}
          title={t("Key the active layer's values at this frame")}
          onClick={addKeys}
        >
          {t("◆ Add key")}
        </button>
        <button
          type="button"
          disabled={selection.length === 0 && activeRefs.length === 0}
          title={t("Delete the selected keys (or the active layer's keys at this frame)")}
          onClick={removeKeys}
        >
          {t("Delete key")}
        </button>
        <button
          type="button"
          title={t("Ripple: moving keys also moves the later keys of the same channels")}
          aria-pressed={ripple}
          onClick={() => setRipple(!ripple)}
        >
          {t("Ripple")}
        </button>
        <NumberField
          className="inline-field scale-field"
          label={t("Scale %")}
          live={false}
          value={100}
          min={1}
          max={10000}
          onCommit={(percent) =>
            selection.length > 1 &&
            store.execute(scaleKeys(doc, selection, firstSelectedFrame, percent / 100))
          }
        />
        {sharedType?.params?.map((param, i) => (
          <NumberField
            key={`${sharedType.id}-${param.label}`}
            className="inline-field"
            label={param.label}
            value={Math.round((paramValues[i] ?? 0) * 1000) / 1000}
            min={param.min}
            max={param.max}
            onCommit={(value, tx) => {
              const next = [...paramValues];
              next[i] = value;
              store.execute(setKeysParams(doc, selection, next), tx);
            }}
          />
        ))}

        {selectedClip && (
          <>
            <span className="divider" />
            <span className="clip-label">{t("Clip")}</span>
            <NumberField
              className="inline-field"
              label={t("Repeat")}
              value={selectedClip.repeat}
              min={1}
              max={1000}
              onCommit={(repeat, tx) =>
                store.execute(
                  updateClip(store.getState().doc, selectedClip.id, {
                    repeat: Math.max(1, Math.round(repeat)),
                  }),
                  tx,
                )
              }
            />
            <NumberField
              className="inline-field"
              label={t("Speed %")}
              value={Math.round(selectedClip.speed * 1000) / 10}
              min={1}
              max={10000}
              onCommit={(value, tx) =>
                store.execute(
                  updateClip(store.getState().doc, selectedClip.id, { speed: value / 100 }),
                  tx,
                )
              }
            />
            <button
              type="button"
              title={t("Remove this clip from the timeline (Delete)")}
              onClick={() => {
                store.execute(deleteClips(doc, new Set([selectedClip.id])));
                setClipId(null);
              }}
            >
              {t("Remove clip")}
            </button>
          </>
        )}

        <span className="divider" />
        <div className="meta-fields">
          {/* FPS yalnızca File → Document Settings'te (kullanıcı isteğiyle, v2.15.1). */}
          <NumberField
            label={t("Duration")}
            live={false}
            value={duration}
            min={1}
            max={100000}
            onCommit={(value) => store.execute(updateMeta(doc, { duration: Math.round(value) }))}
          />
        </div>
      </div>

      <div className="timeline-body" ref={bodyRef}>
        <div className="timeline-labels">
          <div className="timeline-label ruler-label" style={{ height: RULER_HEIGHT }}>
            {t("Layers")}
          </div>
          <div
            className="timeline-label"
            title={t("Markers: Shift+M adds one at the current frame")}
          >
            {t("Markers")}
          </div>
          {clips.length > 0 && (
            <div
              className="timeline-label"
              title={t("Action clips: actions placed on the timeline (Actions → Insert clip)")}
            >
              {t("Clips")}
            </div>
          )}
          {doc.audio.map((track) => (
            <AudioTrackLabel
              key={track.id}
              store={store}
              track={track}
              height={AUDIO_HEIGHT}
              onEdit={() => setEditingAudio(track.id)}
            />
          ))}
          {tree.map((entry) => {
            const { item } = entry;
            if (item.kind === "channel") {
              return (
                <div
                  key={item.row.id}
                  className={
                    "timeline-label tree-label" + (view === "curves" ? " curve-label" : "")
                  }
                  title={view === "curves" ? t("Click to show or hide this curve") : undefined}
                  onClick={view === "curves" ? () => toggleCurve(item.row.id) : undefined}
                >
                  <TreeGuides row={entry} />
                  <span
                    className="tl-toggle curve-dot"
                    style={{ color: curveColor.get(item.row.id) }}
                  >
                    {view === "curves" ? (curveColor.has(item.row.id) ? "●" : "○") : ""}
                  </span>
                  <span className="tl-name">{item.row.label}</span>
                </div>
              );
            }
            const isOpen = open.has(item.layer.id);
            const active = item.layer.id === activeLayerId;
            return (
              <div
                key={item.row.id}
                className={"timeline-label tree-label layer-label" + (active ? " active" : "")}
                title={t("{name} · click to select", { name: item.layer.name })}
                onClick={() => editor.setActiveLayer(item.layer.id)}
              >
                <TreeGuides row={entry} />
                {item.expandable ? (
                  <button
                    type="button"
                    className="tl-toggle"
                    aria-expanded={isOpen}
                    aria-label={isOpen ? t("Collapse") : t("Expand")}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleOpen(item.layer.id);
                    }}
                  >
                    {isOpen ? "▾" : "▸"}
                  </button>
                ) : (
                  <span className="tl-toggle" />
                )}
                <span className="tl-name">{item.layer.name}</span>
              </div>
            );
          })}
        </div>

        <div className="timeline-scroll" ref={scrollRef}>
          <div className="timeline-content" style={{ width }}>
            <div
              className="ruler"
              style={{ height: RULER_HEIGHT }}
              onPointerDown={scrub}
              onPointerMove={scrubMove}
            >
              {Array.from({ length: Math.ceil(duration / 5) }, (_, i) => i * 5).map((f) => (
                <span
                  key={f}
                  className={`tick ${f % fps === 0 ? "major" : ""} ${f % 10 === 0 ? "labeled" : ""}`}
                  style={{ left: f * FRAME_WIDTH }}
                />
              ))}
              {/* Kare numaraları çizgilerden ayrı, cetvelin üstünde okunur boyutta. */}
              {Array.from({ length: Math.ceil(duration / 10) }, (_, i) => i * 10).map((f) => (
                <span key={`n${f}`} className="tick-label" style={{ left: f * FRAME_WIDTH }}>
                  {f}
                </span>
              ))}
            </div>

            <MarkerTrack
              doc={doc}
              store={store}
              frameWidth={FRAME_WIDTH}
              onSelectFrame={(f) => {
                playback.stop();
                editor.setFrame(f);
              }}
              onEdit={onEditMarker}
            />
            {clips.length > 0 && (
              <ClipTrack
                doc={doc}
                store={store}
                frameWidth={FRAME_WIDTH}
                selectedId={clipId}
                onSelect={setClipId}
                onFrame={(f) => {
                  playback.stop();
                  editor.setFrame(f);
                }}
              />
            )}
            {doc.audio.map((track) => (
              <AudioTrackRow
                key={track.id}
                store={store}
                track={track}
                waveform={waveforms.get(track.src)}
                frameWidth={FRAME_WIDTH}
                height={AUDIO_HEIGHT}
              />
            ))}

            {view === "curves" && (
              <CurveEditor
                doc={doc}
                store={store}
                curves={curves}
                frameWidth={FRAME_WIDTH}
                height={curveHeight}
                selectedIds={selectedIds}
                onSelect={(refs, additive) =>
                  setSelected(
                    new Map([
                      ...(additive ? selection.map((r) => [refId(r), r] as const) : []),
                      ...refs.map((r) => [refId(r), r] as const),
                    ]),
                  )
                }
                mode={curveMode}
                onFrame={(f) => {
                  playback.stop();
                  editor.setFrame(f);
                }}
              />
            )}
            {view === "curves" && curves.length === 0 && (
              <p className="timeline-empty">
                {t(
                  "No curves to show. Select an animated layer, or click channel names (open a layer with ▸) to pick curves.",
                )}
              </p>
            )}

            {view === "keys" &&
              rows.map((row) => (
                <div
                  key={row.id}
                  className={
                    "track" +
                    (row.id.startsWith("layer:") ? " summary" : "") +
                    (row.id === "layer:" + activeLayerId ? " active" : "")
                  }
                  onPointerDown={trackPointerDown}
                  onContextMenu={trackContextMenu}
                >
                  {rowFrames(doc, row, timeOf).map((at) => {
                    const refs = rowKeysAt(doc, row, at, timeOf);
                    const dataKey = `${row.id}@${at}`;
                    lookup.set(dataKey, refs);
                    const isSelected = refs.every((r) => selectedIds.has(refId(r)));
                    const shown = isSelected ? Math.max(0, at + dragDelta) : at;
                    const own = refs[0]?.frame ?? at;
                    const interpolation = refs[0]
                      ? getChannel(doc.animation, refs[0].channel)?.keys.find(
                          (k) => k.frame === own,
                        )?.interpolation
                      : undefined;
                    return (
                      <span
                        key={at}
                        data-key={dataKey}
                        className={`key ${isSelected ? "selected" : ""} interp-${interpolation ?? "linear"}`}
                        style={{ left: shown * FRAME_WIDTH }}
                        title={
                          own === at
                            ? t("Frame {n}", { n: at })
                            : t("Frame {n} (layer frame {own})", { n: Math.round(at), own })
                        }
                        onPointerDown={(e) => keyPointerDown(e, refs)}
                        onContextMenu={(e) => keyContextMenu(e, refs)}
                      />
                    );
                  })}
                </div>
              ))}

            {view === "keys" && rows.every((row) => row.channels.length === 0) && (
              <p className="timeline-empty">
                {t(
                  "No keys yet. Go to a frame other than 0 and change a layer or its points; a key is created automatically.",
                )}
              </p>
            )}

            {box && <div className="key-box" style={box} aria-hidden="true" />}
            <div
              className="playhead"
              style={{ left: frame * FRAME_WIDTH + FRAME_WIDTH / 2 }}
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          label={t("Keys")}
          items={menuItems(menu.refs)}
          onClose={closeMenu}
        />
      )}
      {editingAudio !== null && (
        <AudioDialog
          key={editingAudio}
          doc={doc}
          store={store}
          trackId={editingAudio}
          onClose={() => setEditingAudio(null)}
        />
      )}
    </section>
  );
}

/**
 * Işık masası düğmeleri (v2.22): tıklayınca önceki/sonraki çizime gider; basılı tutunca o
 * çizim görünür, bırakınca geri dönülür. Klavyeyle (Enter, Space) basmak gitmek gibidir.
 */
function FlipButtons({
  flip,
}: {
  flip: { press(direction: -1 | 1): void; release(): void; available: boolean };
}) {
  const button = (direction: -1 | 1) => {
    const back = direction === -1;
    const name = back ? t("Previous drawing") : t("Next drawing");
    const key = back ? "Shift+," : "Shift+.";
    return (
      <button
        type="button"
        className="transport"
        disabled={!flip.available}
        aria-label={name}
        title={
          flip.available
            ? t("{name} ({key}). Hold to look at it, release to come back.", { name, key })
            : t("{name}: select a frame-by-frame drawing (switch or raster layer) first.", { name })
        }
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          flip.press(direction);
        }}
        onPointerUp={() => flip.release()}
        onLostPointerCapture={() => flip.release()}
        onClick={(e) => {
          // Fare zaten basıp bıraktı; klavyeyle basışta (detail 0) git.
          if (e.detail !== 0) return;
          flip.press(direction);
          flip.release();
        }}
      >
        <Icon name={back ? "drawing-back" : "drawing-forward"} size={16} />
      </button>
    );
  };
  return (
    <div className="flip-buttons" role="group" aria-label={t("Light table")}>
      {button(-1)}
      {button(1)}
    </div>
  );
}
