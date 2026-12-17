import { lastFrame, type DocumentStore } from "@kare/core";
import type { FloatingPanelId } from "../components/LayerPanels";
import type { Editor } from "@kare/tools";
import type { Clipboard } from "../clipboard";
import type { LayerOps } from "../layerOps";
import type { Menu, MenuEntry, MenuLeaf } from "../components/MenuBar";
import { EXPORT_FORMATS, type ExportFormat } from "../export/exporter";
import { EXAMPLES } from "../examples";
import { boneStretchReset } from "../boneStretch";
import { effectiveShortcuts, type AppAction, type ShortcutOverrides } from "./actions";
import { LANGUAGES, getLanguage, setLanguage } from "../i18n";

/** Menüde onay işaretiyle durumu gösterilen aç/kapat ayarları. */
export type ToggleId =
  | "onion"
  | "grid"
  | "snap"
  | "perspective"
  | "perspectiveSnap"
  | "motionPath"
  | "allPoints"
  | "perfStats"
  | "gpu"
  | "tabletLayout"
  | "leftHanded"
  | "panel"
  | "timeline"
  | "history"
  | "library"
  | "autoUpdates"
  | "betaUpdates";

/** Eylemlerin uygulamadan ihtiyaç duyduğu her şey. */
export interface ActionContext {
  readonly store: DocumentStore;
  readonly editor: Editor;
  readonly clipboard: Clipboard;
  readonly file: {
    newDocument(): void;
    open(): void;
    save(): void;
    saveAs(): void;
    documentSettings(): void;
    importAudio(): void;
    /** SVG dosyasını vektör katmanları olarak içe aktarır. */
    importSvg(): void;
    /** PSD dosyasının katmanlarını resim katmanları olarak içe aktarır. */
    importPsd(): void;
    /** Resim dizisini (kaba animasyonun kareleri) raster katmanı olarak içe aktarır (v2.23). */
    importSequence(): void;
    /** Video içe aktarma (v2.25). */
    importVideo(): void;
    /** Fırça seti ya da görüntüden fırça içe aktarma (v2.26). */
    importBrushes(): void;
    /** Daha önce içe aktarılmış PSD katmanını güncel dosyadan günceller (v2.3). */
    reimportPsd(): void;
    /** Yeniden içe aktarılacak bir katman var mı (etkin katman bir kapsayıcının içinde)? */
    canReimportPsd(): boolean;
    /** Dışa aktarma penceresi; biçim verilirse o seçili açılır. */
    export(format?: ExportFormat): void;
    preview(): void;
  };
  readonly playback: { toggle(): void; stop(): void };
  /** Kare kare çizim (etkin katman bir switch ya da onun içindeyse). */
  readonly frameByFrame: {
    canAdd(): boolean;
    add(copyCurrent: boolean): void;
    /**
     * Işık masası (v2.23): önceki (-1) ya da sonraki (1) çizime geç; tuş basılı tutulursa
     * bırakınca geri dönülür (bkz. `flip.ts`).
     */
    flip(direction: -1 | 1): void;
    /** Etkin katman kare kare çizim mi (switch ya da raster)? */
    canFlip(): boolean;
    /**
     * Otomatik renklendirme (v2.24): geçerli çizimi önceki çizimin dolgularıyla boya
     * (`following`: sonraki bütün çizimleri zincirleme).
     */
    autoColor(following: boolean): void;
    /** Etkin katman bir switch'in vektör çizimi mi (aksiyon düzenlenmiyorken)? */
    canAutoColor(): boolean;
  };
  /** İşaretçiler: geçerli kareye ekle, öncekine/sonrakine git. */
  readonly markers: {
    add(): void;
    next(): void;
    previous(): void;
    canAdd(): boolean;
    any(): boolean;
  };
  readonly view: {
    fit(): void;
    /** Tuvalin ortası çevresinde yakınlaştırır/uzaklaştırır (v2.16). */
    zoomBy(factor: number): void;
    actualSize(): void;
    /** Görünümü döndürür, derece (v2.11); dokümana dokunmaz. */
    rotate(degrees: number): void;
    resetRotation(): void;
    toggleTheme(): void;
    useSystemTheme(): void;
    togglePerfStats(): void;
    /** Ekran kartıyla çizim (WebGPU, v2.8) açık/kapalı; kapalıyken hep Canvas2D. */
    toggleGpu(): void;
    /** Tablet düzeni (v2.10) açık/kapalı (varsayılan: dokunmatik cihazda kendiliğinden). */
    toggleTabletLayout(): void;
    /** Tablet düzeninde kenar şeridi sağda (solaklar için). */
    toggleLeftHanded(): void;
    toggleOnion(): void;
    /** Izgarayı göster/gizle; snap da onunla açılıp kapanır. */
    toggleGrid(): void;
    toggleSnap(): void;
    /** Perspektif kılavuzunu göster/gizle (v2.26). */
    togglePerspective(): void;
    /** Çizgiler perspektif kılavuzuna yapışsın (v2.26). */
    togglePerspectiveSnap(): void;
    /** Etkin katmanın bütün noktalarını göster/gizle (v2.23; kapalıyken seçili şekilde). */
    toggleAllPoints(): void;
    /** Etkin katmanın (ya da seçili kemiğin) hareket yolunu göster/gizle. */
    toggleMotionPath(): void;
    commandPalette(): void;
  };
  readonly window: {
    togglePanel(): void;
    toggleTimeline(): void;
    toggleHistory(): void;
    toggleLibrary(): void;
    resetLayout(): void;
  };
  readonly help: {
    shortcuts(): void;
    tour(): void;
    openExample(id: string): void;
    /** Güncelleme bildirimi (v2.25, yalnızca masaüstü): şimdi denetle ve kendiliğinden denetim. */
    checkUpdates(): void;
    toggleAutoUpdates(): void;
    /** Beta kanalı (v2.26): betalar da önerilsin mi. */
    toggleBetaUpdates(): void;
    canCheckUpdates(): boolean;
  };
  /** Yüzen paneller (v2.2): açar ya da öne getirir. */
  readonly panels: { open(id: FloatingPanelId): void };
  /** Pozlama tablosunu (X-sheet, v2.23) açar. */
  readonly exposureSheet: () => void;
  /**
   * Etkin katmanı bir üste (1) ya da alta (-1) alır (v2.12); çizim sırası canlandırılan kapta
   * geçerli kareye sıra anahtarı yazar.
   */
  readonly layerOrder: { step(delta: 1 | -1): void; canStep(delta: 1 | -1): boolean };
  /** Katman ekleme, çoğaltma, silme, gruplama, sembole çevirme (v2.16, Layer menüsü). */
  readonly layers: LayerOps;
  readonly notify: (text: string) => void;
  /** Aç/kapat ayarı şu an açık mı (menüdeki onay işareti)? */
  readonly isOn: (id: ToggleId) => boolean;
}

