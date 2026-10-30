import type { Tool } from "@kare/tools";

// Araç simgeleri arayüze aittir; araç kaydı yalnızca davranışı tanımlar.
const ICONS: Record<string, string> = {
  select: "M5 3l14 8-6 1.5L10 19z",
  "add-point": "M12 4v16M4 12h16",
  move: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
};
const FALLBACK_ICON = "M5 5h14v14H5z";

interface ToolbarProps {
  tools: readonly Tool[];
  activeId: string;
  onSelect: (id: string) => void;
}

export function Toolbar({ tools, activeId, onSelect }: ToolbarProps) {
  return (
    <nav className="toolbar" aria-label="Araçlar">
      {tools.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className="tool-button"
          aria-pressed={tool.id === activeId}
          title={`${tool.label} (${tool.shortcut.toUpperCase()})`}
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
      ))}
    </nav>
  );
}
