import type { ExportFormat } from "./export/exporter";
// Uygulamanın ortak durum tipleri ve yardımcıları (App.tsx'ten ayrıldı): bildirim, pencere
// düzeni, açık iletişim penceresi, kayıt durumu. App ve kancaları (useAppActions, useImports)
// birlikte kullanır.

import { findLayer, parentSwitch, type Id, type KareDocument } from "@kare/core";

export type SaveStatus =
  { kind: "restored" } | { kind: "saved"; at: Date } | { kind: "error" } | null;

export interface Notice {
  readonly kind: "info" | "error";
  readonly text: string;
  /** Bildirimdeki düğme (v2.25, ör. güncelleme bildiriminde "Download"); varsa kendiliğinden kaybolmaz. */
  readonly action?: { readonly label: string; run(): void };
  /** Kendiliğinden kaybolmasın (ör. güncelleme indirilirken). */
  readonly persistent?: boolean;
}

export interface Layout {
  readonly panelWidth: number;
  readonly timelineHeight: number;
  readonly showPanel: boolean;
  readonly showTimeline: boolean;
  readonly showHistory: boolean;
  /** İçerik kütüphanesi paneli (v1.6). */
  readonly showLibrary?: boolean;
}

/** Etkin katman switch'se kendisi, switch'in alt katmanıysa üstündeki switch. */
export function activeSwitchId(doc: KareDocument, layerId: Id | null): Id | null {
  if (layerId === null) return null;
  if (findLayer(doc, layerId)?.type === "switch") return layerId;
  return parentSwitch(doc, layerId)?.id ?? null;
}

export const DEFAULT_LAYOUT: Layout = {
  panelWidth: 300,
  timelineHeight: 190,
  showPanel: true,
  showTimeline: true,
  showHistory: false,
};

/** `export:<biçim>`: dışa aktarma penceresi o biçim seçili açılır (File → Export). */
export type Dialog =
  "export" | `export:${ExportFormat}` | "document" | "palette" | "shortcuts" | "xsheet" | null;
