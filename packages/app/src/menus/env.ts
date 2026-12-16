import type { DocumentStore } from "@kare/core";
import type { Editor } from "@kare/tools";
import { effectiveShortcuts, type AppAction, type ShortcutOverrides } from "../actions/actions";
import type { Clipboard } from "../clipboard";
import type { FloatingPanelId } from "../components/LayerPanels";
import { t } from "../i18n";
import type { LayerOps } from "../layerOps";
import type { MenuCommand } from "./menu";

/** Menülerin kullandığı uygulama hizmetleri (ADR 0083); `App` kurar, `MenuHost` dağıtır. */
export interface MenuServices {
  /** Düzenlenen doküman (aksiyon ya da sembol düzenlenirken onun görünümü). */
  readonly store: DocumentStore;
  readonly mainStore: DocumentStore;
  readonly editor: Editor;
  readonly layers: LayerOps;
  readonly clipboard: Clipboard;
  readonly notify: (text: string) => void;
  readonly openPanel: (id: FloatingPanelId) => void;
  readonly stopPlayback: () => void;
  /** Kısayollar penceresi, yalnızca bu ada uyan eylemlerle. */
  readonly editShortcut: (name: string) => void;
}

export interface MenuEnv extends MenuServices {
  /**
   * Uygulama eylemini (menüler ve paletteki komut) satıra çevirir: adı, kullanıcının güncel
   * kısayolu, etkinliği ve onay işareti. Bilinmeyen eylemde `null`.
   */
  action(id: string, label?: string): MenuCommand | null;
}

export function actionCommand(
  actions: readonly AppAction[],
  overrides: ShortcutOverrides,
  id: string,
  label?: string,
): MenuCommand | null {
  const action = actions.find((a) => a.id === id);
  if (!action) return null;
  const shortcut = effectiveShortcuts(action, overrides)[0];
  return {
    label: label ?? t(action.label),
    onSelect: action.run,
    ...((action.enabled?.() ?? true) ? {} : { disabled: true }),
    ...(action.checked ? { checked: action.checked() } : {}),
    ...(shortcut ? { shortcut } : {}),
  };
}