/** Uygulamanın tüm eylemleri; sıra, paletteki ve kısayol listesindeki sıradır. */
export function createAppActions(ctx: ActionContext): AppAction[] {
  const { store, editor, clipboard, playback } = ctx;
  const hasSelection = () => {
    const { selection, selectedBoneId } = editor.getState();
    return selection.size > 0 || selectedBoneId !== null;
  };
  const hasLayer = () => editor.getState().activeLayerId !== null;
  /** Kare değiştirmeden önce oynatma durur. */
  const goToFrame = (frame: (current: number, last: number) => number) => () => {
    playback.stop();
    const last = lastFrame(store.getState().doc.meta);
    editor.setFrame(frame(editor.getState().frame, last));
  };
  const notifyIf = (message: string | null) => message && ctx.notify(message);

  return [
    // Dosya
    { id: "file.new", label: "New", category: "File", shortcuts: [], run: ctx.file.newDocument },
    {
      id: "file.open",
      label: "Open…",
      category: "File",
      shortcuts: ["Ctrl+O"],
      run: ctx.file.open,
      global: true,
    },
    {
      id: "file.save",
      label: "Save",
      category: "File",
      shortcuts: ["Ctrl+S"],
      run: ctx.file.save,
      global: true,
    },
    {
      id: "file.saveAs",
      label: "Save As…",
      category: "File",
      shortcuts: ["Ctrl+Shift+S"],
      run: ctx.file.saveAs,
      global: true,
    },
    {
      id: "file.documentSettings",
      label: "Document Settings…",
      category: "File",
      shortcuts: [],
      run: ctx.file.documentSettings,
    },
    {
      id: "file.importImage",
      label: "Import Image…",
      menuLabel: "Image (.png, .jpg)…",
      category: "File",
      shortcuts: [],
      run: () => void ctx.layers.importImage(),
    },
    {
      id: "file.importSvg",
      label: "Import SVG…",
      menuLabel: "SVG Drawing (.svg)…",
      category: "File",
      shortcuts: [],
      run: ctx.file.importSvg,
    },
    {
      id: "file.importPsd",
      label: "Import PSD…",
      menuLabel: "Photoshop Layers (.psd)…",
      category: "File",
      shortcuts: [],
      run: ctx.file.importPsd,
    },
    {
      id: "file.importSequence",
      label: "Import Image Sequence…",
      menuLabel: "Image Sequence (.png, .jpg)…",
      category: "File",
      shortcuts: [],
      run: ctx.file.importSequence,
    },
    {
      id: "file.importVideo",
      label: "Import Video…",
      menuLabel: "Video (.mp4, .webm)…",
      category: "File",
      shortcuts: [],
      run: ctx.file.importVideo,
    },
    {
      id: "file.importBrushes",
      label: "Import Brushes…",
      menuLabel: "Brushes (.abr, .brush, .png)…",
      category: "File",
      shortcuts: [],
      run: ctx.file.importBrushes,
    },
    {
      id: "file.reimportPsd",
      label: "Reimport PSD…",
      category: "File",
      shortcuts: [],
      run: ctx.file.reimportPsd,
      enabled: ctx.file.canReimportPsd,
    },
    {
      id: "file.importAudio",
      label: "Import Audio…",
      menuLabel: "Sound (.mp3, .wav, .ogg)…",
      category: "File",
      shortcuts: [],
      run: ctx.file.importAudio,
    },
    {
      id: "file.export",
      label: "Export…",
      menuLabel: "Export Options…",
      category: "File",
      shortcuts: ["Ctrl+E"],
      run: () => ctx.file.export(),
      global: true,
    },
    ...EXPORT_FORMATS.map((format): AppAction => ({
      id: `file.export.${format.id}`,
      label: `Export ${format.label}…`,
      menuLabel: `${format.label}…`,
      category: "File",
      shortcuts: [],
      run: () => ctx.file.export(format.id),
      enabled: format.supported,
    })),
    {
      id: "file.preview",
      label: "Preview",
      category: "File",
      shortcuts: [],
      run: ctx.file.preview,
    },

    // Düzen
    {
      id: "edit.undo",
      repeat: true,
      label: "Undo",
      category: "Edit",
      shortcuts: ["Ctrl+Z"],
      run: store.undo,
      enabled: () => store.getState().past.length > 0,
    },
    {
      id: "edit.redo",
      repeat: true,
      label: "Redo",
      category: "Edit",
      shortcuts: ["Ctrl+Y", "Ctrl+Shift+Z"],
      run: store.redo,
      enabled: () => store.getState().future.length > 0,
    },
    {
      id: "edit.cut",
      label: "Cut",
      category: "Edit",
      shortcuts: ["Ctrl+X"],
      run: () => notifyIf(clipboard.cut()),
      enabled: hasLayer,
    },
    {
      id: "edit.copy",
      label: "Copy",
      category: "Edit",
      shortcuts: ["Ctrl+C"],
      run: () => notifyIf(clipboard.copy()),
      enabled: hasLayer,
    },
    {
      id: "edit.paste",
      label: "Paste",
      category: "Edit",
      shortcuts: ["Ctrl+V"],
      run: () => void clipboard.paste(),
      enabled: clipboard.hasContent,
    },
    {
      id: "edit.duplicate",
      label: "Duplicate",
      category: "Edit",
      shortcuts: ["Ctrl+D"],
      run: () => void clipboard.duplicate(),
      enabled: hasLayer,
    },
    {
      id: "edit.copyStyle",
      label: "Copy Style",
      category: "Edit",
      shortcuts: ["Ctrl+Alt+C"],
      run: () => notifyIf(clipboard.copyStyle()),
      enabled: hasSelection,
    },
    {
      id: "edit.pasteStyle",
      label: "Paste Style",
      category: "Edit",
      shortcuts: ["Ctrl+Alt+V"],
      run: () => void clipboard.pasteStyle(),
      enabled: () => clipboard.hasStyle() && hasSelection(),
    },
    {
      id: "edit.flipHorizontal",
      label: "Flip Horizontally",
      category: "Edit",
      shortcuts: [],
      run: () => ctx.layers.flip("horizontal"),
      enabled: hasLayer,
    },
    {
      id: "edit.flipVertical",
      label: "Flip Vertically",
      category: "Edit",
      shortcuts: [],
      run: () => ctx.layers.flip("vertical"),
      enabled: hasLayer,
    },
    {
      id: "edit.delete",
      label: "Delete",
      category: "Edit",
      shortcuts: ["Delete", "Backspace"],
      run: () => void editor.deleteSelection(),
      enabled: hasSelection,
    },
    {
      id: "edit.selectAll",
      label: "Select All",
      category: "Edit",
      shortcuts: ["Ctrl+A"],
      run: () => void editor.selectAll(),
      enabled: hasLayer,
    },
    {
      id: "edit.deselect",
      label: "Deselect",
      category: "Edit",
      shortcuts: ["Escape"],
      run: editor.clearSelection,
      enabled: hasSelection,
    },

    // Araçlar: kayıttaki her araç kendi harfiyle.
    ...editor.tools.list().map((tool): AppAction => ({
      id: `tool.${tool.id}`,
      label: tool.label,
      category: "Tools",
      // Kısayolsuz araç (ör. Translate Bone): kullanıcı atayabilir.
      shortcuts: tool.shortcut ? [tool.shortcut.toUpperCase()] : [],
      run: () => editor.setTool(tool.id),
    })),

    // Oynatma
    {
      id: "playback.toggle",
      label: "Play / Pause",
      category: "Playback",
      shortcuts: ["Enter", "Space"],
      run: playback.toggle,
    },
    {
      id: "playback.previous",
      repeat: true,
      label: "Previous Frame",
      category: "Playback",
      shortcuts: [","],
      run: goToFrame((f) => f - 1),
    },
    {
      id: "playback.next",
      repeat: true,
      label: "Next Frame",
      category: "Playback",
      shortcuts: ["."],
      run: goToFrame((f) => f + 1),
    },
    {
      id: "playback.first",
      label: "First Frame",
      category: "Playback",
      shortcuts: ["Home"],
      run: goToFrame(() => 0),
    },
    {
      id: "playback.last",
      label: "Last Frame",
      category: "Playback",
      shortcuts: ["End"],
      run: goToFrame((_, last) => last),
    },

    // Kare kare
    {
      id: "animation.newDrawing",
      label: "New Drawing at Frame",
      category: "Animation",
      shortcuts: ["Shift+N"],
      run: () => ctx.frameByFrame.add(false),
      enabled: ctx.frameByFrame.canAdd,
    },
    {
      id: "animation.duplicateDrawing",
      label: "Duplicate Drawing at Frame",
      category: "Animation",
      shortcuts: ["Alt+Shift+N"],
      run: () => ctx.frameByFrame.add(true),
      enabled: ctx.frameByFrame.canAdd,
    },
    {
      id: "animation.previousDrawing",
      label: "Previous Drawing",
      category: "Animation",
      shortcuts: ["Shift+,"],
      run: () => ctx.frameByFrame.flip(-1),
      enabled: ctx.frameByFrame.canFlip,
    },
    {
      id: "animation.nextDrawing",
      label: "Next Drawing",
      category: "Animation",
      shortcuts: ["Shift+."],
      run: () => ctx.frameByFrame.flip(1),
      enabled: ctx.frameByFrame.canFlip,
    },
    {
      id: "animation.autoColor",
      label: "Auto-Color from Previous Drawing",
      category: "Animation",
      shortcuts: [],
      run: () => ctx.frameByFrame.autoColor(false),
      enabled: ctx.frameByFrame.canAutoColor,
    },
    {
      id: "animation.autoColorFollowing",
      label: "Auto-Color Following Drawings",
      category: "Animation",
      shortcuts: [],
      run: () => ctx.frameByFrame.autoColor(true),
      enabled: ctx.frameByFrame.canAutoColor,
    },
    {
      id: "animation.addMarker",
      label: "Add Marker at Frame",
      category: "Animation",
      shortcuts: ["Shift+M"],
      run: ctx.markers.add,
      enabled: ctx.markers.canAdd,
    },
    {
      id: "animation.nextMarker",
      repeat: true,
      label: "Next Marker",
      category: "Animation",
      shortcuts: ["Alt+."],
      run: ctx.markers.next,
      enabled: ctx.markers.any,
    },
    {
      id: "animation.previousMarker",
      repeat: true,
      label: "Previous Marker",
      category: "Animation",
      shortcuts: ["Alt+,"],
      run: ctx.markers.previous,
      enabled: ctx.markers.any,
    },
    {
      id: "animation.onionSkin",
      label: "Toggle Onion Skin",
      category: "Animation",
      shortcuts: ["Shift+O"],
      run: ctx.view.toggleOnion,
      checked: () => ctx.isOn("onion"),
    },

    {
      id: "animation.actions",
      label: "Actions…",
      category: "Animation",
      shortcuts: [],
      run: () => ctx.panels.open("actions"),
    },
    {
      id: "animation.poses",
      label: "Poses…",
      category: "Animation",
      shortcuts: [],
      run: () => ctx.panels.open("poses"),
    },
    {
      // Esnemeyi sıfırla (v2.27): seçili kemik bu karede kurulum boyuna döner.
      id: "animation.resetStretch",
      label: "Reset Bone Stretch",
      category: "Animation",
      shortcuts: [],
      enabled: () => boneStretchReset(editor, store.getState().doc) !== null,
      run: () => {
        const command = boneStretchReset(editor, store.getState().doc);
        if (command) store.execute(command);
        else ctx.notify("Select a stretched or squashed bone on a frame after 0.");
      },
    },
    {
      id: "animation.exposureSheet",
      label: "Exposure Sheet…",
      category: "Animation",
      shortcuts: [],
      run: ctx.exposureSheet,
    },

    // Katman (v2.2): katman ayarları yüzen panellerde.
    {
      id: "layer.new",
      label: "New Layer",
      category: "Layer",
      shortcuts: [],
      run: () => ctx.layers.newVectorLayer(),
    },
    {
      id: "layer.newGroup",
      label: "New Group",
      category: "Layer",
      shortcuts: [],
      run: () => ctx.layers.newGroup(),
    },
    {
      id: "layer.duplicate",
      label: "Duplicate Layer",
      category: "Layer",
      shortcuts: [],
      enabled: hasLayer,
      run: () => ctx.layers.duplicate(),
    },
    {
      id: "layer.delete",
      label: "Delete Layer",
      category: "Layer",
      shortcuts: [],
      enabled: hasLayer,
      run: () => ctx.layers.remove(),
    },
    {
      id: "layer.group",
      label: "Group Layer",
      category: "Layer",
      shortcuts: ["Ctrl+G"],
      enabled: () => ctx.layers.canGroup(),
      run: () => ctx.layers.group(),
    },
    {
      id: "layer.ungroup",
      label: "Ungroup Layer",
      category: "Layer",
      shortcuts: ["Ctrl+Shift+G"],
      enabled: () => ctx.layers.canUngroup(),
      run: () => ctx.layers.ungroup(),
    },
    {
      id: "layer.boneLayer",
      label: "Put Layer in New Bone Layer",
      category: "Layer",
      shortcuts: [],
      enabled: () => ctx.layers.canGroup(),
      run: () => ctx.layers.putInBoneLayer(null, false),
    },
    {
      id: "layer.bendWithBones",
      label: "Bend Layer with Bones",
      category: "Layer",
      shortcuts: [],
      enabled: () => ctx.layers.canBendWithBones(),
      run: () => ctx.layers.bendWithBones(),
    },
    {
      id: "layer.frameByFrame",
      label: "Convert to Frame-by-Frame",
      category: "Layer",
      shortcuts: [],
      enabled: () => ctx.layers.canGroup(),
      run: () => ctx.layers.toFrameByFrame(),
    },
    {
      id: "layer.convertToSymbol",
      label: "Convert to Symbol…",
      category: "Layer",
      shortcuts: [],
      enabled: hasLayer,
      run: () => void ctx.layers.convertToSymbol(),
    },
    {
      id: "layer.emitParticles",
      label: "Particles from Selected Shapes",
      category: "Layer",
      shortcuts: [],
      enabled: () => ctx.layers.canEmitFromShapes(),
      run: () => ctx.layers.emitFromShapes(),
    },
    {
      id: "layer.path",
      label: "Follow Path…",
      category: "Layer",
      shortcuts: [],
      enabled: hasLayer,
      run: () => ctx.panels.open("path"),
    },
    {
      id: "layer.time",
      label: "Layer Time…",
      category: "Layer",
      shortcuts: [],
      enabled: hasLayer,
      run: () => ctx.panels.open("time"),
    },
    {
      id: "layer.depth",
      label: "Depth (Parallax)…",
      category: "Layer",
      shortcuts: [],
      enabled: hasLayer,
      run: () => ctx.panels.open("depth"),
    },
    {
      id: "layer.effects",
      label: "Blend & Effects…",
      category: "Layer",
      shortcuts: [],
      enabled: hasLayer,
      run: () => ctx.panels.open("effects"),
    },
    {
      id: "layer.raise",
      label: "Raise Layer",
      category: "Layer",
      shortcuts: ["Ctrl+]"],
      run: () => ctx.layerOrder.step(1),
      enabled: () => ctx.layerOrder.canStep(1),
    },
    {
      id: "layer.lower",
      label: "Lower Layer",
      category: "Layer",
      shortcuts: ["Ctrl+["],
      run: () => ctx.layerOrder.step(-1),
      enabled: () => ctx.layerOrder.canStep(-1),
    },
    {
      id: "layer.comps",
      label: "Layer Comps…",
      category: "Layer",
      shortcuts: [],
      run: () => ctx.panels.open("comps"),
    },

    // Görünüm
    {
      id: "view.fit",
      label: "Fit to Screen",
      category: "View",
      shortcuts: ["Shift+1"],
      run: ctx.view.fit,
    },
    {
      id: "view.zoomIn",
      label: "Zoom In",
      category: "View",
      shortcuts: ["="],
      run: () => ctx.view.zoomBy(1.25),
    },
    {
      id: "view.zoomOut",
      label: "Zoom Out",
      category: "View",
      shortcuts: ["-"],
      run: () => ctx.view.zoomBy(0.8),
    },
    {
      id: "view.actualSize",
      label: "Actual Size (100%)",
      category: "View",
      shortcuts: ["Shift+0"],
      run: ctx.view.actualSize,
    },
    {
      id: "view.rotateLeft",
      label: "Rotate View Left",
      category: "View",
      shortcuts: ["Shift+4"],
      run: () => ctx.view.rotate(-15),
    },
    {
      id: "view.rotateRight",
      label: "Rotate View Right",
      category: "View",
      shortcuts: ["Shift+6"],
      run: () => ctx.view.rotate(15),
    },
    {
      id: "view.resetRotation",
      label: "Reset View Rotation",
      category: "View",
      shortcuts: ["Shift+5"],
      run: ctx.view.resetRotation,
    },
    {
      id: "view.toggleTheme",
      label: "Toggle Light/Dark Theme",
      category: "View",
      shortcuts: [],
      run: ctx.view.toggleTheme,
    },
    {
      id: "view.systemTheme",
      label: "Use System Theme",
      category: "View",
      shortcuts: [],
      run: ctx.view.useSystemTheme,
    },
    // Arayüz dili (v2.23); dil adı kendi dilinde yazılır.
    // Tek dil varken dil seçimi gösterilmez (ADR 0078).
    ...(LANGUAGES.length > 1 ? LANGUAGES : []).map((language): AppAction => ({
      id: `view.language.${language.id}`,
      label: `Language: ${language.name}`,
      category: "View",
      shortcuts: [],
      run: () => setLanguage(language.id),
      checked: () => getLanguage() === language.id,
    })),
    {
      id: "view.grid",
      label: "Toggle Grid",
      category: "View",
      shortcuts: ["'"],
      run: ctx.view.toggleGrid,
      checked: () => ctx.isOn("grid"),
    },
    {
      id: "view.snap",
      label: "Toggle Snap to Grid",
      category: "View",
      shortcuts: ["Shift+'"],
      run: ctx.view.toggleSnap,
      checked: () => ctx.isOn("snap"),
    },
    {
      id: "view.perspective",
      label: "Show Perspective",
      category: "View",
      shortcuts: [],
      run: ctx.view.togglePerspective,
      checked: () => ctx.isOn("perspective"),
    },
    {
      id: "view.perspectiveSnap",
      label: "Snap to Perspective",
      category: "View",
      shortcuts: [],
      run: ctx.view.togglePerspectiveSnap,
      checked: () => ctx.isOn("perspectiveSnap"),
    },
    {
      id: "view.motionPath",
      label: "Toggle Motion Path",
      category: "View",
      shortcuts: ["Shift+P"],
      run: ctx.view.toggleMotionPath,
      checked: () => ctx.isOn("motionPath"),
    },
    {
      id: "view.allPoints",
      label: "Show All Points",
      category: "View",
      shortcuts: [],
      run: ctx.view.toggleAllPoints,
      checked: () => ctx.isOn("allPoints"),
    },
    {
      id: "view.perfStats",
      label: "Show Performance Stats",
      category: "View",
      shortcuts: [],
      run: ctx.view.togglePerfStats,
      checked: () => ctx.isOn("perfStats"),
    },
    {
      id: "view.gpu",
      label: "Toggle GPU Drawing (WebGPU)",
      category: "View",
      shortcuts: [],
      run: ctx.view.toggleGpu,
      checked: () => ctx.isOn("gpu"),
    },
    {
      id: "view.tabletLayout",
      label: "Toggle Tablet Layout",
      category: "View",
      shortcuts: [],
      run: ctx.view.toggleTabletLayout,
      checked: () => ctx.isOn("tabletLayout"),
    },
    {
      id: "view.leftHanded",
      label: "Toggle Left-Handed Layout",
      category: "View",
      shortcuts: [],
      run: ctx.view.toggleLeftHanded,
      checked: () => ctx.isOn("leftHanded"),
    },
    {
      id: "view.commandPalette",
      label: "Command Palette…",
      category: "View",
      shortcuts: ["Ctrl+Space"],
      run: ctx.view.commandPalette,
      global: true,
      hidden: true,
    },

    // Pencere
    {
      id: "window.brushes",
      label: "Brushes…",
      category: "Window",
      shortcuts: [],
      run: () => ctx.panels.open("brushes"),
    },
    {
      id: "window.palette",
      label: "Color Palette…",
      category: "Window",
      shortcuts: [],
      run: () => ctx.panels.open("palette"),
    },
    {
      id: "window.panel",
      label: "Toggle Side Panel",
      category: "Window",
      shortcuts: [],
      run: ctx.window.togglePanel,
      checked: () => ctx.isOn("panel"),
    },
    {
      id: "window.timeline",
      label: "Toggle Timeline",
      category: "Window",
      shortcuts: [],
      run: ctx.window.toggleTimeline,
      checked: () => ctx.isOn("timeline"),
    },
    {
      id: "window.history",
      label: "Toggle History",
      category: "Window",
      shortcuts: ["Ctrl+H"],
      run: ctx.window.toggleHistory,
      checked: () => ctx.isOn("history"),
    },
    {
      id: "window.library",
      label: "Toggle Library",
      category: "Window",
      shortcuts: [],
      run: ctx.window.toggleLibrary,
      checked: () => ctx.isOn("library"),
    },
    {
      id: "window.resetLayout",
      label: "Reset Layout",
      category: "Window",
      shortcuts: [],
      run: ctx.window.resetLayout,
    },

    // Yardım
    {
      id: "help.shortcuts",
      label: "Keyboard Shortcuts…",
      category: "Help",
      shortcuts: ["Ctrl+/"],
      run: ctx.help.shortcuts,
    },
    { id: "help.tour", label: "Show Tour", category: "Help", shortcuts: [], run: ctx.help.tour },
    {
      id: "help.checkUpdates",
      label: "Check for Updates…",
      category: "Help",
      shortcuts: [],
      run: ctx.help.checkUpdates,
      enabled: ctx.help.canCheckUpdates,
    },
    {
      id: "help.autoUpdates",
      label: "Toggle Automatic Update Check",
      category: "Help",
      shortcuts: [],
      run: ctx.help.toggleAutoUpdates,
      checked: () => ctx.isOn("autoUpdates"),
      enabled: ctx.help.canCheckUpdates,
    },
    {
      id: "help.betaUpdates",
      label: "Toggle Beta Updates",
      category: "Help",
      shortcuts: [],
      run: ctx.help.toggleBetaUpdates,
      checked: () => ctx.isOn("betaUpdates"),
      enabled: ctx.help.canCheckUpdates,
    },
    ...EXAMPLES.map((example): AppAction => ({
      id: `help.example.${example.id}`,
      label: `Open Example: ${example.title}`,
      category: "Help",
      shortcuts: [],
      run: () => ctx.help.openExample(example.id),
    })),
  ];
}

