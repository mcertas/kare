interface ToolPlaceholder {
  id: string;
  label: string;
  icon: string;
}

// Araç sistemi v0.2'de registry olarak gelecek; şimdilik yalnızca yer tutucular.
const TOOLS: ToolPlaceholder[] = [
  { id: "select", label: "Seç", icon: "M5 3l14 8-6 1.5L10 19z" },
  { id: "add-point", label: "Nokta ekle", icon: "M12 4v16M4 12h16" },
  {
    id: "transform",
    label: "Taşı",
    icon: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3",
  },
];

export function Toolbar() {
  return (
    <nav className="toolbar" aria-label="Araçlar">
      {TOOLS.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className="tool-button"
          disabled
          title={`${tool.label} (v0.2'de gelecek)`}
          aria-label={tool.label}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path
              d={tool.icon}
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
