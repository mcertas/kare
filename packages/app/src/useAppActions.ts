// Uygulamanın eylemleri (App.tsx'ten ayrıldı): menüler, komut paleti ve kısayolların çağırdığı
// işlemler; createAppActions'a uygulamanın durumunu ve işlevlerini bağlar.

import type { Clipboard } from "./clipboard";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Command, DocumentStore, Layer } from "@kare/core";
import type { Editor } from "@kare/tools";
import {
  addMarker,
  createDocument,
  createMarker,
  findLayer,
  hasDrawings,
  autoColorFollowing,
  autoColorFromPrevious,
  canAutoColor,
  rasterAutoColorPlan,
  setRasterDrawingSources,
  type KareDocument,
} from "@kare/core";
import { FILL_GAP_PX, type GridSettings } from "@kare/tools";
import { useMemo } from "react";

import { createAppActions } from "./actions/appActions";

import { toggledTabletPreference, type TabletPreference } from "./tablet";

import { saveDraft } from "./autosave";

import { type CanvasApi } from "./components/CanvasView";

import { type FloatingPanelId } from "./components/LayerPanels";

import { type OpenResult } from "@kare/io";
import { openPreviewWindow } from "./desktop";
import { isDesktopApp, openProjectFile, type ProjectFile } from "./files";

import { autoColorRasterLayer } from "./raster";

import { t } from "./i18n";

import { EXAMPLES } from "./examples";
import {
  autoCheckEnabled,
  findUpdateOffer,
  markChecked,
  setAutoCheck,
  setUpdateChannel,
  updateChannel,
  type UpdateOffer,
} from "./updates";
import { type Notice, type Dialog, type Layout, activeSwitchId, DEFAULT_LAYOUT } from "./appState";
import { type Flip } from "./flip";
import { type ThemeName } from "./theme";
import { type OnionSettings } from "./onionSettings";
import { type LayerOps } from "./layerOps";

/** useAppActions'ın kullandığı, çizicinin kendi değerleri. */
export interface AppActionsEnv {
  readonly runFileTask: (task: () => Promise<void>) => Promise<void>;
  readonly confirmDiscard: (question: string) => Promise<boolean>;
  readonly loadDocument: (next: KareDocument, file: ProjectFile | null) => void;
  readonly setNotice: Dispatch<SetStateAction<Notice | null>>;
  readonly openWith: (
    pick: () => Promise<{ result: OpenResult; file: ProjectFile } | null>,
  ) => Promise<void>;
  readonly save: (saveAs: boolean) => Promise<void>;
  readonly setDialog: Dispatch<SetStateAction<Dialog>>;
  readonly importAudio: () => Promise<void>;
  readonly importArt: (kind: "svg" | "psd") => Promise<void>;
  readonly importSequence: () => Promise<void>;
  readonly importVideo: () => Promise<void>;
  readonly importBrushes: (dropped?: File) => Promise<boolean>;
  readonly reimportPsd: () => Promise<void>;
  readonly reimportTarget: () => Layer | null;
  readonly stopPlayback: () => void;
  readonly store: DocumentStore;
  readonly togglePlayback: () => void;
  readonly editor: Editor;
  readonly setEditingMarker: Dispatch<SetStateAction<string | null>>;
  readonly jumpToMarker: (direction: 1 | -1) => void;
  readonly addDrawing: (copyCurrent: boolean) => void;
  readonly flip: Flip;
  readonly editStore: DocumentStore;
  readonly canvasApi: RefObject<CanvasApi | null>;
  readonly theme: { resolved: ThemeName; toggle: () => void; useSystem: () => void };
  readonly setPerfStats: (value: boolean) => void;
  readonly perfStatsRef: RefObject<boolean>;
  readonly setGpuDrawing: (value: boolean) => void;
  readonly gpuDrawingRef: RefObject<boolean>;
  readonly setTabletPreference: (value: TabletPreference) => void;
  readonly tabletRef: RefObject<boolean>;
  readonly setLeftHanded: (value: boolean) => void;
  readonly leftHandedRef: RefObject<boolean>;
  readonly setOnion: (value: unknown) => void;
  readonly onionRef: RefObject<OnionSettings>;
  readonly gridRef: RefObject<GridSettings>;
  readonly setGrid: (value: GridSettings) => void;
  readonly allPointsRef: RefObject<boolean>;
  readonly setAllPoints: (value: boolean) => void;
  readonly motionPathRef: RefObject<boolean>;
  readonly setMotionPath: (value: boolean) => void;
  readonly setDrawerOpen: Dispatch<SetStateAction<boolean>>;
  readonly updateLayout: (patch: Partial<Layout>) => void;
  readonly layoutRef: RefObject<Layout>;
  readonly drawerOpenRef: RefObject<boolean>;
  readonly setLayout: (value: Layout) => void;
  readonly openPanel: (id: FloatingPanelId) => void;
  readonly layerOps: LayerOps;
  readonly layerStep: (delta: 1 | -1) => Command | null;
  readonly setTouring: Dispatch<SetStateAction<boolean>>;
  readonly openExample: (example: KareDocument, hint: string) => Promise<void>;
  readonly showUpdateOffer: (offer: UpdateOffer, manual: boolean) => void;
  readonly clipboard: Clipboard;
}

