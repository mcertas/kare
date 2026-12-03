import type { DocumentStore, HistoryState } from "@kare/core";
import { useEffect, useRef } from "react";
import { t, translate } from "../i18n";

interface HistoryPanelProps {
  state: HistoryState;
  store: DocumentStore;
}

/**
 * İşlem geçmişi: yapılan işlemler ve (soluk) yinelenebilecekler. Bir satıra tıklamak o
 * işlemin hemen sonrasına döner; "Start" hiçbir işlem yapılmamış hali.
 */
export function HistoryPanel({ state, store }: HistoryPanelProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const current = state.past.length;
  const entries = [...state.past, ...state.future];

  // Son işlem görünür kalsın.
  useEffect(() => {
    listRef.current?.querySelector(".current")?.scrollIntoView({ block: "nearest" });
  }, [current]);

  /** Geçmişte `target` adım sonrasına git (geri al / yinele). */
  const goTo = (target: number) => {
    for (let i = current; i > target; i--) store.undo();
    for (let i = current; i < target; i++) store.redo();
  };

  return (
    <section className="history-panel">
      <h2>{t("History")}</h2>
      <ol className="history-list" ref={listRef}>
        <li className={current === 0 ? "current" : ""}>
          <button type="button" onClick={() => goTo(0)}>
            {t("Start")}
          </button>
        </li>
        {entries.map((entry, i) => (
          <li key={i} className={i + 1 === current ? "current" : i + 1 > current ? "undone" : ""}>
            <button type="button" onClick={() => goTo(i + 1)}>
              {translate(entry.label)}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
