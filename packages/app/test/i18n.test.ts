import { createDefaultTools } from "@kare/tools";
import { afterEach, describe, expect, it } from "vitest";
import {
  catalogOf,
  getLanguage,
  LANGUAGES,
  msg,
  setLanguage,
  t,
  translate,
  translateWith,
} from "../src/i18n";

// Testler Node'da çalışır; kaynak dosyaları taramak için yalnızca gereken Node API'si.
declare const process: {
  getBuiltinModule(id: "node:fs"): {
    readdirSync(path: string, options: { recursive: true }): string[];
    readFileSync(path: string, encoding: "utf8"): string;
  };
};
const fs = process.getBuiltinModule("node:fs");
const SRC = new URL("../src/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

/** JS dize sabitinin içeriği (tırnaklar hariç). */
function unescape(body: string): string {
  return body.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|.)/g, (_, c: string) => {
    if (c === "n") return "\n";
    if (c === "t") return "\t";
    if (c.startsWith("u{")) return String.fromCodePoint(parseInt(c.slice(2, -1), 16));
    if (c.startsWith("u")) return String.fromCharCode(parseInt(c.slice(1), 16));
    return c;
  });
}

/**
 * Kaynaktaki çeviri anahtarları: `t(...)` ve `msg(...)` çağrılarının ilk argümanındaki dize
 * sabitleri (`t(n === 1 ? "A" : "B", ...)` gibi koşullular dahil).
 */
export function extractKeys(source: string): string[] {
  const keys: string[] = [];
  const call = /(?<![\w.$])(?:t|msg)\(/g;
  for (let match = call.exec(source); match; match = call.exec(source)) {
    let depth = 0;
    let i = call.lastIndex;
    let quote: string | null = null;
    let start = -1;
    for (; i < source.length; i++) {
      const c = source[i];
      if (quote) {
        if (c === "\\") {
          i++;
        } else if (c === quote) {
          if (depth === 0) keys.push(unescape(source.slice(start, i)));
          quote = null;
        }
        continue;
      }
      if (c === '"' || c === "'" || c === "`") {
        quote = c;
        start = i + 1;
      } else if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") {
        if (depth === 0) break;
        depth--;
      } else if (c === "," && depth === 0) break;
    }
  }
  return keys;
}

function sourceKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  for (const file of fs.readdirSync(SRC, { recursive: true })) {
    if (!/\.tsx?$/.test(file) || file.replace(/\\/g, "/").startsWith("i18n/")) continue;
    for (const key of extractKeys(fs.readFileSync(SRC + file, "utf8"))) keys.set(key, file);
  }
  return keys;
}

afterEach(() => setLanguage("en"));

/** İngilizce dışındaki diller (şimdilik yok, ADR 0078); eklenince testler onları da denetler. */
const translations = LANGUAGES.filter((language) => language.id !== "en");

describe("i18n", () => {
  it("returns English when no translation exists", () => {
    expect(getLanguage()).toBe("en");
    expect(t("Save")).toBe("Save");
    expect(t("Saved {file}.", { file: "a.kare" })).toBe("Saved a.kare.");
    expect(msg("Push")).toBe("Push");
    expect(translate("Add layer")).toBe("Add layer");
  });

  it("translates finished text from other packages exactly or by pattern", () => {
    const catalog = {
      "Add layer": "Ebene hinzufügen",
      'Apply pose "{name}"': 'Pose "{name}" anwenden',
    };
    expect(translateWith(catalog, "Add layer")).toBe("Ebene hinzufügen");
    expect(translateWith(catalog, 'Apply pose "Wave"')).toBe('Pose "Wave" anwenden');
    expect(translateWith(catalog, "Something unknown")).toBe("Something unknown");
  });

  it("finds keys in calls", () => {
    expect(
      extractKeys('t("A"); x.t("B"); msg(\'C\'); t(n === 1 ? "D" : "E", { n }); t(`F`)'),
    ).toEqual(["A", "C", "D", "E", "F"]);
    expect(sourceKeys().size).toBeGreaterThan(500);
  });

  it("every translation has every key in the source, tool names and hints", () => {
    const tools = createDefaultTools()
      .list()
      .flatMap((tool) => [tool.label, tool.hint]);
    for (const language of translations) {
      const catalog = catalogOf(language.id);
      const missing = [...sourceKeys().keys(), ...tools].filter((key) => !(key in catalog));
      expect(missing, language.name).toEqual([]);
    }
  });

  it("translations keep the placeholders", () => {
    const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const language of translations) {
      const broken = Object.entries(catalogOf(language.id)).filter(
        ([source, target]) => names(source).join() !== names(target).join(),
      );
      expect(broken, language.name).toEqual([]);
    }
  });
});
