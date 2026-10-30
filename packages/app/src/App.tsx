import { createDocument, createDocumentStore, type KareDocument } from "@kare/core";
import { createDefaultTools, createEditor } from "@kare/tools";
import { useEffect, useState, useSyncExternalStore } from "react";
import { startAutosave } from "./autosave";
import { CanvasView } from "./components/CanvasView";
import { SidePanel } from "./components/SidePanel";
import { Timeline } from "./components/Timeline";
import { Toolbar } from "./components/Toolbar";
import { TopBar } from "./components/TopBar";
import { isTypingTarget } from "./keyboard";
import { usePlayback } from "./usePlayback";

export type SaveStatus =
  { kind: "restored" } | { kind: "saved"; at: Date } | { kind: "error" } | null;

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

  useEffect(
    () =>
      startAutosave(
        store,
        (at) => setSaveStatus({ kind: "saved", at }),
        () => setSaveStatus({ kind: "error" }),
      ),
    [store],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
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
  }, [store, editor, togglePlayback, stopPlayback]);

  return (
    <div className="app">
      <TopBar store={store} state={state} saveStatus={saveStatus} />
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
    </div>
  );
}
