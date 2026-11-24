import { useEffect, type RefObject } from "react";

/**
 * Pencere ya da yüzen panel açılınca odağı kendine alır (v2.10.1): Esc ile kapatma, menüden
 * açıldıktan hemen sonra da çalışsın (Esc dinleyicisi pencerenin içindedir). Öğe `tabIndex={-1}`
 * almalıdır. İçeride zaten odaklı bir alan varsa (ör. autoFocus) dokunulmaz.
 */
export function useFocusOnOpen(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (element && !element.contains(document.activeElement)) {
      element.focus({ preventScroll: true });
    }
  }, [ref]);
}
