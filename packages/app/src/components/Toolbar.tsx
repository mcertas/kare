import type { Tool } from "@kare/tools";
import { Icon } from "./Icon";
import { useMenu } from "./MenuHost";
import { t, translate } from "../i18n";
import { toolMenu } from "../menus/toolMenu";
import { isShapeTool, lastShape } from "../shapeTools";

// Araç simgeleri arayüze aittir (Icon.tsx); araç kaydı yalnızca davranışı tanımlar.

/** Şekil düğmesinin yeri: yerine en son kullanılan şekil aracı gelir. */
const SHAPES = "shapes";

/**
 * Araç çubuğu iki sütundur; her satırda birbiriyle ilişkili iki araç yan yana durur. Gruplar
 * arasına soluk bir çizgi girer. Burada olmayan (yeni kaydedilmiş) araçlar sona, ayrı bir
 * grup olarak kayıt sırasıyla eklenir.
 */
const TOOL_GROUPS: readonly (readonly (readonly [string, string])[])[] = [
  [
    ["select", "lasso"],
    ["move", "rotate"],
    ["scale", "transform-layer"],
  ],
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
  // Hazır şekiller tek düğmede; türü seçenek çubuğunda seçilir.
  [[SHAPES, "text"]],
  // Raster çizim (v2.0).
  [["paint-brush", "raster-eraser"]],
  [["pivot", "warp-mesh"]],
  [["camera", "perspective"]],
  [
    ["add-bone", "manipulate-bones"],
    ["translate-bone", "scale-bone"],
    ["bone-strength", "paint-weights"],
  ],
];

/** Düğme ipucu: ad, varsa kısayol (kısayolsuz araçta parantez yok), nasıl kullanılır. */
export function toolTitle(tool: Tool, shortcut: string | undefined): string {
  const key = shortcut ?? tool.shortcut.toUpperCase();
  return `${translate(tool.label)}${key ? ` (${key})` : ""}\n${translate(tool.hint)}`;
}

/** Araç çubuğunun hücreleri: araç, boş hücre (`null`) ya da gruplar arası çizgi. */
export type ToolbarCell = Tool | null | "separator";

/**
 * Araçları gruplar ve satırlar halinde dizer; eşi kayıtlı olmayan aracın yanı boş kalır. Şekil
 * araçlarından yalnızca `shape` görünür.
 */
export function arrangeTools(all: readonly Tool[], shape = "rectangle"): ToolbarCell[] {
  const tools = all.filter((t) => !isShapeTool(t.id) || t.id === shape);
  const byId = new Map(tools.map((t) => [t.id === shape ? SHAPES : t.id, t]));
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
  const menu = useMenu();
  const shape = isShapeTool(activeId) ? activeId : lastShape();
  return (
    <nav className="toolbar" aria-label={t("Tools")}>
      {arrangeTools(tools, shape).map((tool, index) =>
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
            title={
              tool.id === shape
                ? `${t("Shapes")}: ${toolTitle(tool, shortcutFor?.(tool.id))}`
                : toolTitle(tool, shortcutFor?.(tool.id))
            }
            aria-label={tool.id === shape ? t("Shapes") : translate(tool.label)}
            onClick={() => onSelect(tool.id)}
            onContextMenu={(e) => menu.open(e, translate(tool.label), (env) => toolMenu(env, tool))}
          >
            <Icon name={tool.id} size={20} />
          </button>
        ),
      )}
    </nav>
  );
}