export function useAppActions(env: AppActionsEnv) {
  const {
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
  } = env;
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
          importBrushes: () => void importBrushes().then((added) => added && openPanel("brushes")),
          reimportPsd: () => void reimportPsd(),
          canReimportPsd: () => reimportTarget() !== null,
          export: (format) => {
            stopPlayback();
            setDialog(format ? `export:${format}` : "export");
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
            (activeSwitchId(store.getState().doc, editor.getState().activeLayerId) !== null ||
              ["raster", "vector"].includes(
                findLayer(store.getState().doc, editor.getState().activeLayerId ?? "")?.type ?? "",
              )),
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
          togglePerspective: () => {
            const current = editor.getState().perspective;
            const show = !current.show;
            editor.setPerspectiveSettings({ ...current, show });
            const doc = store.getState().doc;
            setNotice({
              kind: "info",
              text: !show
                ? t("Perspective guide hidden.")
                : doc.perspective
                  ? t("Perspective guide shown.")
                  : t(
                      "This scene has no perspective guide yet: add one with the Perspective tool.",
                    ),
            });
          },
          togglePerspectiveSnap: () => {
            const current = editor.getState().perspective;
            const snap = !current.snap;
            // Görünmeyen kılavuza yapışmak şaşırtır: yapışma açılınca kılavuz da görünür.
            editor.setPerspectiveSettings({ show: snap ? true : current.show, snap });
            setNotice({
              kind: "info",
              text: snap
                ? t(
                    "Pencil, Paint Brush and Raster Eraser lines follow the perspective guide (Alt: draw freely).",
                  )
                : t("Snap to perspective off."),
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
          toggleBetaUpdates: () => {
            const beta = updateChannel() !== "beta";
            setUpdateChannel(beta ? "beta" : "stable");
            setNotice({
              kind: "info",
              persistent: true,
              text: beta
                ? t(
                    "kare now offers beta versions too: new features to try early, which may have bugs. Files saved with a beta may not open in older versions.",
                  )
                : t(
                    "kare now offers only stable versions. An installed beta stays until the next stable version is out.",
                  ),
            });
          },
        },
        notify: (text) => setNotice({ kind: "info", text }),
        isOn: (id) => {
          const layout = layoutRef.current;
          // Yan panel tablette çekmecededir; geçmiş ve kütüphane panel görünürken görünür.
          const panel = tabletRef.current ? drawerOpenRef.current : layout.showPanel;
          switch (id) {
            case "onion":
              return onionRef.current.enabled;
            case "grid":
              return gridRef.current.show;
            case "snap":
              return gridRef.current.snap;
            case "perspective":
              return editor.getState().perspective.show;
            case "perspectiveSnap":
              return editor.getState().perspective.snap;
            case "motionPath":
              return motionPathRef.current;
            case "allPoints":
              return allPointsRef.current;
            case "perfStats":
              return perfStatsRef.current;
            case "gpu":
              return gpuDrawingRef.current;
            case "tabletLayout":
              return tabletRef.current;
            case "leftHanded":
              return leftHandedRef.current;
            case "panel":
              return panel;
            case "timeline":
              return layout.showTimeline;
            case "history":
              return panel && layout.showHistory;
            case "library":
              return panel && layout.showLibrary === true;
            case "autoUpdates":
              return autoCheckEnabled();
            case "betaUpdates":
              return updateChannel() === "beta";
          }
        },
      }),
    [
      store,
      showUpdateOffer,
      editStore,
      layerOps,
      flip,
      importSequence,
      importVideo,
      importBrushes,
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
      // App'te kararlı (useRef, useState ayarlayıcıları); burada parametre oldukları için listede.
      allPointsRef,
      canvasApi,
      drawerOpenRef,
      gpuDrawingRef,
      gridRef,
      layoutRef,
      leftHandedRef,
      motionPathRef,
      onionRef,
      perfStatsRef,
      setDialog,
      setDrawerOpen,
      setEditingMarker,
      setNotice,
      setTouring,
      tabletRef,
    ],
  );

  return { actions };
}
