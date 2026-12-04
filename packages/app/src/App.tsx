import {
  addAudioTrack,
  addDrawingAtFrame,
  addLayer,
  importRasterSequence,
  locateLayer,
  layerKeyFrame,
  addMarker,
  createAudioTrack,
  createDocument,
  createMarker,
  sortedMarkers,
  updateMeta,
  createDocumentStore,
  findLayer,
  hasDrawings,
  autoColorFollowing,
  autoColorFromPrevious,
  canAutoColor,
  neighborDrawingFrame,
  rasterAutoColorPlan,
  setRasterDrawingSources,
  onionRootId,
  onionSkin,
  parentSwitch,
  type Id,
  type KareDocument,
  type Layer,
  stepLayer,
} from "@kare/core";
import {
  createDefaultTools,
  createEditingStore,
  createEditor,
  DEFAULT_GRID,
  DEFAULT_PEN,
  FILL_GAP_PX,
  type FillGap,
  type GridSettings,
  type PenSettings,
} from "@kare/tools";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { shortcutMap, type ShortcutOverrides } from "./actions/actions";
import { buildMenus, createAppActions } from "./actions/appActions";
import { Icon } from "./components/Icon";
import { TabletStrip } from "./components/TabletStrip";
import {
  COLLAPSED_TIMELINE_HEIGHT,
  EXPANDED_TIMELINE_MIN,
  isTabletLayout,
  toggledTabletPreference,
  useCoarsePointer,
  type TabletPreference,
} from "./tablet";
import { eventToShortcut } from "./actions/shortcuts";
import { saveDraft, startAutosave, rememberProjectFile, rememberUnsaved } from "./autosave";
import { createClipboard } from "./clipboard";
import { createLayerOps } from "./layerOps";
import { createFlip } from "./flip";

/** Işık masası eylemleri: tuşu bırakınca (uzun basıldıysa) geri dönülür. */
const FLIP_ACTIONS = new Set(["animation.previousDrawing", "animation.nextDrawing"]);
import { CanvasView, type CanvasApi } from "./components/CanvasView";
import { CommandPalette } from "./components/CommandPalette";
import { DocumentDialog } from "./components/DocumentDialog";
import { ExportDialog } from "./components/ExportDialog";
import { HistoryPanel } from "./components/HistoryPanel";
import { LibraryPanel } from "./components/LibraryPanel";
import { ShortcutsDialog } from "./components/ShortcutsDialog";
import { OptionsBar } from "./components/OptionsBar";
import type { PanelPosition } from "./components/FloatingPanel";
import { LayerPanels, type FloatingPanelId } from "./components/LayerPanels";
import { SidePanel } from "./components/SidePanel";
import { Splitter } from "./components/Splitter";
import { Timeline } from "./components/Timeline";
import { Toolbar } from "./components/Toolbar";
import { TopBar } from "./components/TopBar";
import { Tour } from "./components/Tour";
import { askChoice, askConfirm } from "./components/ConfirmDialog";
import { ExposureSheetDialog } from "./components/ExposureSheetDialog";
import { importSvg, type OpenResult } from "@kare/io";
import { pickFile, pickFiles } from "./import/files";
import { loadSequence, sequenceName, sequenceOrder } from "./import/sequence";
import { openVideo, readVideoFrames, videoFramePlan, videoName, videoSize } from "./import/video";
import { fitToPage } from "./import/place";
import { guardWindowClose, openPreviewWindow } from "./desktop";
import {
  isDesktopApp,
  onLaunchFiles,
  openProjectFile,
  saveProjectFile,
  type ProjectFile,
} from "./files";
import { isTypingTarget } from "./keyboard";
import { largeFileMessage } from "./fileLimits";
import { autoColorRasterLayer, createRasterPainter, createRasterSampler } from "./raster";
import { readPreference, usePreference, writePreference } from "./preferences";
import { DEFAULT_ONION, ghostOpacity, normalizeOnion } from "./onionSettings";
import { actionBanner, setupPoseBanner, symbolBanner } from "./setupPose";
import { useTheme } from "./theme";
import { t, translate, useLanguage } from "./i18n";
import { audioEngine } from "./audio/engine";
import { pickAudioFile, readAsDataUrl } from "./audio/importAudio";
import { MarkerDialog } from "./components/TimelineTracks";
import { usePlayback } from "./usePlayback";
import { EXAMPLES } from "./examples";
import {
  autoCheckDue,
  autoCheckEnabled,
  findUpdateOffer,
  markChecked,
  openReleasePage,
  RELEASES_URL,
  setAutoCheck,
  type InstallableUpdate,
  type Release,
  type UpdateOffer,
} from "./updates";
import type { Reimport } from "./import/reimport";

/** Yeni sürüm bildirimi: düğme sürüm sayfasını sistemin tarayıcısında açar. */
function updateNotice(release: Release): Notice {
  return {
    kind: "info",
    text: t("kare {version} is available.", { version: release.version }),
    action: { label: t("Download"), run: () => void openReleasePage(release.url) },
  };
}

export type SaveStatus =
  { kind: "restored" } | { kind: "saved"; at: Date } | { kind: "error" } | null;

interface Notice {
  readonly kind: "info" | "error";
  readonly text: string;
  /** Bildirimdeki düğme (v2.25, ör. güncelleme bildiriminde "Download"); varsa kendiliğinden kaybolmaz. */
  readonly action?: { readonly label: string; run(): void };
  /** Kendiliğinden kaybolmasın (ör. güncelleme indirilirken). */
  readonly persistent?: boolean;
}

export interface Layout {
  readonly panelWidth: number;
  readonly timelineHeight: number;
  readonly showPanel: boolean;
  readonly showTimeline: boolean;
  readonly showHistory: boolean;
  /** İçerik kütüphanesi paneli (v1.6). */
  readonly showLibrary?: boolean;
}

/** Etkin katman switch'se kendisi, switch'in alt katmanıysa üstündeki switch. */
function activeSwitchId(doc: KareDocument, layerId: Id | null): Id | null {
  if (layerId === null) return null;
  if (findLayer(doc, layerId)?.type === "switch") return layerId;
  return parentSwitch(doc, layerId)?.id ?? null;
}

export const DEFAULT_LAYOUT: Layout = {
  panelWidth: 300,
  timelineHeight: 190,
  showPanel: true,
  showTimeline: true,
  showHistory: false,
};

type Dialog = "export" | "document" | "palette" | "shortcuts" | "xsheet" | null;