/** Alt menü: yana açılan satırlar (ör. File → Import). */
interface SubmenuLayout {
  readonly label: string;
  readonly items: readonly string[];
}

/** Menü çubuğunun düzeni: eylem kimlikleri, ayırıcılar ve alt menüler. */
const MENU_LAYOUT: Readonly<Record<string, readonly (string | SubmenuLayout)[]>> = {
  File: [
    "file.new",
    "file.open",
    "-",
    "file.save",
    "file.saveAs",
    "-",
    "file.documentSettings",
    "-",
    {
      label: "Import",
      items: [
        "file.importImage",
        "file.importSvg",
        "file.importPsd",
        "file.importSequence",
        "file.importVideo",
        "file.importAudio",
        "file.importBrushes",
        "-",
        "file.reimportPsd",
      ],
    },
    {
      label: "Export",
      items: [...EXPORT_FORMATS.map((format) => `file.export.${format.id}`), "-", "file.export"],
    },
    "-",
    "file.preview",
  ],
  Edit: [
    "edit.undo",
    "edit.redo",
    "-",
    "edit.cut",
    "edit.copy",
    "edit.paste",
    "edit.duplicate",
    "edit.delete",
    "-",
    "edit.copyStyle",
    "edit.pasteStyle",
    "edit.flipHorizontal",
    "edit.flipVertical",
    "-",
    "edit.selectAll",
    "edit.deselect",
  ],
  Layer: [
    "layer.new",
    "layer.newGroup",
    "layer.duplicate",
    "layer.delete",
    "-",
    "layer.group",
    "layer.ungroup",
    "layer.boneLayer",
    "layer.bendWithBones",
    "layer.convertToSymbol",
    "layer.frameByFrame",
    "layer.emitParticles",
    "-",
    "layer.raise",
    "layer.lower",
    "-",
    "layer.effects",
    "layer.time",
    "layer.path",
    "layer.depth",
    "-",
    "layer.comps",
  ],
  Animation: [
    "playback.toggle",
    "-",
    "playback.previous",
    "playback.next",
    "playback.first",
    "playback.last",
    "-",
    "animation.newDrawing",
    "animation.duplicateDrawing",
    "animation.previousDrawing",
    "animation.nextDrawing",
    "animation.autoColor",
    "animation.autoColorFollowing",
    "-",
    "animation.addMarker",
    "animation.previousMarker",
    "animation.nextMarker",
    "-",
    "animation.onionSkin",
    "-",
    "animation.actions",
    "animation.poses",
    "animation.resetStretch",
    "-",
    "animation.exposureSheet",
  ],
  View: [
    "view.commandPalette",
    "-",
    "view.fit",
    "view.zoomIn",
    "view.zoomOut",
    "view.actualSize",
    "view.rotateLeft",
    "view.rotateRight",
    "view.resetRotation",
    "-",
    "view.toggleTheme",
    "view.systemTheme",
    ...(LANGUAGES.length > 1 ? LANGUAGES : []).map((language) => `view.language.${language.id}`),
    "-",
    "view.grid",
    "view.snap",
    "view.perspective",
    "view.perspectiveSnap",
    "view.motionPath",
    "view.allPoints",
    "-",
    "view.perfStats",
    "view.gpu",
    "-",
    "view.tabletLayout",
    "view.leftHanded",
  ],
  Window: [
    "window.brushes",
    "window.palette",
    "window.panel",
    "window.timeline",
    "window.history",
    "window.library",
    "-",
    "window.resetLayout",
  ],
  Help: [
    "help.shortcuts",
    "help.tour",
    "-",
    "help.checkUpdates",
    "help.autoUpdates",
    "help.betaUpdates",
    "-",
    ...EXAMPLES.map((example) => `help.example.${example.id}`),
  ],
};

