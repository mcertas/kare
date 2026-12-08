import { createDocument, createDocumentStore } from "@kare/core";
import { createDefaultTools, createEditor } from "@kare/tools";
import { describe, expect, it } from "vitest";
import { createAppActions, type ActionContext } from "../src/actions/appActions";
import { shortcutsMarkdown } from "../src/actions/shortcutDocs";
import { createClipboard } from "../src/clipboard";
import committed from "../../../docs/shortcuts.md?raw";

// Testler Node'da çalışır; belgeyi güncellemek için yalnızca gereken Node API'si.
declare const process: {
  env: Record<string, string | undefined>;
  getBuiltinModule(id: "node:fs"): { writeFileSync(path: string, text: string): void };
};

/** Gerçek eylem listesi; eylemlerin çalıştırdığı işlevler burada önemsiz (boş). */
function actions() {
  const store = createDocumentStore(createDocument());
  const editor = createEditor(store, createDefaultTools(), { shortcuts: false });
  const noop = new Proxy({}, { get: () => () => undefined });
  const ctx = new Proxy(
    { store, editor, clipboard: createClipboard(store, editor), notify: () => undefined },
    { get: (target, key) => (key in target ? target[key as keyof typeof target] : noop) },
  ) as unknown as ActionContext;
  return { list: createAppActions(ctx), tools: createDefaultTools().list() };
}

describe("kısayol belgesi", () => {
  it("docs/shortcuts.md eylemlerden ve araçlardan üretilenle aynı", () => {
    const { list, tools } = actions();
    const expected = shortcutsMarkdown(list, tools);
    // `pnpm test:docs` belgeyi yeniden yazar (pnpm betik adını npm_lifecycle_event'e koyar).
    if (process.env["npm_lifecycle_event"] === "test:docs") {
      const path = `${import.meta.dirname}/../../../docs/shortcuts.md`;
      process.getBuiltinModule("node:fs").writeFileSync(path, expected);
      return;
    }
    // Uyuşmazsa: pnpm --filter @kare/app test:docs
    expect(committed.replace(/\r\n/g, "\n")).toBe(expected);
  });

  it("her araç ve kısayolu olan her eylem listede", () => {
    const { list, tools } = actions();
    const text = shortcutsMarkdown(list, tools);
    for (const tool of tools) expect(text).toContain(`| ${tool.label} |`);
    expect(text).toContain("<kbd>Ctrl+S</kbd>");
  });
});
