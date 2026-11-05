import type { Tool } from "@kare/tools";

// Araç simgeleri arayüze aittir; araç kaydı yalnızca davranışı tanımlar.
const ICONS: Record<string, string> = {
  select: "M5 3l14 8-6 1.5L10 19z",
  "add-point": "M12 4v16M4 12h16",
  pencil: "M4 20l1.5-5.5L16 4l4 4L9.5 18.5zM14 6l4 4M4 20l5.5-1.5",
  curve: "M4 19C4 9 20 15 20 5M4 19h0M20 5h0M14 4l6 1-1 6",
  "transform-layer":
    "M5 5h14v14H5zM3 3h4v4H3zM17 3h4v4h-4zM17 17h4v4h-4zM3 17h4v4H3zM12 9v6M9 12h6",
  "paint-bucket": "M5 12l7-7 7 7-7 7zM5 12h14M20 16c0 1.5-1 3-2 3s-2-1.5-2-3 2-3 2-3 2 1.5 2 3z",
  rectangle: "M4 6h16v12H4z",
  ellipse: "M12 5c4.4 0 8 3.1 8 7s-3.6 7-8 7-8-3.1-8-7 3.6-7 8-7z",
  triangle: "M12 5l8 14H4z",
  polygon: "M12 4l7.6 5.5-2.9 9H7.3l-2.9-9z",
  text: "M5 6V4h14v2M12 4v16M9 20h6",
  "add-bone": "M5 19l3-7 11-7-7 11zM8 12l4 4M17 15v6M14 18h6",
  "manipulate-bones": "M6 18l3-7 9-6-6 9zM9 11l4 4M4 8a8 8 0 0 1 6-5M3 3v5h5",
  "bone-strength": "M8 16l2-5 6-4-4 6zM12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0",
  "line-width": "M4 18c3-1 5-4 8-8s5-5 8-6M5 19.5l1.5-1.5M18 6.5L19.5 5M3 14h3M3 10h1.5",
  blob: "M7 17c-3 0-4-3-2-5s3-1 5-4 5-3 7-1 2 5-1 7-4 3-9 3z",
  erase: "M15 4l5 5-9 9H6l-3-3zM9 10l5 5M6 18h14",
  "hide-edge": "M4 12h3M10 12h4M17 12h3M5 5l14 14",
  "delete-edge": "M4 18V9l8-5 8 5v9M9 13l6 6M15 13l-6 6",
  weld: "M5 12h5M14 12h5M12 9v6M9 6l3 3 3-3M9 18l3-3 3 3",
  magnet: "M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4",
  simplify: "M3 17c2-1 3-6 5-6s3 4 5 4 3-7 5-7 2 2 3 3M6 6l2 2M16 18l2-2",
  gradient: "M4 4h16v16H4zM4 20L20 4M8 4v4M12 4v8M16 4v12",
  "paint-weights": "M14 4l6 6-8 8H6v-6zM12 6l6 6M4 21h7",
  "warp-mesh":
    "M4 5c5 2 11-2 16 0M4 12c5 3 11-3 16 0M4 19c5 2 11-2 16 0M5 5c-1 5 1 9 0 14M12 4c2 5-2 11 0 16M19 5c1 5-1 9 0 14",
  // Film kamerası: gövde ve mercek.
  camera: "M3 8h12v9H3zM15 11l6-3v9l-6-3M6 8a2 2 0 1 1 4 0",
  move: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
};
const FALLBACK_ICON = "M5 5h14v14H5z";

/**
 * Araç çubuğu iki sütundur; her satırda birbiriyle ilişkili iki araç yan yana durur. Gruplar
 * arasına soluk bir çizgi girer. Burada olmayan (yeni kaydedilmiş) araçlar sona, ayrı bir
 * grup olarak kayıt sırasıyla eklenir.
 */
const TOOL_GROUPS: readonly (readonly (readonly [string, string])[])[] = [
  [["select", "move"]],
  [
    ["add-point", "curve"],
    ["pencil", "blob"],
    ["paint-bucket", "gradient"],
    ["erase", "simplify"],
  ],
  // Çizgi ve noktalar: kalınlık, kenar gizleme/silme, kaynak, mıknatıs.
  [
    ["line-width", "hide-edge"],
    ["delete-edge", "weld"],
    ["magnet", ""],
  ],
  [
    ["rectangle", "ellipse"],
    ["triangle", "polygon"],
    ["text", ""],
  ],
  [["transform-layer", "warp-mesh"]],
  [["camera", ""]],
  [
    ["add-bone", "manipulate-bones"],
    ["bone-strength", "paint-weights"],
  ],
];

/** Araç çubuğunun hücreleri: araç, boş hücre (`null`) ya da gruplar arası çizgi. */
export type ToolbarCell = Tool | null | "separator";

/** Araçları gruplar ve satırlar halinde dizer; eşi kayıtlı olmayan aracın yanı boş kalır. */
export function arrangeTools(tools: readonly Tool[]): ToolbarCell[] {
  const byId = new Map(tools.map((t) => [t.id, t]));
  const placed = new Set<string>();
  const groups: (Tool | null)[][] = [];
  for (const group of TOOL_GROUPS) {
    const cells: (Tool | null)[] = [];
    for (const row of group) {
      const pair = row.map((id) => byId.get(id) ?? null);
      if (pair.every((t) => t === null)) continue;
      for (const tool of pair) {
        cells.push(tool);
        if (tool) placed.add(tool.id);
      }
    }
    if (cells.length > 0) groups.push(cells);
  }
  const rest: (Tool | null)[] = tools.filter((t) => !placed.has(t.id));
  if (rest.length % 2 === 1) rest.push(null);
  if (rest.length > 0) groups.push(rest);
  return groups.flatMap((cells, i): ToolbarCell[] => (i === 0 ? cells : ["separator", ...cells]));
}

interface ToolbarProps {
  tools: readonly Tool[];
  activeId: string;
  onSelect: (id: string) => void;
  /** Kullanıcının ayarladığı kısayol (varsayılan: aracın harfi). */
  shortcutFor?: (id: string) => string | undefined;
}

export function Toolbar({ tools, activeId, onSelect, shortcutFor }: ToolbarProps) {
  return (
    <nav className="toolbar" aria-label="Tools">
      {arrangeTools(tools).map((tool, index) =>
        tool === "separator" ? (
          <hr key={`separator-${index}`} className="tool-separator" />
        ) : tool === null ? (
          <span key={`empty-${index}`} className="tool-spacer" aria-hidden="true" />
        ) : (
          <button
            key={tool.id}
            type="button"
            className="tool-button"
            aria-pressed={tool.id === activeId}
            title={`${tool.label} (${shortcutFor?.(tool.id) ?? tool.shortcut.toUpperCase()})\n${tool.hint}`}
            aria-label={tool.label}
            onClick={() => onSelect(tool.id)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path
                d={ICONS[tool.id] ?? FALLBACK_ICON}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ),
      )}
    </nav>
  );
}
