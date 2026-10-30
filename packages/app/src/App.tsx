import { createDocument, createDocumentStore, evaluate } from "@kare/core";
import { createDefaultTools, createEditor } from "@kare/tools";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CanvasView } from "./components/CanvasView";
import { SidePanel } from "./components/SidePanel";
import { Toolbar } from "./components/Toolbar";
import { TopBar } from "./components/TopBar";
import { isTypingTarget } from "./keyboard";

export function App() {
  const [store] = useState(() => createDocumentStore(createDocument({ name: "Adsız proje" })));
  const [editor] = useState(() => createEditor(store, createDefaultTools()));
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const editorState = useSyncExternalStore(editor.subscribe, editor.getState);
  const scene = useMemo(() => evaluate(state.doc, 0), [state.doc]);
  const activeTool = editor.activeTool();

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
  }, [store, editor]);

  return (
    <div className="app">
      <TopBar store={store} state={state} />
      <Toolbar
        tools={editor.tools.list()}
        activeId={editorState.toolId}
        onSelect={editor.setTool}
      />
      <CanvasView scene={scene} editor={editor} toolCursor={activeTool.cursor} />
      <SidePanel doc={state.doc} tool={activeTool} selectionSize={editorState.selection.size} />
    </div>
  );
}