export function App({
  initialDoc,
  initialFile = null,
  initialUnsaved = false,
}: {
  initialDoc: KareDocument | null;
  /** Geri yüklenen çalışmanın kaydedildiği dosya (varsa). */
  initialFile?: ProjectFile | null;
  /** Geri gelen çalışmada dosyaya kaydedilmemiş değişiklik var mı (v2.15.3). */
  initialUnsaved?: boolean;
}) {
  const [store] = useState(() =>
    createDocumentStore(initialDoc ?? createDocument({ name: t("Untitled project") })),
  );
  // Kısayolları uygulama yönetir (değiştirilebilir); editör yalnızca araca özgü tuşları işler.
  const [editor] = useState(() =>
    createEditor(store, createDefaultTools(), {
      shortcuts: false,
      rasterPainter: createRasterPainter(),
      rasterSampler: createRasterSampler(),
    }),
  );
  // Paneller ve zaman çizelgesi düzenlenen dokümanla (aksiyon düzenlenirken aksiyonla) çalışır.
  const [editStore] = useState(() => createEditingStore(store, editor));
  const [clipboard] = useState(() => createClipboard(editStore, editor));
  const [layerOps] = useState(() => createLayerOps(editStore, editor));
  // Işık masası (v2.23): önceki/sonraki çizime bas-git, basılı tut-bak.
  const [flip] = useState(() =>
    createFlip({
      frame: () => editor.getState().frame,
      setFrame: (frame) => editor.setFrame(frame),
      target: (direction) => {
        const { activeLayerId, frame } = editor.getState();
        return activeLayerId === null
          ? null
          : neighborDrawingFrame(editStore.getState().doc, activeLayerId, frame, direction);
      },
    }),
  );
  /** Işık masası eylemini başlatan tuşun kodu: bırakılınca geçiş biter. */
  const flipKey = useRef<string | null>(null);
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const editorState = useSyncExternalStore(editor.subscribe, editor.getState);
  const { doc } = state;
  /** Düzenlenen doküman: aksiyon düzenlenirken aksiyon görünümü. */
  const editDoc = editor.document();
  // Editör sahneyi doküman ve kareye göre önbelleğe alır; ikisi değişmedikçe aynı nesneyi döner.
  const scene = editor.getScene();
  const activeTool = editor.activeTool();
  const playback = usePlayback(editor, editDoc.meta.fps, editDoc.meta.duration, editDoc.audio);
  const { toggle: togglePlayback, stop: stopPlayback } = playback;
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initialDoc ? { kind: "restored" } : null,
  );

  const [projectFile, setProjectFile] = useState<ProjectFile | null>(initialFile);
  // Save sayfa yenilense de aynı dosyaya yazsın: dosya tarayıcının deposunda hatırlanır.
  useEffect(() => void rememberProjectFile(projectFile), [projectFile]);
  // Son dosya kaydındaki doküman; şimdiki dokümanla aynı nesne değilse değişiklik var demektir.
  // Kaydedilmemiş geri gelmiş çalışmada kayıtlı doküman yoktur (null): New/Open sorar.
  const [savedDoc, setSavedDoc] = useState<KareDocument | null>(initialUnsaved ? null : doc);
  const dirty = doc !== savedDoc;
  const savedDocRef = useRef(savedDoc);
  savedDocRef.current = savedDoc;
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [editingMarker, setEditingMarker] = useState<Id | null>(null);
  const [touring, setTouring] = useState(() => !readPreference("tourSeen", false));
  const busy = useRef(false);
  const canvasApi = useRef<CanvasApi | null>(null);

  const [overrides, setOverrides] = usePreference<ShortcutOverrides>("shortcuts", {});
  const [layout, setLayout] = usePreference<Layout>("layout", DEFAULT_LAYOUT);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const updateLayout = useCallback(
    (patch: Partial<Layout>) => setLayout({ ...DEFAULT_LAYOUT, ...layoutRef.current, ...patch }),
    [setLayout],
  );
  const theme = useTheme();
  // Dil değişince bütün arayüz yeniden çizilsin (v2.23).
  useLanguage();
  const [perfStats, setPerfStats] = usePreference("perfStats", false);
  const [storedOnion, setOnion] = usePreference<unknown>("onion", DEFAULT_ONION);
  // Eski sürümlerin kaydında yeni alanlar yok: eksikler varsayılanla dolar (v2.23).
  const onion = useMemo(() => normalizeOnion(storedOnion), [storedOnion]);
  const onionRef = useRef(onion);
  onionRef.current = onion;
  const perfStatsRef = useRef(perfStats);
  perfStatsRef.current = perfStats;
  // Ekran kartıyla çizim (v2.8): varsayılan açık; WebGPU yoksa kendiliğinden Canvas2D.
  const [gpuDrawing, setGpuDrawing] = usePreference("gpuDrawing", true);
  const gpuDrawingRef = useRef(gpuDrawing);
  gpuDrawingRef.current = gpuDrawing;
  // Tablet düzeni (v2.10): dokunmatik cihazda kendiliğinden, View menüsünden elle.
  const coarse = useCoarsePointer();
  const [tabletPreference, setTabletPreference] = usePreference<TabletPreference>(
    "tabletLayout",
    "auto",
  );
  const tablet = isTabletLayout(tabletPreference, coarse);
  const tabletRef = useRef(tablet);
  tabletRef.current = tablet;
  const [leftHanded, setLeftHanded] = usePreference("leftHanded", false);
  const leftHandedRef = useRef(leftHanded);
  leftHandedRef.current = leftHanded;
  /** Tablette katman ve ayarlar çekmecesi açık mı. */
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerOpenRef = useRef(drawerOpen);
  drawerOpenRef.current = drawerOpen;
  /** Tablette zaman çizelgesi açık mı (kapalıyken yalnızca oynatma ve cetvel). */
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const [grid, setGrid] = usePreference<GridSettings>("grid", DEFAULT_GRID);
  const gridRef = useRef(grid);
  gridRef.current = grid;
  useEffect(() => editor.setGrid(grid), [editor, grid]);
  const [motionPath, setMotionPath] = usePreference("motionPath", false);
  const motionPathRef = useRef(motionPath);
  motionPathRef.current = motionPath;
  useEffect(() => editor.setShowMotionPath(motionPath), [editor, motionPath]);
  // Bütün noktalar (v2.23): kapalıyken yalnızca seçili ve üzerine gelinen şekillerin noktaları.
  const [allPoints, setAllPoints] = usePreference("allPoints", false);
  const allPointsRef = useRef(allPoints);
  allPointsRef.current = allPoints;
  useEffect(() => editor.setShowAllPoints(allPoints), [editor, allPoints]);
  // Kovanın boşluk payı tercih olarak hatırlanır; panel doğrudan editörü değiştirir.
  useEffect(() => editor.setFillGap(readPreference<FillGap>("fillGap", "small")), [editor]);
  useEffect(() => writePreference("fillGap", editorState.fillGap), [editorState.fillGap]);
  // Kalem ayarları (v2.9): basınç eğrisi ve yatıklık.
  useEffect(
    () => editor.setPen({ ...DEFAULT_PEN, ...readPreference<Partial<PenSettings>>("pen", {}) }),
    [editor],
  );
  useEffect(() => writePreference("pen", editorState.pen), [editorState.pen]);
  useEffect(
    () => editor.subscribeNotice((text) => setNotice({ kind: "info", text: translate(text) })),
    [editor],
  );

  useEffect(
    () =>
      startAutosave(
        store,
        (at) => setSaveStatus({ kind: "saved", at }),
        () => setSaveStatus({ kind: "error" }),
      ),
    [store],
  );

  /**
   * Güncellemeyi indirip kurar ve kare'yi yeniden başlatır (v2.25); ilerleme bildirimde. Kurulamazsa
   * sürüm sayfasına götüren hata bildirimi.
   */
  const installUpdate = useCallback((update: InstallableUpdate) => {
    const progress = (fraction: number | null) =>
      setNotice({
        kind: "info",
        persistent: true,
        text:
          fraction === null
            ? t("Downloading kare {version}…", { version: update.version })
            : t("Downloading kare {version}… {percent}%", {
                version: update.version,
                percent: Math.round(fraction * 100),
              }),
      });
    progress(null);
    update.install(progress).catch(() =>
      setNotice({
        kind: "error",
        text: t("Couldn't install the update. Download it from the Releases page."),
        action: {
          label: t("Download"),
          run: () => void openReleasePage(`${RELEASES_URL}latest`),
        },
      }),
    );
  }, []);

  /** Denetimin sonucunu gösterir; `manual` ise güncel ya da hata da söylenir. */
  const showUpdateOffer = useCallback(
    (offer: UpdateOffer, manual: boolean) => {
      if (offer.kind === "install") {
        setNotice({
          kind: "info",
          text: t("kare {version} is available.", { version: offer.update.version }),
          action: { label: t("Install and Restart"), run: () => installUpdate(offer.update) },
        });
      } else if (offer.kind === "page") {
        setNotice(updateNotice(offer.release));
      } else if (manual && offer.kind === "latest") {
        setNotice({
          kind: "info",
          text: t("kare {version} is the latest version.", { version: __APP_VERSION__ }),
        });
      } else if (manual) {
        setNotice({ kind: "error", text: t("Couldn't check for updates.") });
      }
    },
    [installUpdate],
  );

  // Güncelleme (v2.25): masaüstünde günde en çok bir kez, sessizce (ağ yoksa bir şey söylenmez).
  useEffect(() => {
    if (!isDesktopApp() || !autoCheckDue()) return;
    markChecked();
    void findUpdateOffer(__APP_VERSION__).then(
      (offer) => showUpdateOffer(offer, false),
      () => undefined,
    );
  }, [showUpdateOffer]);

  // Bilgi bildirimleri kendiliğinden kaybolur; hatalar kullanıcı kapatana kadar kalır.
  useEffect(() => {
    if (notice?.kind !== "info" || notice.action || notice.persistent) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    document.title = `${dirty ? "• " : ""}${projectFile?.name ?? doc.meta.name} — kare`;
  }, [dirty, projectFile, doc.meta.name]);

  // Sayfa yenilenince geri gelen çalışma kaydedilmemişse New/Open yine sorsun (v2.15.3).
  useEffect(() => {
    void rememberUnsaved(dirty);
  }, [dirty]);

  /** Dosya işlemleri üst üste binmesin; beklenmeyen hatalar bildirime dönsün. */
  const runFileTask = useCallback(async (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
    } catch (error) {
      setNotice({
        kind: "error",
        text: t("Something went wrong: {error}", { error: String(error) }),
      });
    } finally {
      busy.current = false;
    }
  }, []);

  /**
   * Başka bir dokümana geçer (yeni, açılan dosya ya da örnek): oynatma durur, aksiyon düzenleme
   * kapanır, kare 0'a ve seçim sıfırlanır; geri alma geçmişi yeni dokümanla başlar.
   */
  const loadDocument = useCallback(
    (next: KareDocument, file: ProjectFile | null) => {
      stopPlayback();
      editor.setEditingAction(null);
      store.reset(next);
      editor.setFrame(0);
      editor.clearSelection();
      const top = next.layers.at(-1);
      if (top) editor.setActiveLayer(top.id);
      setProjectFile(file);
      setSavedDoc(next);
      // Yeni ya da açılan belge sayfaya sığdırılır (v2.16); sahne bir sonraki çizimde gelir.
      requestAnimationFrame(() => requestAnimationFrame(() => canvasApi.current?.fit()));
    },
    [store, editor, stopPlayback],
  );

  /** Kaydedilmemiş değişiklik varsa sorar; devam edilecekse `true`. */
  const confirmDiscard = useCallback(
    (question: string) =>
      store.getState().doc === savedDocRef.current
        ? Promise.resolve(true)
        : askConfirm(`${t("You have unsaved changes.")} ${question}`, {
            confirm: t("Discard changes"),
          }),
    [store],
  );

  /** Dosyaya yazar; kaydedildiyse `true` (kullanıcı vazgeçerse `false`). */
  const writeProject = useCallback(
    async (saveAs: boolean): Promise<boolean> => {
      const current = store.getState().doc;
      const file = await saveProjectFile(current, saveAs ? null : projectFile, projectFile);
      if (!file) return false;
      setProjectFile(file);
      setSavedDoc(current);
      // Pencere kapatılırken kaydedildikten hemen sonra yeniden çizim beklenmeden okunur.
      savedDocRef.current = current;
      setNotice({
        kind: "info",
        text:
          file.handle || file.path
            ? t("Saved {file}.", { file: file.name })
            : t(
                "Downloaded {file}. This browser can't save over a file, so each Save downloads a new copy.",
                { file: file.name },
              ),
      });
      return true;
    },
    [store, projectFile],
  );

  const save = useCallback(
    (saveAs: boolean) =>
      runFileTask(async () => {
        await writeProject(saveAs);
      }),
    [writeProject, runFileTask],
  );

  /** `pick` ile seçilen/verilen dosyayı açar; kaydedilmemiş değişiklik varsa önce sorar. */
  const openWith = useCallback(
    (pick: () => Promise<{ result: OpenResult; file: ProjectFile } | null>) =>
      runFileTask(async () => {
        if (!(await confirmDiscard(t("Open another file anyway?")))) return;
        const opened = await pick();
        if (!opened) return;
        if (!opened.result.ok) {
          setNotice({
            kind: "error",
            text: `${t("Couldn't open {file}.", { file: opened.file.name })}\n${translate(opened.result.error)}`,
          });
          return;
        }
        loadDocument(opened.result.doc, opened.file);
        setNotice({ kind: "info", text: t("Opened {file}.", { file: opened.file.name }) });
      }),
    [confirmDiscard, loadDocument, runFileTask],
  );

  /** Örnek projeyi kaydedilmemiş yeni bir proje olarak açar. */
  const openExample = useCallback(
    (example: KareDocument, hint: string) =>
      runFileTask(async () => {
        if (!(await confirmDiscard(t("Open the example anyway?")))) return;
        loadDocument(example, null);
        setNotice({ kind: "info", text: hint });
      }),
    [confirmDiscard, loadDocument, runFileTask],
  );

  // Yüklü uygulamada bir .kare dosyasına çift tıklanınca o dosyayı aç.
  // Masaüstü uygulamasında pencere kapatılırken kaydedilmemiş değişikliği sor (v2.23).
  const writeProjectRef = useRef(writeProject);
  writeProjectRef.current = writeProject;
  useEffect(
    () =>
      guardWindowClose(async () => {
        const current = store.getState().doc;
        if (current !== savedDocRef.current) {
          stopPlayback();
          const choice = await askChoice(
            `${t("You have unsaved changes.")} ${t("Save them before closing kare?")}`,
            { confirm: t("Save"), alternate: t("Don't save") },
          );
          if (choice === "cancel") return false;
          if (choice === "confirm") {
            try {
              if (!(await writeProjectRef.current(false))) return false;
            } catch (error) {
              setNotice({
                kind: "error",
                text: t("Something went wrong: {error}", { error: String(error) }),
              });
              return false;
            }
          }
        }
        // Kaydetmeden kapatılsa da çalışma otomatik kayıtta kalsın: yeniden açınca geri gelir.
        await saveDraft(store.getState().doc);
        return true;
      }),
    [store, stopPlayback],
  );

  const openWithRef = useRef(openWith);
  openWithRef.current = openWith;
  useEffect(() => {
    onLaunchFiles((load) => void openWithRef.current(load));
  }, []);

  const closeTour = useCallback(() => {
    setTouring(false);
    writePreference("tourSeen", true);
  }, []);

  /** Kare kare: etkin switch'e bu karede yeni (veya görünenin kopyası) çizim; onu etkin yap. */
  const addDrawing = useCallback(
    (copyCurrent: boolean) => {
      const current = store.getState().doc;
      const switchId = activeSwitchId(current, editor.getState().activeLayerId);
      // Aksiyon düzenlenirken çizim ana animasyona yanlış karede yazılırdı.
      if (switchId === null || editor.getState().actionId !== null) return;
      stopPlayback();
      // Switch'in kendi zamanı (Time bölümü) varsa anahtar katmanın karesine yazılır.
      const frame = layerKeyFrame(current, switchId, editor.getState().frame);
      const { command, layerId } = addDrawingAtFrame(current, switchId, frame, { copyCurrent });
      store.execute(command);
      editor.setActiveLayer(layerId);
    },
    [store, editor, stopPlayback],
  );

  /** Ses dosyası seçtirip 0. kareden başlayan ses izi olarak ekler. */
  const importAudio = useCallback(
    () =>
      runFileTask(async () => {
        const file = await pickAudioFile();
        if (!file) return;
        const large = largeFileMessage(file);
        if (large) {
          setNotice({ kind: "error", text: large });
          return;
        }
        const src = await readAsDataUrl(file);
        const buffer = await audioEngine.decode(src);
        if (!buffer) {
          setNotice({
            kind: "error",
            text: t("Couldn't play {file}. Try MP3, WAV or OGG.", { file: file.name }),
          });
          return;
        }
        const current = store.getState().doc;
        store.execute(addAudioTrack(current, createAudioTrack(file.name, src)));
        const frames = Math.ceil(buffer.duration * current.meta.fps);
        if (
          frames > current.meta.duration &&
          (await askConfirm(
            t(
              "The audio is longer than the animation ({frames} frames). Make the animation that long?",
              {
                frames,
              },
            ),
            { confirm: t("Make it longer"), cancel: t("Keep length") },
          ))
        ) {
          store.execute(updateMeta(store.getState().doc, { duration: frames }));
        }
        setNotice({ kind: "info", text: t("Imported {file}.", { file: file.name }) });
      }),
    [store, runFileTask],
  );

  /**
   * SVG ya da PSD dosyasını içe aktarır: dosya adıyla bir grup (SVG'de kök grupları vektör
   * katmanları, PSD'de katmanları resim katmanları), sayfaya sığdırılıp ortalanır ve etkin
   * katmanın üstüne eklenir (tek undo adımı).
   */
  /** Yeniden içe aktarmanın hedefi: etkin katmanın en üstteki kapsayıcısı (içe aktarılan kök). */
  const reimportTarget = useCallback((): Layer | null => {
    const activeId = editor.getState().activeLayerId;
    if (activeId === null) return null;
    const location = locateLayer(store.getState().doc.layers, activeId);
    if (!location) return null;
    const root = location.ancestors[0] ?? location.layer;
    return "children" in root ? root : null;
  }, [store, editor]);

  /**
   * PSD'yi yeniden içe aktarır (v2.3): seçili içe aktarmayı güncel dosyadan günceller; kemikler,
   * bağlar ve animasyon korunur. Pencere değişiklikleri önceden gösterir.
   */
  const reimportPsd = useCallback(
    () =>
      runFileTask(async () => {
        const target = reimportTarget();
        if (!target) {
          setNotice({
            kind: "error",
            text: t("Select the imported PSD group (or a layer inside it) first."),
          });
          return;
        }
        const file = await pickFile(".psd,image/vnd.adobe.photoshop");
        if (!file) return;
        const large = largeFileMessage(file);
        if (large) {
          setNotice({ kind: "error", text: large });
          return;
        }
        const name = file.name.replace(/.psd$/i, "");
        const psd = await import("./import/psd");
        const { reimportPsd: merge, reportText } = await import("./import/reimport");
        const read = psd.readPsdFile(await file.arrayBuffer());
        if (!read.ok) {
          setNotice({
            kind: "error",
            text: `${t("Couldn't read {file}.", { file: file.name })} ${translate(read.error)}`,
          });
          return;
        }
        type Plan = { result: Reimport } | { error: string };
        const plan = (options: { skipHidden?: boolean }): Plan => {
          const built = psd.buildPsdImport(read.file, name, options);
          if (!built.ok) return { error: built.error };
          const result = merge(store.getState().doc, target.id, built.result, file.name);
          return result ? { result } : { error: t("Nothing to update.") };
        };
        const { askPsdImport } = await import("./components/PsdImportDialog");
        const options = await askPsdImport(file.name, name, read.file, {
          targetName: target.name,
          describe: (o) => {
            const p = plan(o);
            return "result" in p ? { lines: reportText(p.result.report) } : p;
          },
        });
        if (!options) return;
        const p = plan(options);
        if (!("result" in p)) {
          setNotice({
            kind: "error",
            text: `${t("Couldn't update from {file}.", { file: file.name })} ${translate(p.error)}`,
          });
          return;
        }
        store.execute(p.result.command);
        setNotice({
          kind: "info",
          text: t("Updated {layer} from {file}: {changes}.", {
            layer: target.name,
            file: file.name,
            changes: reportText(p.result.report).join("; "),
          }),
        });
      }),
    [store, runFileTask, reimportTarget],
  );

  const importArt = useCallback(
    (kind: "svg" | "psd") =>
      runFileTask(async () => {
        const file = await pickFile(
          kind === "svg" ? ".svg,image/svg+xml" : ".psd,image/vnd.adobe.photoshop",
        );
        if (!file) return;
        const large = largeFileMessage(file);
        if (large) {
          setNotice({ kind: "error", text: large });
          return;
        }
        const name = file.name.replace(/.(svg|psd)$/i, "");
        let result;
        if (kind === "svg") {
          result = importSvg(await file.text(), name);
        } else {
          // PSD (v2.3): önce okunur, pencere neyin kurulacağını gösterir, sonra kurulur.
          const psd = await import("./import/psd");
          const read = psd.readPsdFile(await file.arrayBuffer());
          if (!read.ok) {
            setNotice({
              kind: "error",
              text: `${t("Couldn't import {file}.", { file: file.name })} ${translate(read.error)}`,
            });
            return;
          }
          const { askPsdImport } = await import("./components/PsdImportDialog");
          const options = await askPsdImport(file.name, name, read.file);
          if (!options) return;
          result = psd.buildPsdImport(read.file, name, options);
        }
        if (!result.ok) {
          setNotice({
            kind: "error",
            text: `${t("Couldn't import {file}.", { file: file.name })} ${translate(result.error)}`,
          });
          return;
        }
        const current = store.getState().doc;
        const { layer, width, height, warnings } = result.result;
        const placed = { ...layer, transform: fitToPage(current.meta, width, height) };
        const activeId = editor.getState().activeLayerId;
        const location = activeId === null ? null : locateLayer(current.layers, activeId);
        const parentId = location?.parent?.id ?? null;
        const index = location ? location.index + 1 : current.layers.length;
        store.execute(
          addLayer(current, placed, parentId, index, kind === "svg" ? "Import SVG" : "Import PSD"),
        );
        editor.setActiveLayer(placed.id);
        // Etiketlerden iskelet kurulduysa (v2.3): kemiklerin yeri 0. karede düzeltilebilir.
        const rig =
          placed.type === "bone"
            ? t(
                placed.bones.length === 1
                  ? "It has {n} bone: fix their places on frame 0, pose them on later frames."
                  : "It has {n} bones: fix their places on frame 0, pose them on later frames.",
                { n: placed.bones.length },
              )
            : null;
        setNotice({
          kind: "info",
          text: [
            t("Imported {file}.", { file: file.name }),
            ...(rig ? [rig] : []),
            ...warnings.map(translate),
          ].join(" "),
        });
      }),
    [store, editor, runFileTask],
  );

  /**
   * Video (v2.25): bir video seçtirir, seçenekleri sorar, kareleri belgenin kare hızında okur
   * ve resim dizisi gibi tek bir raster katmanı ekler.
   */
  const importVideo = useCallback(
    () =>
      runFileTask(async () => {
        const [file] = await pickFiles("video/mp4,video/webm,video/quicktime,video/*");
        if (!file) return;
        let opened;
        try {
          opened = await openVideo(file);
        } catch (error) {
          setNotice({
            kind: "error",
            text: t(error instanceof Error ? error.message : String(error)),
          });
          return;
        }
        try {
          const name = videoName(file.name);
          const { fps, duration } = store.getState().doc.meta;
          const { askVideoImport } = await import("./components/VideoImportDialog");
          const options = await askVideoImport(
            name,
            opened.info,
            fps,
            editor.getState().frame,
            duration,
          );
          if (!options) return;
          const plan = videoFramePlan(
            opened.info.duration,
            fps,
            options.step,
            options.from,
            options.to,
          );
          const size = videoSize(opened.info.width, opened.info.height, options.half);
          let sources: string[];
          try {
            sources = await readVideoFrames(opened.video, plan.times, size, (done, total) => {
              if (done % 10 === 0 && done < total) {
                setNotice({
                  kind: "info",
                  text: t("Reading video frames… {done} of {total}", { done, total }),
                });
              }
            });
          } catch (error) {
            setNotice({
              kind: "error",
              text: t(error instanceof Error ? error.message : String(error)),
            });
            return;
          }
          if (sources.length === 0) return;
          const current = store.getState().doc;
          const activeId = editor.getState().activeLayerId;
          const location = activeId === null ? null : locateLayer(current.layers, activeId);
          const { command, layerId, endFrame } = importRasterSequence(current, {
            name,
            width: size.width,
            height: size.height,
            sources,
            startFrame: options.startFrame,
            hold: options.step,
            guide: options.guide,
            parentId: location?.parent?.id ?? null,
            index: location ? location.index + 1 : current.layers.length,
            transform: fitToPage(current.meta, size.width, size.height),
          });
          store.execute(command);
          editor.setActiveLayer(layerId);
          setNotice({
            kind: "info",
            text: [
              t("Imported {n} video frames as {name}.", { n: sources.length, name }),
              ...(plan.truncated
                ? [t("Only the first {max} frames were imported.", { max: sources.length })]
                : []),
              ...(endFrame > current.meta.duration
                ? [t("The document is now {n} frames long.", { n: endFrame })]
                : []),
              options.guide
                ? t("It's a guide layer: draw the clean lines on a new layer above it.")
                : "",
            ]
              .filter(Boolean)
              .join(" "),
          });
        } finally {
          opened.close();
        }
      }),
    [store, editor, runFileTask],
  );

  /**
   * Resim dizisi (v2.23): kaba animasyonun karelerini seçtirir, sıralar, seçenekleri sorar,
   * resimleri aynı boyutta çizimlere çevirir ve tek bir raster katmanı ekler.
   */
  const importSequence = useCallback(
    () =>
      runFileTask(async () => {
        const chosen = await pickFiles("image/png,image/jpeg");
        if (chosen.length === 0) return;
        const files = sequenceOrder(chosen);
        const name = sequenceName(files.map((f) => f.name));
        const { askSequenceImport } = await import("./components/SequenceImportDialog");
        const options = await askSequenceImport(
          name,
          files.map((f) => f.name),
          editor.getState().frame,
          store.getState().doc.meta.duration,
        );
        if (!options) return;
        let loaded;
        try {
          loaded = await loadSequence(files, (done, total) => {
            if (done % 10 === 0 && done < total) {
              setNotice({
                kind: "info",
                text: t("Importing images… {done} of {total}", { done, total }),
              });
            }
          });
        } catch (error) {
          setNotice({
            kind: "error",
            text: error instanceof Error ? error.message : String(error),
          });
          return;
        }
        const current = store.getState().doc;
        const activeId = editor.getState().activeLayerId;
        const location = activeId === null ? null : locateLayer(current.layers, activeId);
        const { command, layerId, endFrame } = importRasterSequence(current, {
          name,
          width: loaded.width,
          height: loaded.height,
          sources: loaded.sources,
          startFrame: options.startFrame,
          hold: options.hold,
          guide: options.guide,
          parentId: location?.parent?.id ?? null,
          index: location ? location.index + 1 : current.layers.length,
          transform: fitToPage(current.meta, loaded.width, loaded.height),
        });
        store.execute(command);
        editor.setActiveLayer(layerId);
        const extended = endFrame > current.meta.duration;
        setNotice({
          kind: "info",
          text: [
            t(
              files.length === 1
                ? "Imported {n} image as {name}."
                : "Imported {n} images as {name}.",
              {
                n: files.length,
                name,
              },
            ),
            ...(loaded.resized > 0
              ? [
                  loaded.resized === 1
                    ? t("1 image had a different size and was fitted to the first one.")
                    : t("{n} images had a different size and were fitted to the first one.", {
                        n: loaded.resized,
                      }),
                ]
              : []),
            ...(extended ? [t("The document is now {n} frames long.", { n: endFrame })] : []),
            options.guide
              ? t("It's a guide layer: draw the clean lines on a new layer above it.")
              : "",
          ]
            .filter(Boolean)
            .join(" "),
        });
      }),
    [store, editor, runFileTask],
  );

  /** Sonraki (1) veya önceki (-1) işaretçinin karesine git. */
  const jumpToMarker = useCallback(
    (direction: 1 | -1) => {
      const { frame } = editor.getState();
      const frames = sortedMarkers(store.getState().doc).map((m) => m.frame);
      const target =
        direction > 0 ? frames.find((f) => f > frame) : frames.reverse().find((f) => f < frame);
      if (target === undefined) return;
      stopPlayback();
      editor.setFrame(target);
    },
    [store, editor, stopPlayback],
  );

  // Yüzen paneller (v2.2): açık olanlar (sonuncusu üstte) ve tarayıcıda hatırlanan konumları.
  const [openPanels, setOpenPanels] = useState<FloatingPanelId[]>([]);
  const [panelPositions, setPanelPositions] = usePreference<
    Partial<Record<FloatingPanelId, PanelPosition>>
  >("floatingPanels", {});
  const panelPositionsRef = useRef(panelPositions);
  panelPositionsRef.current = panelPositions;
  /**
   * Etkin katmanı bir üste / alta alma komutu (v2.12); yapılamıyorsa `null`. Aksiyon
   * düzenlerken asıl sıra değişir (sıra anahtarı yalnızca ana zaman çizelgesinde).
   */
  const layerStep = useCallback(
    (delta: 1 | -1) => {
      const { activeLayerId, actionId, frame } = editor.getState();
      if (activeLayerId === null) return null;
      return stepLayer(
        editStore.getState().doc,
        activeLayerId,
        delta,
        actionId === null ? frame : null,
      );
    },
    [editor, editStore],
  );
  /** Paneli açar; açıksa öne getirir. */
  const openPanel = useCallback((id: FloatingPanelId) => {
    setOpenPanels((list) => [...list.filter((p) => p !== id), id]);
  }, []);

  const actions = useMemo(
    () =>
      createAppActions({
        store,
        editor,
        clipboard,
        file: {
          newDocument: () =>
            void runFileTask(async () => {
              if (!(await confirmDiscard(t("Start a new document anyway?")))) return;
              loadDocument(createDocument({ name: t("Untitled project") }), null);
              setNotice({ kind: "info", text: t("New document.") });
            }),
          open: () => void openWith(openProjectFile),
          save: () => void save(false),
          saveAs: () => void save(true),
          documentSettings: () => setDialog("document"),
          importAudio: () => void importAudio(),
          importSvg: () => void importArt("svg"),
          importPsd: () => void importArt("psd"),
          importSequence: () => void importSequence(),
          importVideo: () => void importVideo(),
          reimportPsd: () => void reimportPsd(),
          canReimportPsd: () => reimportTarget() !== null,
          export: () => {
            stopPlayback();
            setDialog("export");
          },
          preview: () =>
            void runFileTask(async () => {
              // Oynatıcı aynı tarayıcı kaydını okur; önce en güncel hali yaz.
              const current = store.getState().doc;
              await saveDraft(current);
              await openPreviewWindow(current.meta.name);
            }),
        },
        playback: { toggle: togglePlayback, stop: stopPlayback },
        markers: {
          add: () => {
            const current = store.getState().doc;
            const marker = createMarker(editor.getState().frame);
            store.execute(addMarker(current, marker));
            setEditingMarker(marker.id);
          },
          next: () => jumpToMarker(1),
          previous: () => jumpToMarker(-1),
          // İşaretçiler ana zaman çizelgesindedir; aksiyon düzenlerken kullanılmaz.
          canAdd: () => editor.getState().actionId === null,
          any: () => editor.getState().actionId === null && store.getState().doc.markers.length > 0,
        },
        frameByFrame: {
          canAdd: () =>
            editor.getState().actionId === null &&
            activeSwitchId(store.getState().doc, editor.getState().activeLayerId) !== null,
          add: addDrawing,
          flip: (direction) => {
            stopPlayback();
            flip.press(direction);
          },
          canFlip: () => {
            const id = editor.getState().activeLayerId;
            return id !== null && hasDrawings(editStore.getState().doc, id);
          },
          autoColor: (following) => {
            const { activeLayerId, frame, actionId, fillGap } = editor.getState();
            if (activeLayerId === null || actionId !== null) return;
            stopPlayback();
            const current = store.getState().doc;
            const nothing = () =>
              setNotice({
                kind: "info",
                text: t(
                  "Nothing to color: the previous drawing has no fills (Paint Bucket), or no empty area here matches one.",
                ),
              });
            const done = (areas: number, drawings: number) =>
              setNotice({
                kind: "info",
                text: following
                  ? t("Colored {areas} areas in {drawings} drawings.", { areas, drawings })
                  : t("Colored {areas} areas.", { areas }),
              });
            // Raster katmanı (v2.25): pikseller tuvalle işlenir, sonuç tek komut.
            const rasterLayer = findLayer(current, activeLayerId);
            if (rasterLayer?.type === "raster") {
              const steps = rasterAutoColorPlan(current, activeLayerId, frame, following);
              if (steps.length === 0) {
                nothing();
                return;
              }
              // Boşluk payı katman pikseli (boya kovasındaki ekran pikseli değeri).
              autoColorRasterLayer(rasterLayer, steps, FILL_GAP_PX[fillGap]).then(
                (result) => {
                  if (result.sources.size === 0) {
                    nothing();
                    return;
                  }
                  // Bu arada katman değişmiş olabilir: en güncel belgeye yazılır.
                  const now = store.getState().doc;
                  if (findLayer(now, activeLayerId)?.type !== "raster") return;
                  store.execute(setRasterDrawingSources(now, activeLayerId, result.sources));
                  done(result.filled, result.drawings);
                },
                () => setNotice({ kind: "error", text: t("Couldn't paint on this layer.") }),
              );
              return;
            }
            // Boşluk payı boya kovasınınki (ekran pikseli yerine ızgara hücresi).
            const options = { gapCells: FILL_GAP_PX[fillGap] };
            const result = following
              ? autoColorFollowing(current, activeLayerId, frame, options)
              : autoColorFromPrevious(current, activeLayerId, frame, options);
            if (!result.command) {
              nothing();
              return;
            }
            store.execute(result.command);
            done(result.filled, result.drawings);
          },
          canAutoColor: () => {
            const { activeLayerId, actionId } = editor.getState();
            return (
              actionId === null &&
              activeLayerId !== null &&
              canAutoColor(store.getState().doc, activeLayerId)
            );
          },
        },
        view: {
          fit: () => canvasApi.current?.fit(),
          zoomBy: (factor: number) => canvasApi.current?.zoomBy(factor),
          actualSize: () => canvasApi.current?.actualSize(),
          rotate: (degrees) => canvasApi.current?.rotateBy(degrees),
          resetRotation: () => canvasApi.current?.resetRotation(),
          toggleTheme: theme.toggle,
          useSystemTheme: theme.useSystem,
          togglePerfStats: () => setPerfStats(!perfStatsRef.current),
          toggleGpu: () => setGpuDrawing(!gpuDrawingRef.current),
          toggleTabletLayout: () => setTabletPreference(toggledTabletPreference(tabletRef.current)),
          toggleLeftHanded: () => setLeftHanded(!leftHandedRef.current),
          toggleOnion: () => setOnion({ ...onionRef.current, enabled: !onionRef.current.enabled }),
          toggleGrid: () => {
            const show = !gridRef.current.show;
            // Görünmeyen ızgaraya yapışmak şaşırtır: gizlerken snap da kapanır.
            setGrid({ ...gridRef.current, show, snap: show });
            setNotice({
              kind: "info",
              text: show ? t("Grid on, snapping to it.") : t("Grid hidden."),
            });
          },
          toggleSnap: () => {
            const snap = !gridRef.current.snap;
            setGrid({ ...gridRef.current, snap });
            setNotice({
              kind: "info",
              text: snap ? t("Snap to grid on.") : t("Snap to grid off."),
            });
          },
          toggleAllPoints: () => {
            const show = !allPointsRef.current;
            setAllPoints(show);
            setNotice({
              kind: "info",
              text: show
                ? t("All points of the active layer are shown.")
                : t("Points show only on the selected shape and the one under the pointer."),
            });
          },
          toggleMotionPath: () => {
            const show = !motionPathRef.current;
            setMotionPath(show);
            setNotice({
              kind: "info",
              text: show
                ? t(
                    "Motion path on: the active layer's pivot (or the selected bone's tip) frame by frame.",
                  )
                : t("Motion path hidden."),
            });
          },
          commandPalette: () => setDialog((d) => (d === "palette" ? null : "palette")),
        },
        window: {
          togglePanel: () =>
            tabletRef.current
              ? setDrawerOpen((open) => !open)
              : updateLayout({ showPanel: !layoutRef.current.showPanel }),
          toggleTimeline: () => updateLayout({ showTimeline: !layoutRef.current.showTimeline }),
          toggleHistory: () => {
            const { showHistory, showPanel } = layoutRef.current;
            // Geçmiş yan panelin içinde; gizliyse panel de açılır. Tablette panel çekmecededir
            // (v2.10.1): çekmece kapalıysa açılır ve geçmiş gösterilir.
            const shown = tabletRef.current ? drawerOpenRef.current : showPanel;
            updateLayout({ showHistory: !showHistory || !shown, showPanel: true });
            if (tabletRef.current) setDrawerOpen(true);
          },
          toggleLibrary: () => {
            const { showLibrary, showPanel } = layoutRef.current;
            // Kütüphane yan panelin içinde; gizliyse panel de açılır (tablette çekmece).
            const shown = tabletRef.current ? drawerOpenRef.current : showPanel;
            updateLayout({ showLibrary: !showLibrary || !shown, showPanel: true });
            if (tabletRef.current) setDrawerOpen(true);
          },
          resetLayout: () => setLayout(DEFAULT_LAYOUT),
        },
        panels: {
          open: (id) => openPanel(id),
        },
        exposureSheet: () => {
          stopPlayback();
          setDialog("xsheet");
        },
        layers: layerOps,
        layerOrder: {
          step: (delta) => {
            const command = layerStep(delta);
            if (command) editStore.execute(command);
          },
          canStep: (delta) => layerStep(delta) !== null,
        },
        help: {
          shortcuts: () => setDialog("shortcuts"),
          tour: () => setTouring(true),
          openExample: (id) => {
            const example = EXAMPLES.find((e) => e.id === id);
            if (example) void openExample(example.create(), example.hint);
          },
          canCheckUpdates: isDesktopApp,
          checkUpdates: () => {
            markChecked();
            void findUpdateOffer(__APP_VERSION__).then(
              (offer) => showUpdateOffer(offer, true),
              () => showUpdateOffer({ kind: "failed" }, true),
            );
          },
          toggleAutoUpdates: () => {
            const on = !autoCheckEnabled();
            setAutoCheck(on);
            setNotice({
              kind: "info",
              text: on
                ? t("kare checks for a new version once a day.")
                : t("kare no longer checks for new versions by itself."),
            });
          },
        },
        notify: (text) => setNotice({ kind: "info", text }),
      }),
    [
      store,
      showUpdateOffer,
      editStore,
      layerOps,
      flip,
      importSequence,
      importVideo,
      layerStep,
      openPanel,
      editor,
      clipboard,
      openWith,
      openExample,
      confirmDiscard,
      loadDocument,
      save,
      runFileTask,
      togglePlayback,
      stopPlayback,
      theme.toggle,
      theme.useSystem,
      updateLayout,
      setLayout,
      setPerfStats,
      setGpuDrawing,
      setTabletPreference,
      setLeftHanded,
      setOnion,
      setGrid,
      setMotionPath,
      setAllPoints,
      addDrawing,
      importAudio,
      importArt,
      reimportPsd,
      reimportTarget,
      jumpToMarker,
    ],
  );

  // Onion skin oynatma sırasında gösterilmez (hem dikkat dağıtır hem yavaşlatır).
  const ghosts = useMemo(() => {
    const { activeLayerId, frame } = editorState;
    if (!onion.enabled || playback.playing || activeLayerId === null) return [];
    return onionSkin(editDoc, frame, activeLayerId, onion.frames, {
      mode: onion.mode,
      layers: onion.layers,
    }).map((ghost) => ({
      scene: ghost.scene,
      // Etkin katmanın altına: opak bir arka plan hayaletleri örtmesin (v2.23).
      under: onionRootId(editDoc, activeLayerId) ?? undefined,
      color: ghost.offset < 0 ? onion.beforeColor : onion.afterColor,
      // Uzaklaştıkça soluklaşır.
      opacity: ghostOpacity(onion, ghost.offset),
      outline: onion.outline,
    }));
  }, [editDoc, editorState, onion, playback.playing]);

  // Oynatma dışında kare değişince o karenin sesinden kısa bir parça çal (ağız senkronu için).
  const scrubFrame = useRef(editorState.frame);
  useEffect(() => {
    if (scrubFrame.current === editorState.frame) return;
    scrubFrame.current = editorState.frame;
    // Aksiyonun karesi ana zaman çizelgesinin karesi değildir; aksiyon düzenlerken ses çalınmaz.
    if (playback.playing || editorState.actionId !== null) return;
    audioEngine.scrub(doc.audio, doc.meta.fps, editorState.frame);
  }, [editorState.frame, editorState.actionId, playback.playing, doc.audio, doc.meta.fps]);

  // Ses dosyaları önceden çözülsün ki oynatma hemen sesle başlasın.
  useEffect(() => {
    for (const track of doc.audio) void audioEngine.decode(track.src);
  }, [doc.audio]);

  const keymap = useMemo(() => shortcutMap(actions, overrides), [actions, overrides]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      // Açık bir iletişim kutusu klavyeyi kendisi yönetir; yalnızca palet kısayolu geçer.
      const modalOpen = document.querySelector('[aria-modal="true"]') !== null;
      const typing = isTypingTarget(e.target, e.key);
      const shortcut = eventToShortcut(e);
      const action = shortcut ? keymap.get(shortcut) : undefined;
      if (modalOpen && action?.id !== "view.commandPalette") return;

      // Ctrl+[ / Ctrl+] (Raise/Lower Layer, v2.12) fırça boyutunun [ ] tuşlarına gitmesin.
      // Türkçe klavyede AltGr (Ctrl+Alt) ile yazılan [ ] araçta kalır.
      const layerOrderKey =
        (e.key === "[" || e.key === "]") && (e.ctrlKey || e.metaKey) && !e.altKey;
      // Önce araca özgü tuşlar (ok tuşlarıyla kaydırma, Kalem'de Esc ile iptal...).
      if (!typing && !modalOpen && !layerOrderKey) {
        const handled = editor.keyDown({
          key: e.key,
          shiftKey: e.shiftKey,
          altKey: e.altKey,
          modKey: e.ctrlKey || e.metaKey,
        });
        if (handled) {
          e.preventDefault();
          return;
        }
      }
      if (!action || (typing && !action.global)) return;
      // Işık masası: tuş bırakılınca (uzun basıldıysa) geri dönmek için hangi tuş (v2.23).
      if (FLIP_ACTIONS.has(action.id) && !e.repeat) flipKey.current = e.code;
      // Basılı tutulan tuş yalnızca kare/araç gezintisini tekrarlar; Save, Open, New gibi
      // eylemler bir kez çalışır.
      if (e.repeat && !action.repeat) {
        e.preventDefault();
        return;
      }
      // Butona odaklanmışken Enter o butona basar; eylemi tetiklemesin.
      if (e.key === "Enter" && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (action.enabled?.() ?? true) action.run();
    };
    // Space oynat / duraklat kısayoludur: odaktaki düğme bırakınca ayrıca tıklanmasın.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && e.target instanceof HTMLButtonElement) e.preventDefault();
      if (flipKey.current !== null && e.code === flipKey.current) {
        flipKey.current = null;
        flip.release();
      }
    };
    // Pencere odağı kaybedilince (tuş bırakılmasını göremeyiz) geçiş biter.
    const onBlur = () => {
      flipKey.current = null;
      flip.release();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [editor, keymap, flip]);

  const menus = buildMenus(actions, overrides);
  const toolShortcut = (toolId: string) =>
    (overrides[`tool.${toolId}`] ?? actions.find((a) => a.id === `tool.${toolId}`)?.shortcuts)?.[0];

  const timelineHeight = !layout.showTimeline
    ? 0
    : !tablet
      ? layout.timelineHeight
      : timelineExpanded
        ? Math.max(EXPANDED_TIMELINE_MIN, layout.timelineHeight)
        : COLLAPSED_TIMELINE_HEIGHT;
  const appStyle = {
    "--panel-width": `${layout.showPanel ? layout.panelWidth : 0}px`,
    "--timeline-height": `${timelineHeight}px`,
  } as React.CSSProperties;
  const appClass = ["app", tablet && "tablet", tablet && leftHanded && "left-handed"]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={appClass} style={appStyle}>
      <TopBar
        store={store}
        state={state}
        saveStatus={saveStatus}
        fileName={projectFile?.name ?? null}
        dirty={dirty}
        menus={menus}
      />
      {tablet ? (
        <TabletStrip
          editor={editor}
          editorState={editorState}
          tools={editor.tools.list()}
          shortcutFor={toolShortcut}
          canUndo={state.past.length > 0}
          canRedo={state.future.length > 0}
          onUndo={store.undo}
          onRedo={store.redo}
        />
      ) : (
        <Toolbar
          tools={editor.tools.list()}
          activeId={editorState.toolId}
          onSelect={editor.setTool}
          shortcutFor={toolShortcut}
        />
      )}
      <OptionsBar
        doc={editDoc}
        store={editStore}
        mainDoc={doc}
        mainStore={store}
        editor={editor}
        editorState={editorState}
        {...(tablet
          ? { layers: { open: drawerOpen, onToggle: () => setDrawerOpen(!drawerOpen) } }
          : {})}
      />
      <CanvasView
        scene={scene}
        editor={editor}
        toolCursor={activeTool.cursor}
        theme={theme.resolved}
        apiRef={canvasApi}
        showStats={perfStats}
        gpuDrawing={gpuDrawing}
        onUndo={store.undo}
        onRedo={store.redo}
        banner={
          editorState.symbolId !== null
            ? symbolBanner(doc, editorState.symbolId, editor.symbolTrail())
            : editorState.actionId !== null
              ? actionBanner(doc, editorState.actionId, editorState.frame)
              : setupPoseBanner(doc, editorState.activeLayerId, editorState.frame)
        }
        ghosts={ghosts}
      />
      {(tablet ? drawerOpen : layout.showPanel) && (
        <div className={tablet ? "panel-column drawer" : "panel-column"}>
          {!tablet && (
            <Splitter
              orientation="vertical"
              label={t("Resize side panel")}
              className="panel-splitter"
              value={layout.panelWidth}
              min={220}
              max={560}
              direction={-1}
              onChange={(panelWidth) => updateLayout({ panelWidth })}
            />
          )}
          <SidePanel
            doc={editDoc}
            mainDoc={doc}
            mainStore={store}
            store={editStore}
            editor={editor}
            editorState={editorState}
            onAddDrawing={addDrawing}
            onOpenPanel={openPanel}
          />
          {layout.showLibrary && (
            <LibraryPanel doc={doc} store={store} editor={editor} editorState={editorState} />
          )}
          {layout.showHistory && <HistoryPanel state={state} store={store} />}
        </div>
      )}
      <LayerPanels
        open={openPanels}
        positions={panelPositions}
        onMove={(id, position) =>
          setPanelPositions({ ...panelPositionsRef.current, [id]: position })
        }
        onFocus={(id) =>
          setOpenPanels((list) =>
            list.at(-1) === id ? list : [...list.filter((p) => p !== id), id],
          )
        }
        onClose={(id) => setOpenPanels((list) => list.filter((p) => p !== id))}
        doc={editDoc}
        store={editStore}
        mainDoc={doc}
        mainStore={store}
        editor={editor}
        editorState={editorState}
      />
      {layout.showTimeline && (
        <div className="timeline-area">
          {tablet && (
            <button
              type="button"
              className="timeline-toggle"
              aria-expanded={timelineExpanded}
              aria-label={timelineExpanded ? t("Collapse timeline") : t("Expand timeline")}
              title={
                timelineExpanded
                  ? t("Collapse the timeline")
                  : t("Show layers and keys in the timeline")
              }
              onClick={() => setTimelineExpanded(!timelineExpanded)}
            >
              <Icon name="chevron-down" size={18} />
            </button>
          )}
          {!(tablet && !timelineExpanded) && (
            <Splitter
              orientation="horizontal"
              label={t("Resize timeline")}
              className="timeline-splitter"
              value={layout.timelineHeight}
              min={120}
              max={480}
              direction={-1}
              onChange={(timelineHeight) => updateLayout({ timelineHeight })}
            />
          )}
          <Timeline
            doc={editDoc}
            store={editStore}
            editor={editor}
            editorState={editorState}
            playback={playback}
            onion={onion}
            onOnionChange={setOnion}
            flip={{
              press: (direction) => {
                stopPlayback();
                flip.press(direction);
              },
              release: flip.release,
              available:
                editorState.activeLayerId !== null &&
                hasDrawings(editDoc, editorState.activeLayerId),
            }}
            onGrow={(pixels) =>
              updateLayout({ timelineHeight: Math.min(480, layout.timelineHeight + pixels) })
            }
            onEditMarker={setEditingMarker}
          />
        </div>
      )}
      {notice && (
        <div
          className={`notice ${notice.kind}`}
          role={notice.kind === "error" ? "alert" : "status"}
        >
          <span>{notice.text}</span>
          {notice.action && (
            <button
              type="button"
              className="primary"
              onClick={() => {
                notice.action?.run();
                setNotice(null);
              }}
            >
              {notice.action.label}
            </button>
          )}
          <button type="button" aria-label={t("Close")} onClick={() => setNotice(null)}>
            ×
          </button>
        </div>
      )}
      {dialog === "export" && <ExportDialog doc={doc} onClose={() => setDialog(null)} />}
      {dialog === "document" && (
        <DocumentDialog
          doc={doc}
          store={store}
          gridSize={grid.size}
          onGridSize={(size) => setGrid({ ...gridRef.current, size })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "palette" && (
        <CommandPalette actions={actions} overrides={overrides} onClose={() => setDialog(null)} />
      )}
      {dialog === "xsheet" && (
        <ExposureSheetDialog
          doc={doc}
          frame={editorState.frame}
          onFrame={(f) => {
            stopPlayback();
            editor.setFrame(f);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "shortcuts" && (
        <ShortcutsDialog
          actions={actions}
          overrides={overrides}
          onChange={setOverrides}
          onClose={() => setDialog(null)}
        />
      )}
      {editingMarker !== null && (
        <MarkerDialog
          key={editingMarker}
          doc={doc}
          store={store}
          markerId={editingMarker}
          onClose={() => setEditingMarker(null)}
        />
      )}
      {touring && <Tour onClose={closeTour} />}
    </div>
  );
}
