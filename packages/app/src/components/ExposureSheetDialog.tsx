import {
  exposureSheet,
  type ExposureCell,
  type ExposureSheet,
  type KareDocument,
} from "@kare/core";
import { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useFocusOnOpen } from "./focusOnOpen";
import { t } from "../i18n";

// Pozlama tablosu (X-sheet, v2.23): kareler aşağı doğru, katmanlar sütun. Ekranda bir pencere;
// yazdırırken (Print → PDF olarak kaydet) yalnızca tablo basılır.

interface ExposureSheetDialogProps {
  doc: KareDocument;
  /** Geçerli kare (satırı vurgulanır). */
  frame: number;
  onFrame: (frame: number) => void;
  onClose: () => void;
}

function Cell({ cell }: { cell: ExposureCell }) {
  switch (cell.kind) {
    case "drawing":
      return <td className="xs-drawing">{cell.name}</td>;
    case "hold":
      return <td className="xs-hold" aria-label={t("Held")} />;
    case "key":
      return <td className="xs-key">◆</td>;
    case "empty":
      return <td />;
  }
}

function SheetTable({
  sheet,
  frame,
  onFrame,
}: {
  sheet: ExposureSheet;
  frame?: number;
  onFrame?: (frame: number) => void;
}) {
  return (
    <table className="xsheet-table">
      <thead>
        <tr>
          <th className="xs-frame">{t("Frame")}</th>
          <th className="xs-text">{t("Action")}</th>
          <th className="xs-text">{t("Sound")}</th>
          {sheet.columns.map((column) => (
            <th
              key={column.id}
              title={column.kind === "drawings" ? t("Drawings") : t("Keys")}
              style={{ paddingLeft: 4 + column.depth * 6 }}
            >
              {column.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: sheet.frames }, (_, f) => (
          <tr
            key={f}
            className={
              (f > 0 && f % sheet.fps === 0 ? "xs-second " : "") + (f === frame ? "xs-current" : "")
            }
            onClick={onFrame ? () => onFrame(f) : undefined}
          >
            <td className="xs-frame">{f}</td>
            <td className="xs-text">{sheet.action[f]}</td>
            <td className="xs-text">{sheet.sound[f]}</td>
            {sheet.columns.map((column) => (
              <Cell key={column.id} cell={column.cells[f] ?? { kind: "empty" }} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Pozlama tablosu penceresi: tabloyu gösterir, satıra tıklamak o kareye gider, yazdırır. */
export function ExposureSheetDialog({ doc, frame, onFrame, onClose }: ExposureSheetDialogProps) {
  const sheet = useMemo(() => exposureSheet(doc), [doc]);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusOnOpen(dialogRef);
  const seconds = (sheet.frames / sheet.fps).toFixed(2);
  const heading = (
    <p className="xsheet-info">
      {t("{name} · {frames} frames · {fps} fps · {seconds} s", {
        name: doc.meta.name,
        frames: sheet.frames,
        fps: sheet.fps,
        seconds,
      })}
    </p>
  );

  // Yazdırırken yalnızca tablo basılsın (styles.css @media print).
  useEffect(() => {
    document.body.classList.add("printing-xsheet");
    return () => document.body.classList.remove("printing-xsheet");
  }, []);

  return (
    <>
      <div
        className="modal-backdrop"
        onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      >
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="modal xsheet-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="xsheet-title"
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            e.stopPropagation();
          }}
        >
          <h2 id="xsheet-title">{t("Exposure sheet")}</h2>
          {heading}
          {sheet.columns.length === 0 && (
            <p className="hint">
              {t(
                "No animated layers yet. Switch layers, frame-by-frame drawings and layers with keys get a column.",
              )}
            </p>
          )}
          <div className="xsheet-scroll">
            <SheetTable sheet={sheet} frame={frame} onFrame={onFrame} />
          </div>
          <p className="hint">
            {t(
              "A name marks the frame where a drawing starts; the line below it means it is held. ◆ is a key. Click a row to go to that frame.",
            )}
          </p>
          <div className="modal-actions">
            <button type="button" onClick={onClose}>
              {t("Close")}
            </button>
            <button
              type="button"
              className="primary"
              title={t("Print the sheet, or choose Save as PDF in the print window")}
              onClick={() => window.print()}
            >
              {t("Print…")}
            </button>
          </div>
        </div>
      </div>
      {createPortal(
        <div className="xsheet-print" aria-hidden="true">
          <h1>{t("Exposure sheet")}</h1>
          {heading}
          <SheetTable sheet={sheet} />
        </div>,
        document.body,
      )}
    </>
  );
}
