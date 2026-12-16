import {
  copyKeys,
  deleteClips,
  updateClip,
  createId,
  deleteKeys,
  findLayer,
  flattenLayers,
  getChannel,
  channelKey,
  reverseKeys,
  type Layer,
  getInterpolation,
  layerKeyFrame,
  layerChannelRefs,
  locateLayer,
  moveKeys,
  pasteKeys,
  scaleKeys,
  setKeysInterpolation,
  setKeysParams,
  updateMeta,
  type ClipboardKey,
  type DocumentStore,
  type Id,
  type KareDocument,
  type KeyRef,
} from "@kare/core";
import type { Editor, EditorState } from "@kare/tools";
import { useRef, useState } from "react";
import { playedRange, type Playback } from "../usePlayback";
import type { OnionSettings } from "../onionSettings";
import { OnionMenu } from "./OnionMenu";
import { useMenu } from "./MenuHost";
import { addKeysCommand } from "../addKeys";
import { layerMenu } from "../menus/layerMenu";
import type { MaybeItem } from "../menus/menu";
import { interpolationItems, rulerMenu, trackMenu } from "../menus/timelineMenu";
import { useWaveforms } from "../audio/useWaveforms";
import { AudioDialog, AudioTrackLabel, AudioTrackRow, MarkerTrack } from "./TimelineTracks";
import { NumberField } from "./NumberField";
import { ClipTrack } from "./ClipTrack";
import { Icon } from "./Icon";
import { isTypingTarget } from "../keyboard";
import { TreeGuides } from "./TreeGuides";
import { usePreference } from "../preferences";
import { cameraRows, rowsFor, timelineTree } from "./timelineRows";
import { CurveEditor, refId } from "./CurveEditor";
import { curvesFor } from "./curves";
import { useElementHeight } from "../useElementHeight";

import { t } from "../i18n";
import {
  channelKeysFrom,
  clickKeySelection,
  isAdditive,
  place,
  timeLookup,
  rowFrames,
  rowKeysAt,
} from "./timelineKeys";
import { rulerSteps, useTimelineZoom } from "./timelineZoom";
import { FlipButtons } from "./FlipButtons";

