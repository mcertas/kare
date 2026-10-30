import { createDocument, createDocumentStore, type KareDocument } from "@kare/core";
import { createDefaultTools, createEditor } from "@kare/tools";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { saveDraft, startAutosave } from "./autosave";
import { CanvasView } from "./components/CanvasView";
import { DocumentDialog } from "./components/DocumentDialog";
import { ExportDialog } from "./components/ExportDialog";
import { SidePanel } from "./components/SidePanel";
import { Timeline } from "./components/Timeline";
import { Toolbar } from "./components/Toolbar";
import { TopBar, type FileActions } from "./components/TopBar";
import type { OpenResult } from "@kare/io";
import {
  onLaunchFiles,
  openFromHandle,
  openProjectFile,
  saveProjectFile,
  type ProjectFile,
} from "./files";
import { isTypingTarget } from "./keyboard";
import { usePlayback } from "./usePlayback";

export type SaveStatus =
  { kind: "restored" } | { kind: "saved"; at: Date } | { kind: "error" } | null;

interface Notice {
  readonly kind: "info" | "error";
  readonly text: string;
}

export function App({ initialDoc }: { initialDoc: KareDocument | null }) {
  const [store] = useState(() =>
    createDocumentStore(initialDoc ?? createDocument({ name: "Adsız proje" })),
  );
  const [editor] = useState(() => createEditor(store, createDefaultTools()));
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const editorState = useSyncExternalStore(editor.subscribe, editor.getState);
  const { doc } = state;
  // Editör sahneyi doküman ve kareye göre önbelleğe alır; ikisi değişmedikçe aynı nesneyi döner.
  const scene = editor.getScene();
  const activeTool = editor.activeTool();
  const playback = usePlayback(editor, doc.meta.fps, doc.meta.duration);
  const { toggle: togglePlayback, stop: stopPlayback } = playback;
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initialDoc ? { kind: "restored" } : null,
  );

  const [projectFile, setProjectFile] = useState<ProjectFile | null>(null);
  // Son dosya kaydındaki doküman; şimdiki dokümanla aynı nesne değilse değişiklik var demektir.
  const [savedDoc, setSavedDoc] = useState(doc);
  const dirty = doc !== savedDoc;
  const [notice, setNotice] = useState<Notice | null>(null);
  const [exporting, setExporting] = useState(false);
  const [editingDocument, setEditingDocument] = useState(false);
  const busy = useRef(false);

  useEffect(
    () =>
      startAutosave(
        store,
        (at) => setSaveStatus({ kind: "saved", at }),
        () => setSaveStatus({ kind: "error" }),
      ),
    [store],
  );

  // Bilgi bildirimleri kendiliğinden kaybolur; hatalar kullanıcı kapatana kadar kalır.
  useEffect(() => {
    if (notice?.kind !== "info") return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    document.title = `${dirty ? "• " : ""}${projectFile?.name ?? doc.meta.name} — kare`;
  }, [dirty, projectFile, doc.meta.name]);

  /** Dosya işlemleri üst üste binmesin; beklenmeyen hatalar bildirime dönsün. */
  const runFileTask = useCallback(async (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
    } catch (error) {
      setNotice({ kind: "error", text: `İşlem başarısız: ${String(error)}` });
    } finally {
      busy.current = false;
    }
  }, []);

  const save = useCallback(
    (saveAs: boolean) =>
      runFileTask(async () => {
        const current = store.getState().doc;
        const file = await saveProjectFile(current, saveAs ? null : projectFile);
        if (!file) return;
        setProjectFile(file);
        setSavedDoc(current);
        setNotice({ kind: "info", text: `${file.name} kaydedildi.` });
      }),
    [store, projectFile, runFileTask],
  );

  /** `pick` ile seçilen/verilen dosyayı açar; kaydedilmemiş değişiklik varsa önce sorar. */
  const openWith = useCallback(
    (pick: () => Promise<{ result: OpenResult; file: ProjectFile } | null>) =>
      runFileTask(async () => {
        if (
          store.getState().doc !== savedDoc &&
          !window.confirm(
            "Dosyaya kaydedilmemiş değişiklikler var. Yine de başka dosya açılsın mı?",
          )
        ) {
          return;
        }
        const opened = await pick();
        if (!opened) return;
        if (!opened.result.ok) {
          setNotice({
            kind: "error",
            text: `${opened.file.name} açılamadı.\n${opened.result.error}`,
          });
          return;
        }
        stopPlayback();
        store.reset(opened.result.doc);
        setProjectFile(opened.file);
        setSavedDoc(opened.result.doc);
        setNotice({ kind: "info", text: `${opened.file.name} açıldı.` });
      }),
    [store, savedDoc, stopPlayback, runFileTask],
  );

  // Yüklü uygulamada bir .kare dosyasına çift tıklanınca o dosyayı aç.
  const openWithRef = useRef(openWith);
  openWithRef.current = openWith;
  useEffect(() => {
    onLaunchFiles((handle) => void openWithRef.current(() => openFromHandle(handle)));
  }, []);

  const actions: FileActions = useMemo(
    () => ({
      open: () => void openWith(openProjectFile),
      save: () => void save(false),
      saveAs: () => void save(true),
      documentSettings: () => setEditingDocument(true),
      export: () => {
        stopPlayback();
        setExporting(true);
      },
      preview: () =>
        void runFileTask(async () => {
          // Oynatıcı aynı tarayıcı kaydını okur; önce en güncel hali yaz.
          await saveDraft(store.getState().doc);
          window.open("/player.html", "_blank", "noopener");
        }),
    }),
    [store, save, stopPlayback, runFileTask, openWith],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      // Dosya kısayolları metin alanındayken de çalışır (tarayıcının kendi menüsü açılmasın).
      if (mod && (key === "s" || key === "o" || key === "e")) {
        e.preventDefault();
        if (key === "s") (e.shiftKey ? actions.saveAs : actions.save)();
        else if (key === "o") actions.open();
        else actions.export();
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }
      if (mod && key === "y") {
        e.preventDefault();
        store.redo();
        return;
      }
      if (!mod) {
        const { frame } = editor.getState();
        const last = store.getState().doc.meta.duration - 1;
        const frameKeys: Record<string, () => void> = {
          Enter: togglePlayback,
          ",": () => editor.setFrame(frame - 1),
          ".": () => editor.setFrame(frame + 1),
          Home: () => editor.setFrame(0),
          End: () => editor.setFrame(last),
        };
        const action = frameKeys[e.key];
        // Butona odaklanmışken Enter o butona basar; oynatmayı tetiklemesin.
        if (action && !(e.key === "Enter" && e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (e.key !== "Enter") stopPlayback();
          action();
          return;
        }
      }
      const handled = editor.keyDown({
        key: e.key,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        modKey: mod,
      });
      if (handled) e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store, editor, togglePlayback, stopPlayback, actions]);

  return (
    <div className="app">
      <TopBar
        store={store}
        state={state}
        saveStatus={saveStatus}
        fileName={projectFile?.name ?? null}
        dirty={dirty}
        actions={actions}
      />
      <Toolbar
        tools={editor.tools.list()}
        activeId={editorState.toolId}
        onSelect={editor.setTool}
      />
      <CanvasView scene={scene} editor={editor} toolCursor={activeTool.cursor} />
      <SidePanel doc={doc} store={store} editor={editor} editorState={editorState} />
      <Timeline
        doc={doc}
        store={store}
        editor={editor}
        editorState={editorState}
        playback={playback}
      />
      {notice && (
        <div
          className={`notice ${notice.kind}`}
          role={notice.kind === "error" ? "alert" : "status"}
        >
          <span>{notice.text}</span>
          <button type="button" aria-label="Kapat" onClick={() => setNotice(null)}>
            ×
          </button>
        </div>
      )}
      {exporting && <ExportDialog doc={doc} onClose={() => setExporting(false)} />}
      {editingDocument && (
        <DocumentDialog doc={doc} store={store} onClose={() => setEditingDocument(false)} />
      )}
    </div>
  );
}
