import { createDocument, createDocumentStore, evaluate } from "@kare/core";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CanvasView } from "./components/CanvasView";
import { SidePanel } from "./components/SidePanel";
import { Toolbar } from "./components/Toolbar";
import { TopBar } from "./components/TopBar";
import { isTypingTarget } from "./keyboard";

export function App() {
  const [store] = useState(() => createDocumentStore(createDocument({ name: "Adsız proje" })));
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const scene = useMemo(() => evaluate(state.doc, 0), [state.doc]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        store.undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        store.redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store]);

  return (
    <div className="app">
      <TopBar store={store} state={state} />
      <Toolbar />
      <CanvasView scene={scene} />
      <SidePanel doc={state.doc} />
    </div>
  );
}