const RULER_HEIGHT = 22;
/** Ses izi satırının yüksekliği (dalga formu). */
const AUDIO_HEIGHT = 40;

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
   * Işık masası (v2.23): önceki (-1) ya da sonraki (1) çizime bas-git; bırakınca (uzun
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
  /** Satırın katmanı: kanal satırında üstündeki katman satırınınki. */
  const layerOfRow: (Id | undefined)[] = [];
  for (const { item } of tree)
    layerOfRow.push(item.kind === "layer" ? item.layer.id : layerOfRow.at(-1));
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
  // Kareler 0 (kurulum) ..süre; animasyon 1..süre oynar (Moho gibi, v2.27).
  const lastFrame = Math.max(1, duration);
  const { frameWidth, zoomBy, fit } = useTimelineZoom(
    scrollRef,
    lastFrame + 1,
    frame,
    playback.playing,
  );
  const steps = rulerSteps(frameWidth);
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
    return Math.floor(x / frameWidth);
  };

  /** Cetvelde veya boş alanda sürükleyerek kare değiştir. */
  const scrub = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    playback.stop();
    if (!isAdditive(e)) setSelected(new Map());
    e.currentTarget.setPointerCapture(e.pointerId);
    editor.setFrame(frameAt(e.clientX));
  };

  const scrubMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.buttons === 1) editor.setFrame(frameAt(e.clientX));
  };

  // Kutu seçimi (v2.23): satırların boş yerinde sürükleyince kutunun içindeki anahtarlar
  // seçilir (Shift, Ctrl veya Cmd: eklenir). Sürüklemeden tıklamak o kareye gider. Kareler arasında sürükleyerek
  // gezinmek yalnızca cetveldedir.
  const [box, setBox] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  /** Çizilen anahtar işaretlerinin kimliği → anahtarları (kutu seçimi için, her çizimde yenilenir). */
  const keyLookup = useRef(new Map<string, KeyRef[]>());

  // Sağ tık menüsü (v2.23): anahtarda ara değerleme, kopyala, yapıştır, sil; boş yerde yeni
  // anahtarların ara değerlemesi ve yapıştır. Üstteki Interpolation listesinin yerini aldı.
  const menu = useMenu();

  const keyContextMenu = (e: React.MouseEvent<Element>, refs: KeyRef[]) => {
    playback.stop();
    const ids = refs.map(refId);
    const target = ids.every((id) => selectedIds.has(id)) ? selection : refs;
    if (target === refs) setSelected(new Map(refs.map((r) => [refId(r), r])));
    menu.open(e, t("Keys"), () => keyMenu(target, refs));
  };

  /** Boş yer: satırın katmanı etkin olur, o kareye gidilir. */
  const trackContextMenu = (e: React.MouseEvent<Element>, at: number, layerId?: Id) => {
    playback.stop();
    setSelected(new Map());
    if (layerId !== undefined) editor.setActiveLayer(layerId);
    editor.setFrame(at);
    menu.open(e, t("Keys"), (env) => [
      ...trackMenu(env, editor.getState().frame, onEditMarker, pasteItem()),
      "separator",
      view === "curves" && {
        label: t("Speed graph"),
        checked: curveMode === "speed",
        onSelect: () => setCurveMode(curveMode === "speed" ? "value" : "speed"),
      },
    ]);
  };

  /** Yapıştırma satırı: geçerli kareye, pano boşken yok. */
  const pasteItem = (): MaybeItem =>
    clipboard.current.length > 0 && {
      label: t("Paste keys"),
      shortcut: "Ctrl+V",
      title: t("Paste the copied keys at the current frame"),
      onSelect: () => {
        const current = store.getState().doc;
        const { activeLayerId: id, frame: now } = editor.getState();
        store.execute(pasteKeys(current, clipboard.current, layerKeyFrame(current, id, now)));
      },
    };

  const select = (refs: readonly KeyRef[]) => setSelected(new Map(refs.map((r) => [refId(r), r])));

  const layerKeys = (target: Layer) =>
    channelKeysFrom(
      doc,
      flattenLayers([target]).flatMap((entry) => layerChannelRefs(doc, entry.layer)),
      -Infinity,
      timeOf,
    );

  const cutKeys = (refs: readonly KeyRef[]) => {
    const current = store.getState().doc;
    clipboard.current = copyKeys(current, refs);
    store.execute({ ...deleteKeys(current, refs), label: "Cut keys" });
    setSelected(new Map());
  };

  /** `refs`: işin yapılacağı anahtarlar; `clicked`: sağ tıklanan işaretin anahtarları. */
  const keyMenu = (refs: KeyRef[], clicked: KeyRef[]): MaybeItem[] => {
    const channels = [...new Map(clicked.map((r) => [channelKey(r.channel), r.channel])).values()];
    const first = clicked[0];
    const at = first ? place(timeOf(first.channel).toGlobal(first.frame)) : 0;
    const keysFrom = (list: readonly KeyRef["channel"][], from: number) =>
      channelKeysFrom(store.getState().doc, list, from, timeOf);
    const everyChannel = flattenLayers(doc.layers).flatMap((entry) =>
      layerChannelRefs(doc, entry.layer),
    );
    const many = new Set(refs.map((r) => r.frame)).size > 1;
    const flat = refs.filter((ref) => {
      const key = getChannel(doc.animation, ref.channel)?.keys.find((k) => k.frame === ref.frame);
      return key?.interpolation === "bezier" && key.params !== undefined;
    });
    const types = new Set(
      refs.map(
        (ref) =>
          getChannel(doc.animation, ref.channel)?.keys.find((k) => k.frame === ref.frame)
            ?.interpolation ?? "linear",
      ),
    );
    return [
      { heading: t("Interpolation") },
      ...interpolationItems(
        types.size === 1 ? [...types][0] : null,
        t("Use this for the selected keys and for keys you create from now on"),
        (id) => {
          editor.setInterpolation(id);
          store.execute(setKeysInterpolation(store.getState().doc, refs, id));
        },
      ),
      view === "curves" &&
        flat.length > 0 && {
          label: t("Flatten handles"),
          title: t("The value leaves and reaches the keys gently"),
          onSelect: () =>
            store.execute(setKeysParams(store.getState().doc, flat, [0.42, 0, 0.58, 1])),
        },
      "separator",
      {
        label: t("Select"),
        items: [
          {
            label: t("All keys on this row"),
            onSelect: () => select(keysFrom(channels, -Infinity)),
          },
          {
            label: t("This row from here on"),
            onSelect: () => select(keysFrom(channels, at)),
          },
          {
            label: t("Every layer from here on"),
            title: t("To move the rest of the animation"),
            onSelect: () => select(keysFrom(everyChannel, at)),
          },
        ],
      },
      many && {
        label: t("Reverse keys"),
        title: t("The movement plays backward in the same frames"),
        onSelect: () => store.execute(reverseKeys(store.getState().doc, refs)),
      },
      "separator",
      { label: t("Cut keys"), shortcut: "Ctrl+X", onSelect: () => cutKeys(refs) },
      {
        label: t("Copy keys"),
        shortcut: "Ctrl+C",
        onSelect: () => {
          clipboard.current = copyKeys(store.getState().doc, refs);
        },
      },
      pasteItem(),
      frame !== at && {
        label: t("Duplicate to the current frame ({n})", { n: frame }),
        onSelect: () => {
          const current = store.getState().doc;
          const to = layerKeyFrame(current, editor.getState().activeLayerId, frame);
          store.execute({
            ...pasteKeys(current, copyKeys(current, refs), to),
            label: "Duplicate keys",
          });
        },
      },
      "separator",
      {
        label: t("Delete keys"),
        shortcut: "Delete",
        onSelect: () => {
          store.execute(deleteKeys(store.getState().doc, refs));
          setSelected(new Map());
        },
      },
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
    const base = isAdditive(e) ? selection : [];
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
      // Sürüklemeden tıklama: o kareye git (Shift/Ctrl'siz seçimi bırakır).
      if (!isAdditive(ev)) setSelected(new Map());
      editor.setFrame(frameAt(ev.clientX));
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };

  const keyPointerDown = (e: React.PointerEvent<HTMLElement>, refs: KeyRef[]) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    playback.stop();
    const additive = isAdditive(e);
    const next = clickKeySelection(selection, refs, additive, refId);
    setSelected(next);
    const first = refs[0];
    const firstGlobal = first ? Math.round(timeOf(first.channel).toGlobal(first.frame)) : 0;
    if (first) editor.setFrame(firstGlobal);
    if (additive) return;

    // Sürükleyerek seçili anahtarları taşı; bırakınca tek komut (tek undo adımı).
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const moving = [...next.values()];
    const move = (ev: PointerEvent) => setDragDelta(Math.round((ev.clientX - startX) / frameWidth));
    const up = (ev: PointerEvent) => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      const delta = Math.round((ev.clientX - startX) / frameWidth);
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
    const command = addKeysCommand(store, editor);
    if (command) store.execute(command);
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
    } else if (mod && e.key.toLowerCase() === "x" && selection.length > 0) {
      cutKeys(selection);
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

  const width = (lastFrame + 1) * frameWidth;
  const played = playedRange(playback.range, duration);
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
            kaymasın (v2.16). Ayarlar menüsü v2.23. */}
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
          {frame} / {lastFrame} · {frame === 0 ? t("setup") : `${(frame / fps).toFixed(2)} s`}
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
            title={t(
              "The last frame of the animation. Frames 1 to this one play and are exported; frame 0 is the setup frame.",
            )}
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
            <span className="timeline-zoom" role="group" aria-label={t("Timeline zoom")}>
              <button
                type="button"
                title={t("Show more frames (Ctrl+mouse wheel)")}
                aria-label={t("Zoom timeline out")}
                onClick={() => zoomBy(-1)}
              >
                −
              </button>
              <button
                type="button"
                title={t("Fit the whole animation")}
                aria-label={t("Fit timeline")}
                onClick={fit}
              >
                ↔
              </button>
              <button
                type="button"
                title={t("Show fewer, wider frames (Ctrl+mouse wheel)")}
                aria-label={t("Zoom timeline in")}
                onClick={() => zoomBy(1)}
              >
                +
              </button>
            </span>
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
                onContextMenu={(e) => {
                  editor.setActiveLayer(item.layer.id);
                  menu.open(e, item.layer.name, (env) => [
                    {
                      label: t("Select all its keys"),
                      title: t("Also the keys of the layers inside it"),
                      disabled: layerKeys(item.layer).length === 0,
                      onSelect: () => select(layerKeys(item.layer)),
                    },
                    "separator",
                    ...layerMenu(env, item.layer),
                  ]);
                }}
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
          <div
            className="timeline-content"
            style={{ width, "--frame-width": `${frameWidth}px` } as React.CSSProperties}
          >
            <div
              className="ruler"
              style={{ height: RULER_HEIGHT }}
              onPointerDown={scrub}
              onPointerMove={scrubMove}
              onContextMenu={(e) => {
                playback.stop();
                editor.setFrame(frameAt(e.clientX));
                menu.open(e, t("Frames"), (env) => [
                  ...rulerMenu(env, editor.getState().frame, onEditMarker, playback),
                  "separator",
                  { label: t("Fit the whole animation"), onSelect: fit },
                ]);
              }}
            >
              {Array.from(
                { length: Math.floor(lastFrame / steps.tick) + 1 },
                (_, i) => i * steps.tick,
              ).map((f) => (
                <span
                  key={f}
                  className={`tick ${f % fps === 0 ? "major" : ""} ${f % steps.label === 0 ? "labeled" : ""}`}
                  style={{ left: f * frameWidth }}
                />
              ))}
              {/* 0. kare kurulum karesi: cetveldeki hücresi açıklamasını gösterir (v2.27). */}
              <span
                className="setup-ruler"
                style={{ width: frameWidth }}
                title={t(
                  "Frame 0 is the setup frame: bones are set up here. It doesn't play and isn't exported; the animation runs from frame 1.",
                )}
              />
              {playback.range && (
                <span
                  className="play-range"
                  style={{
                    left: played.from * frameWidth,
                    width: (played.to - played.from + 1) * frameWidth,
                  }}
                  title={t("Only frames {from}–{to} play; right-click the ruler to change it", {
                    from: played.from,
                    to: played.to,
                  })}
                />
              )}
              {/* Kare numaraları çizgilerden ayrı, cetvelin üstünde okunur boyutta. */}
              {Array.from(
                { length: Math.floor(lastFrame / steps.label) + 1 },
                (_, i) => i * steps.label,
              ).map((f) => (
                <span key={`n${f}`} className="tick-label" style={{ left: f * frameWidth }}>
                  {f}
                </span>
              ))}
            </div>

            <MarkerTrack
              doc={doc}
              store={store}
              frameWidth={frameWidth}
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
                frameWidth={frameWidth}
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
                frameWidth={frameWidth}
                height={AUDIO_HEIGHT}
                onEdit={() => setEditingAudio(track.id)}
              />
            ))}

            {view === "curves" && (
              <CurveEditor
                doc={doc}
                store={store}
                curves={curves}
                frameWidth={frameWidth}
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
                onKeyMenu={keyContextMenu}
                onEmptyMenu={trackContextMenu}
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
              rows.map((row, index) => (
                <div
                  key={row.id}
                  className={
                    "track" +
                    (row.id.startsWith("layer:") ? " summary" : "") +
                    (row.id === "layer:" + activeLayerId ? " active" : "")
                  }
                  onPointerDown={trackPointerDown}
                  onContextMenu={(e) => trackContextMenu(e, frameAt(e.clientX), layerOfRow[index])}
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
                        style={{ left: shown * frameWidth }}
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
            {/* 0. kare kurulum karesi: koyu sütun; oynatılmaz ve dışa aktarılmaz (v2.27). */}
            <div className="setup-frame" style={{ width: frameWidth }} aria-hidden="true" />
            <div
              className="playhead"
              style={{ left: Math.round((frame + 0.5) * frameWidth) }}
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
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
