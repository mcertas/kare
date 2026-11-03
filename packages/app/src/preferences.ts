import { useCallback, useState } from "react";

// Kullanıcı tercihleri (kısayollar, panel yerleşimi, tema, tur). Tarayıcıya özgü kolaylıklar
// olduğu için localStorage'da; erişilemezse (gizli pencere vb.) varsayılanlarla çalışılır.

const PREFIX = "kare.";

export function readPreference<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writePreference(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Kaydedilemezse oturum boyunca bellekte kalır.
  }
}

/** `useState` gibi; değer değişince tercihlere yazılır. */
export function usePreference<T>(key: string, fallback: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => readPreference(key, fallback));
  const set = useCallback(
    (next: T) => {
      setValue(next);
      writePreference(key, next);
    },
    [key],
  );
  return [value, set];
}
