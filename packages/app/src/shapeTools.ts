import { readPreference, writePreference } from "./preferences";

// Hazır şekil araçları araç çubuğunda tek düğmedir (Shapes); hangisinin çizileceği seçenek
// çubuğundan seçilir. Araçlar, kısayolları ve komut paletindeki yerleri ayrı kalır.

export const SHAPE_TOOLS = ["rectangle", "ellipse", "triangle", "polygon"] as const;

export const isShapeTool = (id: string): boolean => (SHAPE_TOOLS as readonly string[]).includes(id);

const KEY = "toolbar.shape";

/** Araç çubuğundaki düğmenin açacağı şekil: en son kullanılan. */
export function lastShape(): string {
  const id = readPreference<string>(KEY, "rectangle");
  return isShapeTool(id) ? id : "rectangle";
}

export function rememberShape(id: string): void {
  if (isShapeTool(id) && id !== lastShape()) writePreference(KEY, id);
}
