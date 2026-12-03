import { useSyncExternalStore } from "react";
import { readPreference, writePreference } from "../preferences";
import { tr } from "./tr";
import { trPanels } from "./trPanels";

/**
 * Arayüz dili (v2.23). kare'nin evrensel dili İngilizcedir: kaynak koddaki İngilizce metin
 * aynı zamanda çeviri anahtarıdır (`t("Save")`). Bir dilin sözlüğünde karşılığı olmayan metin
 * İngilizce gösterilir; eksik çeviri hiçbir şeyi bozmaz.
 *
 * Çekirdekten (`core`, `tools`) gelen hazır İngilizce metinler (geri alma geçmişindeki işlem
 * adları, araç adları) DOM'suz paketlerde çevrilmez; ekrana basılırken `translate` ile çevrilir.
 * Değişken parçalı metinler sözlükte `{name}` yer tutucusuyla yazılır ve kalıp olarak eşlenir.
 */

export type Language = "en" | "tr";

/** Dil seçenekleri; adlar her zaman kendi dillerinde yazılır, çevrilmez. */
export const LANGUAGES: readonly { readonly id: Language; readonly name: string }[] = [
  { id: "en", name: "English" },
  { id: "tr", name: "Türkçe" },
];

export type Catalog = Readonly<Record<string, string>>;

const CATALOGS: Readonly<Record<Language, Catalog>> = { en: {}, tr: { ...trPanels, ...tr } };

type Params = Readonly<Record<string, string | number>>;

function detectLanguage(): Language {
  const saved = readPreference<Language | null>("language", null);
  if (saved && saved in CATALOGS) return saved;
  // Yalnızca tarayıcıda: Node testleri makinenin diline göre değişmesin.
  const system =
    typeof document === "undefined" || typeof navigator === "undefined" ? "" : navigator.language;
  return system.toLowerCase().startsWith("tr") ? "tr" : "en";
}

let current: Language = detectLanguage();
const listeners = new Set<() => void>();

function applyDocumentLanguage(): void {
  if (typeof document !== "undefined") document.documentElement.lang = current;
}
applyDocumentLanguage();

export function getLanguage(): Language {
  return current;
}

/** Dili değiştirir ve tercihlere yazar; `useLanguage` kullanan bileşenler yeniden çizilir. */
export function setLanguage(language: Language): void {
  writePreference("language", language);
  if (language === current) return;
  current = language;
  applyDocumentLanguage();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Kökte (App) çağrılır: dil değişince bütün ağaç yeniden çizilir (bileşenler `memo`
 * kullanmadığı için alt bileşenler de güncel `t` sonucunu görür).
 */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage, getLanguage);
}

function fill(template: string, params: Params | undefined): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in params ? String(params[key]) : whole,
  );
}

/**
 * Çeviri anahtarını işaretler, çevirmez (gettext'teki `N_`): modül düzeyindeki sabit listelerde
 * metin `msg("...")` ile yazılır, gösterilirken `t(...)` ile çevrilir. Sözlük testi bu
 * işaretlerden anahtarları toplar.
 */
export function msg(source: string): string {
  return source;
}

/** İngilizce kaynak metni etkin dile çevirir; `{name}` yer tutucuları `params` ile dolar. */
export function t(source: string, params?: Params): string {
  return fill(CATALOGS[current][source] ?? source, params);
}

interface Pattern {
  readonly regex: RegExp;
  readonly keys: readonly string[];
  readonly target: string;
}

const patternCache = new Map<Catalog, readonly Pattern[]>();

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Sözlükteki yer tutuculu anahtarlardan eşleme kalıpları (dil başına bir kez). */
function patternsOf(catalog: Catalog): readonly Pattern[] {
  const cached = patternCache.get(catalog);
  if (cached) return cached;
  const patterns: Pattern[] = [];
  for (const [source, target] of Object.entries(catalog)) {
    if (!/\{\w+\}/.test(source)) continue;
    const keys: string[] = [];
    const body = source
      .split(/(\{\w+\})/)
      .map((part) => {
        const key = /^\{(\w+)\}$/.exec(part)?.[1];
        if (key === undefined) return escapeRegex(part);
        keys.push(key);
        return "(.+?)";
      })
      .join("");
    patterns.push({ regex: new RegExp(`^${body}$`, "s"), keys, target });
  }
  // Daha uzun (daha belirli) kalıplar önce denensin.
  patterns.sort((a, b) => b.regex.source.length - a.regex.source.length);
  patternCache.set(catalog, patterns);
  return patterns;
}

/**
 * Başka bir paketin ürettiği hazır İngilizce metni çevirir: önce birebir, sonra yer tutuculu
 * kalıplarla (ör. `Apply pose "{name}"`). Eşleşme yoksa metin olduğu gibi döner.
 */
export function translate(text: string): string {
  const catalog = CATALOGS[current];
  const exact = catalog[text];
  if (exact !== undefined) return exact;
  for (const pattern of patternsOf(catalog)) {
    const match = pattern.regex.exec(text);
    if (!match) continue;
    const params: Record<string, string> = {};
    pattern.keys.forEach((key, i) => {
      params[key] = match[i + 1] ?? "";
    });
    return fill(pattern.target, params);
  }
  return text;
}

/** Testler için: bir dilin sözlüğü. */
export function catalogOf(language: Language): Catalog {
  return CATALOGS[language];
}
