import { useCallback, useEffect, useState } from "react";
import { usePreference } from "./preferences";

export type ThemeName = "dark" | "light";
type ThemeChoice = ThemeName | "system";

const query = () => window.matchMedia("(prefers-color-scheme: light)");

/**
 * Açık/koyu tema. Kullanıcı seçmediyse işletim sisteminin tercihine uyar. Seçilen tema
 * `<html data-theme>` ile CSS değişkenlerine yansır.
 */
export function useTheme() {
  const [choice, setChoice] = usePreference<ThemeChoice>("theme", "system");
  const [systemLight, setSystemLight] = useState(() => query().matches);

  useEffect(() => {
    const media = query();
    const onChange = () => setSystemLight(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const resolved: ThemeName = choice === "system" ? (systemLight ? "light" : "dark") : choice;

  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);

  const toggle = useCallback(
    () => setChoice(resolved === "dark" ? "light" : "dark"),
    [resolved, setChoice],
  );
  const useSystem = useCallback(() => setChoice("system"), [setChoice]);

  return { resolved, toggle, useSystem };
}
