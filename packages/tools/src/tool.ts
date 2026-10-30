import type {
  Command,
  HitResult,
  HitTestOptions,
  Id,
  KareDocument,
  OverlayHandle,
  ResolvedLayer,
  ResolvedScene,
  ShapeStyle,
  VectorLayer,
} from "@kare/core";
import type { Rect, Segment, Vec2 } from "@kare/geometry";

/** Tarayıcıdan bağımsız işaretçi olayı. Koordinatlar dünya koordinatıdır. */
export interface ToolPointerEvent {
  readonly point: Vec2;
  /** Bir ekran pikselinin dünya birimi karşılığı (1 / zoom); tıklama toleransı için. */
  readonly pixelSize: number;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  /** Windows/Linux'ta Ctrl, macOS'ta Cmd. */
  readonly modKey: boolean;
}

export interface ToolKeyEvent {
  /** `KeyboardEvent.key` değeri. */
  readonly key: string;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly modKey: boolean;
}

/** Yeni şekillere ve boya kovasına uygulanan geçerli renkler. */
export type CurrentStyle = Pick<ShapeStyle, "fill" | "stroke" | "strokeWidth">;

/** Editörün araçlara sunduğu her şey. Araçlar dokümanı yalnızca `execute` ile değiştirir. */
export interface ToolContext {
  doc(): KareDocument;
  scene(): ResolvedScene;
  /** Düzenlenebilir (görünür ve kilitsiz) etkin vektör katmanı. */
  activeLayer(): VectorLayer | null;
  /** Etkin katmanın çözülmüş hali (otomatik kollar hesaplanmış). */
  resolvedLayer(): ResolvedLayer | null;
  selection(): ReadonlySet<Id>;
  setSelection(ids: Iterable<Id>): void;
  currentStyle(): CurrentStyle;
  setCurrentStyle(patch: Partial<CurrentStyle>): void;
  execute(command: Command, transaction?: string): void;
  /** Etkin katmanda, ekranda sabit piksel toleransıyla arar. */
  hitTest(e: ToolPointerEvent, options?: HitTestOptions): HitResult | null;
  /** Ekranda sabit piksel toleransının dünya birimi karşılığı. */
  tolerance(e: ToolPointerEvent): number;
  /** Yeni bir undo adımı kimliği; aynı kimlikle gönderilen komutlar tek adımda birleşir. */
  beginTransaction(): string;
  /** Aracın kendi çizimi (önizleme çizgisi vb.) değişti; yeniden çiz. */
  invalidate(): void;
}

export interface ToolOverlay {
  readonly previewLine?: Segment;
  readonly selectionRect?: Rect;
  readonly handles?: readonly OverlayHandle[];
}

export interface Tool {
  readonly id: string;
  readonly label: string;
  /** Tek harflik kısayol (küçük harf). */
  readonly shortcut: string;
  /** CSS imleç değeri. */
  readonly cursor: string;
  /** Panelde gösterilen kısa kullanım ipucu. */
  readonly hint: string;
  pointerDown?(e: ToolPointerEvent, ctx: ToolContext): void;
  /** Hem sürüklerken hem de üzerinde gezinirken çağrılır. */
  pointerMove?(e: ToolPointerEvent, ctx: ToolContext): void;
  pointerUp?(e: ToolPointerEvent, ctx: ToolContext): void;
  pointerLeave?(ctx: ToolContext): void;
  /** Tuşu işlediyse `true` döndürür; aksi halde editörün genel kısayollarına geçer. */
  keyDown?(e: ToolKeyEvent, ctx: ToolContext): boolean;
  overlay?(ctx: ToolContext): ToolOverlay;
  deactivate?(ctx: ToolContext): void;
}
