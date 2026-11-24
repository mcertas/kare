import { useEffect, useState } from "react";

// Tablet düzeni (v2.10 2. bölüm). Masaüstü düzeni değişmez; tablet düzeni tuvali öne çıkarır:
// araçlar bir seçiciye, katman ve ayarlar açılır bir çekmeceye, kalınlık ve geri alma kenardaki
// şeride taşınır, zaman çizelgesi katlanır.

/** Kullanıcı tercihi: `auto` dokunmatik ana girişte tablet düzeni, diğerleri elle. */
export type TabletPreference = "auto" | "on" | "off";

/** Etkin düzen tablet mi? `coarse`: ana işaretçi dokunmatik (parmak). */
export function isTabletLayout(preference: TabletPreference, coarse: boolean): boolean {
  return preference === "on" || (preference === "auto" && coarse);
}

/** Tercihi tersine çevirir (View menüsü): şu an tabletse kapalı, değilse açık olur. */
export function toggledTabletPreference(current: boolean): TabletPreference {
  return current ? "off" : "on";
}

const COARSE = "(pointer: coarse)";

/** Ana işaretçinin dokunmatik olup olmadığını izler (ör. tablete klavye takılınca değişir). */
export function useCoarsePointer(): boolean {
  const query = () =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(COARSE)
      : null;
  const [coarse, setCoarse] = useState(() => query()?.matches ?? false);
  useEffect(() => {
    const media = query();
    if (!media) return;
    const update = () => setCoarse(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return coarse;
}

/** Katlanmış zaman çizelgesinin yüksekliği (oynatma düğmeleri ve kare cetveli), piksel. */
export const COLLAPSED_TIMELINE_HEIGHT = 120;
/** Tablette açılan zaman çizelgesinin en az yüksekliği. */
export const EXPANDED_TIMELINE_MIN = 300;
