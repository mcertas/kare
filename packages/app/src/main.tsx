import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { loadAutosave } from "./autosave";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root bulunamadı");

// Önceki çalışma varsa onunla başla.
void loadAutosave().then((restored) => {
  createRoot(root).render(
    <StrictMode>
      <App initialDoc={restored} />
    </StrictMode>,
  );
});