/** Eylemlerden menüler; kısayol metni kullanıcının ayarladığıdır. */
export function buildMenus(actions: readonly AppAction[], overrides: ShortcutOverrides): Menu[] {
  const byId = new Map(actions.map((a) => [a.id, a]));
  const entriesOf = (ids: readonly string[], short: boolean): MenuLeaf[] =>
    ids.flatMap((id): MenuLeaf[] => {
      if (id === "-") return ["separator"];
      const action = byId.get(id);
      if (!action) return [];
      const shortcut = effectiveShortcuts(action, overrides)[0];
      return [
        {
          label: (short ? action.menuLabel : undefined) ?? action.label,
          ...(shortcut ? { shortcut } : {}),
          disabled: !(action.enabled?.() ?? true),
          // Eski kayıtlı yerleşimde alan olmayabilir (undefined): kapalı sayılır.
          ...(action.checked ? { checked: action.checked() === true } : {}),
          onSelect: action.run,
        },
      ];
    });
  return Object.entries(MENU_LAYOUT).map(([label, ids]) => ({
    label,
    entries: ids.flatMap((id): MenuEntry[] =>
      typeof id === "string"
        ? entriesOf([id], false)
        : [{ label: id.label, items: entriesOf(id.items, true) }],
    ),
  }));
}
