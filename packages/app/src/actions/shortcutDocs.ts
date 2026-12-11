import type { Tool } from "@kare/tools";
import type { AppAction } from "./actions";

// docs/shortcuts.md bu fonksiyonla üretilir; test dosyanın güncel olduğunu denetler. Eylemler
// ve araçlar tek kaynaktır: kısayol değişince belge de değişmek zorundadır.

const escape = (text: string) => text.replace(/\|/g, "\\|");
const keys = (shortcuts: readonly string[]) =>
  shortcuts.length === 0 ? "—" : shortcuts.map((s) => `<kbd>${s}</kbd>`).join(" or ");

/** Varsayılan kısayolların Markdown listesi (kullanıcı kısayolları değiştirebilir). */
export function shortcutsMarkdown(actions: readonly AppAction[], tools: readonly Tool[]): string {
  const lines = [
    "# Keyboard shortcuts",
    "",
    "<!-- Generated from the app's actions and tools by",
    "     packages/app/test/shortcutDocs.test.ts; do not edit by hand. To update, run",
    "     `pnpm --filter @kare/app test:docs`. -->",
    "",
    "These are the default shortcuts. Change them in **Help → Keyboard Shortcuts…** (<kbd>Ctrl+/</kbd>);",
    "on macOS, <kbd>Ctrl</kbd> means <kbd>Cmd</kbd>. Every command is also in the command palette.",
    "",
    "## Tools",
    "",
    "| Tool | Key | How to use |",
    "| ---- | --- | ---------- |",
    ...tools.map(
      (tool) =>
        `| ${escape(tool.label)} | ${tool.shortcut ? `<kbd>${tool.shortcut.toUpperCase()}</kbd>` : "—"} | ${escape(tool.hint)} |`,
    ),
    "",
    "Arrow keys nudge the selected points by 1 unit (<kbd>Shift</kbd>: 10).",
  ];
  const categories = [
    ...new Set(actions.filter((a) => a.category !== "Tools").map((a) => a.category)),
  ];
  for (const category of categories) {
    lines.push("", `## ${category}`, "", "| Command | Shortcut |", "| ------- | -------- |");
    for (const action of actions.filter((a) => a.category === category)) {
      lines.push(`| ${escape(action.label)} | ${keys(action.shortcuts)} |`);
    }
  }
  return `${lines.join("\n")}\n`;
}
