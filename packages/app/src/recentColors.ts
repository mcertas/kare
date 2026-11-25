import { readPreference, writePreference } from "./preferences";

// Son kullanılan renkler (v2.16): renk seçicide küçük kutucuklar. Belgeye değil tarayıcıya
// aittir (tercih); en yeni başta, tekrarsız.

const KEY = "recentColors";
export const RECENT_COLOR_COUNT = 8;
const HEX = /^#[0-9a-f]{6}$/i;

/** Listenin başına ekler; aynı renk varsa öne alınır. */
export function withRecentColor(list: readonly string[], color: string): string[] {
  const value = color.toLowerCase();
  if (!HEX.test(value)) return [...list];
  return [value, ...list.filter((c) => c !== value)].slice(0, RECENT_COLOR_COUNT);
}

export function readRecentColors(): string[] {
  const stored = readPreference<unknown>(KEY, []);
  return Array.isArray(stored)
    ? stored.filter((c): c is string => typeof c === "string" && HEX.test(c))
    : [];
}

export function rememberRecentColor(color: string): string[] {
  const next = withRecentColor(readRecentColors(), color);
  writePreference(KEY, next);
  return next;
}
