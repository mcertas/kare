import { boxBounds, createId, findLayer, setLayerText } from "@kare/core";
import { transformPoint } from "@kare/geometry";
import { worldToScreen, type Viewport } from "@kare/render";
import { NEW_TEXT, type Editor } from "@kare/tools";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { t } from "../i18n";
/** Yazma kutusunun yazının altındaki boşluğu, ekran pikseli. */
const GAP = 6;

/**
 * Tuvalde yazı düzenleme (v2.16): Text aracıyla açılan ya da tıklanan metnin hemen altında bir
 * yazma kutusu. Yazılan her harf tuvaldeki metne anında yansır; bir yazma oturumu tek geri alma
 * adımıdır. Enter ya da Esc bitirir, Shift+Enter yeni satır açar.
 */
export function TextEditBox({ editor, viewport }: { editor: Editor; viewport: Viewport | null }) {
  const state = useSyncExternalStore(editor.subscribe, editor.getState);
  const id = state.editingTextId;
  if (id === null || id !== state.activeLayerId || !viewport) return null;
  return <TextEditField key={id} editor={editor} id={id} viewport={viewport} />;
}

function TextEditField({
  editor,
  id,
  viewport,
}: {
  editor: Editor;
  id: string;
  viewport: Viewport;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [transaction] = useState(() => createId("tx"));
  // Belge her değiştiğinde tuval (üst bileşen) yeniden çizilir; içerik ve yer buradan okunur.
  const layer = findLayer(editor.document(), id);
  const text = layer?.type === "vector" ? layer.text : undefined;

  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.focus();
    // Yeni metnin yer tutucu yazısı seçili gelir: yazınca yerini alır.
    if (field.value === NEW_TEXT) field.select();
    else field.setSelectionRange(field.value.length, field.value.length);
  }, []);

  if (!text) return null;
  const resolved = editor.getScene().layers.find((l) => l.id === id);
  const box = resolved?.kind === "vector" ? boxBounds(resolved) : null;
  if (!resolved || !box) return null;
  const corners = [
    { x: box.x, y: box.y },
    { x: box.x + box.width, y: box.y },
    { x: box.x, y: box.y + box.height },
    { x: box.x + box.width, y: box.y + box.height },
  ].map((p) => worldToScreen(viewport, transformPoint(resolved.matrix, p)));
  const left = Math.min(...corners.map((p) => p.x));
  const bottom = Math.max(...corners.map((p) => p.y));
  // Başka bir metne geçildiyse onun kutusu açık kalsın.
  const finish = () => {
    if (editor.getState().editingTextId === id) editor.editText(null);
  };

  return (
    <textarea
      ref={ref}
      className="canvas-text-editor"
      aria-label={t("Edit text on the canvas")}
      rows={Math.min(6, Math.max(1, text.content.split("\n").length))}
      value={text.content}
      style={{ left, top: bottom + GAP, fontFamily: text.font }}
      onChange={(e) => {
        const current = editor.document();
        editor.execute(
          setLayerText(current, id, { content: e.target.value }, "Type text"),
          transaction,
        );
      }}
      onKeyDown={(e) => {
        // Kısayollar yazarken çalışmasın.
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
          e.preventDefault();
          finish();
        }
      }}
      onBlur={finish}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}
