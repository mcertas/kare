import {
  addDrawingAtFrame,
  addRasterDrawing,
  findLayer,
  layerKeyFrame,
  createDocument,
  sortedMarkers,
  createDocumentStore,
  hasDrawings,
  neighborDrawingFrame,
  onionRootId,
  onionSkin,
  type Id,
  type KareDocument,
  stepLayer,
} from "@kare/core";
import {
  createDefaultTools,
  createEditingStore,
  createEditor,
  DEFAULT_GRID,
  DEFAULT_PEN,
  DEFAULT_PERSPECTIVE,
  type FillGap,
  type GridSettings,
  type PenSettings,
  type PerspectiveSettings,
  RASTER_BRUSH_TOOLS,
  type RasterBrushToolId,
} from "@kare/tools";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { shortcutMap, type ShortcutOverrides } from "./actions/actions";
import { buildMenus } from "./actions/appActions";
import { Icon } from "./components/Icon";
import { TabletStrip } from "./components/TabletStrip";
import {
  COLLAPSED_TIMELINE_HEIGHT,
  EXPANDED_TIMELINE_MIN,
  isTabletLayout,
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
import { EXPORT_FORMATS } from "./export/exporter";
import { HistoryPanel } from "./components/HistoryPanel";
import { MenuHost } from "./components/MenuHost";
import type { MenuServices } from "./menus/env";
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
import { type OpenResult } from "@kare/io";

import { guardWindowClose } from "./desktop";
import { isDesktopApp, onLaunchFiles, saveProjectFile, type ProjectFile } from "./files";
import { isTypingTarget } from "./keyboard";

import { createRasterPainter, createRasterSampler } from "./raster";
import { readPreference, usePreference, writePreference } from "./preferences";
import { DEFAULT_ONION, ghostOpacity, normalizeOnion } from "./onionSettings";
import { actionBanner, setupPoseBanner, symbolBanner } from "./setupPose";
import { useTheme } from "./theme";
import { t, translate, useLanguage } from "./i18n";
import { audioEngine } from "./audio/engine";

import { MarkerDialog } from "./components/TimelineTracks";
import { usePlayback } from "./usePlayback";

import {
  autoCheckDue,
  displayVersion,
  findUpdateOffer,
  markChecked,
  openReleasePage,
  RELEASES_URL,
  type InstallableUpdate,
  type Release,
  type UpdateOffer,
} from "./updates";

import { useImports } from "./useImports";
import { isBrushSetFile } from "./brushImportFlow";
import { useAppActions } from "./useAppActions";
import {
  type SaveStatus,
  type Notice,
  type Layout,
  activeSwitchId,
  DEFAULT_LAYOUT,
  type Dialog,
} from "./appState";

/** Yeni sürüm bildirimi: düğme sürüm sayfasını sistemin tarayıcısında açar. */
function updateNotice(release: Release): Notice {
  return {
    kind: "info",
    text: t("kare {version} is available.", { version: displayVersion(release.version) }),
    action: { label: t("Download"), run: () => void openReleasePage(release.url) },
  };
}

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
  const { toggle: togglePlayback, stop: stopPlayback, setRange: setPlayRange } = playback;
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
  const [shortcutFilter, setShortcutFilter] = useState("");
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
  // Perspektif kılavuzunun görünürlüğü ve yapışma (v2.26).
  useEffect(
    () =>
      editor.setPerspectiveSettings({
        ...DEFAULT_PERSPECTIVE,
        ...readPreference<Partial<PerspectiveSettings>>("perspective", {}),
      }),
    [editor],
  );
  useEffect(
    () => writePreference("perspective", editorState.perspective),
    [editorState.perspective],
  );
  // Raster araçlarının fırça boyları da tercih olarak hatırlanır.
  useEffect(() => {
    const sizes = readPreference<Partial<Record<RasterBrushToolId, number>>>("rasterSizes", {});
    for (const tool of RASTER_BRUSH_TOOLS) {
      const size = sizes[tool];
      if (typeof size === "number") editor.setRasterSize(tool, size);
    }
  }, [editor]);
  useEffect(
    () => writePreference("rasterSizes", editorState.rasterSizes),
    [editorState.rasterSizes],
  );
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
          text: t("kare {version} is available.", {
            version: displayVersion(offer.update.version),
          }),
          action: { label: t("Install and Restart"), run: () => installUpdate(offer.update) },
        });
      } else if (offer.kind === "page") {
        setNotice(updateNotice(offer.release));
      } else if (manual && offer.kind === "latest") {
        setNotice({
          kind: "info",
          text: t("kare {version} is the latest version.", {
            version: displayVersion(__APP_VERSION__),
          }),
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
      setPlayRange(null);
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
    [store, editor, stopPlayback, setPlayRange],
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
      const activeId = editor.getState().activeLayerId;
      const activeLayer = activeId === null ? undefined : findLayer(current, activeId);
      if (activeLayer?.type === "raster" && editor.getState().actionId === null) {
        stopPlayback();
        const at = layerKeyFrame(current, activeLayer.id, editor.getState().frame);
        store.execute(addRasterDrawing(current, activeLayer.id, at, { copyCurrent }).command);
        return;
      }
      const switchId = activeSwitchId(current, editor.getState().activeLayerId);
      // Aksiyon düzenlenirken çizim ana animasyona yanlış karede yazılırdı.
      if (editor.getState().actionId !== null) return;
      if (switchId === null) {
        // Düz çizim katmanı: kare kare çizime çevirmeyi önerir (ADR 0085).
        if (activeLayer?.type !== "vector" || !layerOps.canGroup()) return;
        stopPlayback();
        void askConfirm(
          t(
            'New drawings need a frame-by-frame layer. Make "{name}" one? It stays as the first drawing.',
            { name: activeLayer.name },
          ),
          { confirm: t("Make it frame-by-frame") },
        ).then((ok) => {
          if (!ok) return;
          layerOps.toFrameByFrame();
          addDrawingRef.current(copyCurrent);
        });
        return;
      }
      stopPlayback();
      // Switch'in kendi zamanı (Time bölümü) varsa anahtar katmanın karesine yazılır.
      const frame = layerKeyFrame(current, switchId, editor.getState().frame);
      const { command, layerId } = addDrawingAtFrame(current, switchId, frame, { copyCurrent });
      store.execute(command);
      editor.setActiveLayer(layerId);
    },
    [store, editor, stopPlayback, layerOps],
  );
  const addDrawingRef = useRef(addDrawing);
  addDrawingRef.current = addDrawing;

  const {
    importAudio,
    reimportTarget,
    reimportPsd,
    importArt,
    importVideo,
    importSequence,
    importBrushes,
  } = useImports({ runFileTask, setNotice, store, editor });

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

  const { actions } = useAppActions({
    runFileTask,
    confirmDiscard,
    loadDocument,
    setNotice,
    openWith,
    save,
    setDialog,
    importAudio,
    importArt,
    importSequence,
    importVideo,
    importBrushes,
    reimportPsd,
    reimportTarget,
    stopPlayback,
    store,
    togglePlayback,
    editor,
    setEditingMarker,
    jumpToMarker,
    addDrawing,
    flip,
    editStore,
    canvasApi,
    theme,
    setPerfStats,
    perfStatsRef,
    setGpuDrawing,
    gpuDrawingRef,
    setTabletPreference,
    tabletRef,
    setLeftHanded,
    leftHandedRef,
    setOnion,
    onionRef,
    gridRef,
    setGrid,
    allPointsRef,
    setAllPoints,
    motionPathRef,
    setMotionPath,
    setDrawerOpen,
    updateLayout,
    layoutRef,
    drawerOpenRef,
    setLayout,
    openPanel,
    layerOps,
    layerStep,
    setTouring,
    openExample,
    showUpdateOffer,
    clipboard,
  });

  // Sağ tık menülerinin hizmetleri (ADR 0083).
  const menuServices = useMemo<MenuServices>(
    () => ({
      store: editStore,
      mainStore: store,
      editor,
      layers: layerOps,
      clipboard,
      notify: (text) => setNotice({ kind: "info", text }),
      openPanel,
      stopPlayback,
      editShortcut: (name) => {
        setShortcutFilter(name);
        setDialog("shortcuts");
      },
    }),
    [editStore, store, editor, layerOps, clipboard, openPanel, stopPlayback],
  );

  // Pencereye bırakılan fırça setleri (v2.26) içe aktarılır. Başka dosyalarda tarayıcı sayfadan
  // çıkıp dosyayı açmasın (kaydedilmemiş çalışma kaybolurdu); ne yapılacağı söylenir.
  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") === true;
    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e) || e.defaultPrevented) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e) || e.defaultPrevented) return;
      e.preventDefault();
      const file = e.dataTransfer?.files[0];
      if (!file) return;
      if (isBrushSetFile(file.name)) {
        void importBrushes(file).then((added) => added && openPanel("brushes"));
        return;
      }
      setNotice({
        kind: "error",
        text: t(
          "Dropping {file} does nothing: kare takes brush files (.abr, .brush, .brushset) here. Use the File menu to open or import other files.",
          { file: file.name },
        ),
      });
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [importBrushes, openPanel, setNotice]);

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
    <MenuHost services={menuServices} actions={actions} overrides={overrides}>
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
          onOpenPanel={openPanel}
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
        {dialog?.startsWith("export") && (
          <ExportDialog
            doc={doc}
            format={EXPORT_FORMATS.find((f) => dialog === `export:${f.id}`)?.id}
            onClose={() => setDialog(null)}
          />
        )}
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
            initialFilter={shortcutFilter}
            onClose={() => {
              setDialog(null);
              setShortcutFilter("");
            }}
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
    </MenuHost>
  );
}
