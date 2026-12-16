import {
  deleteKeys,
  getChannel,
  type ChannelRef,
  type Command,
  type DocumentStore,
} from "@kare/core";
import { t } from "../i18n";
import type { MaybeItem } from "./menu";

interface KeyedField {
  readonly store: DocumentStore;
  readonly channel: ChannelRef;
  readonly frame: number;
  /** Dönülecek değer; `value` şu anki. */
  readonly initial: number;
  readonly value: number;
  /** Değeri bu kareye yazan komut. */
  readonly write: (value: number) => Command;
}

/** Canlandırılabilen sayı alanının menüsü: bu karede anahtar ekle ya da sil, varsayılana dön. */
export function keyedFieldItems(field: KeyedField): MaybeItem[] {
  const { store, channel, frame, initial, value, write } = field;
  const keys = getChannel(store.getState().doc.animation, channel)?.keys ?? [];
  const here = keys.some((k) => k.frame === frame);
  return [
    !here &&
      frame > 0 && {
        label: t("Add key here"),
        title: t("Keeps this value on this frame"),
        onSelect: () => store.execute({ ...write(value), label: "Add key" }),
      },
    here && {
      label: t("Delete key"),
      onSelect: () => store.execute(deleteKeys(store.getState().doc, [{ channel, frame }])),
    },
    keys.length > 0 && {
      label: t("Delete all its keys"),
      title: t("This value stops changing over time"),
      onSelect: () =>
        store.execute(
          deleteKeys(
            store.getState().doc,
            keys.map((k) => ({ channel, frame: k.frame })),
          ),
        ),
    },
    Math.abs(value - initial) > 1e-9 && {
      label: t("Reset to {value}", { value: Math.round(initial * 1000) / 1000 }),
      onSelect: () => store.execute(write(initial)),
    },
  ];
}
