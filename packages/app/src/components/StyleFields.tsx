import {
  addSwatch,
  addTexture,
  createId,
  defaultGradient,
  findLayer,
  type DocumentStore,
  type KareDocument,
  type ShapeStyle,
} from "@kare/core";
import { selectedShapes, type Editor, type EditorState } from "@kare/tools";
import { useRef } from "react";
import { readTextureFile } from "../brushImport";
import { BrushFields } from "./BrushFields";
import { ColorSwatch } from "./ColorPicker";
import { nextSwatchName, paletteEntries, type PaletteChoice } from "../palette";
import { showAlert } from "./ConfirmDialog";
import type { FillOptions } from "./FillEditor";
import { NumberField } from "./NumberField";

import { t } from "../i18n";
// Renk ve fırça alanları (v2.5): dolgu, çizgi, kalınlık ve fırça seçenek çubuğunda; çizim
// araçlarında ve şekil seçiliyken görünür. Önceden yan paneldeki Color bölümüydü. Şekil
// seçiliyse onun renkleri (bu karedeki halleri), değilse yeni şekillerin renkleri.

export type StylePart = "fill" | "stroke" | "width" | "brush";
export const ALL_STYLE_PARTS: readonly StylePart[] = ["fill", "stroke", "width", "brush"];

interface StyleFieldsProps {
  /** Düzenlenen doküman (aksiyon ya da sembol düzenlenirken onun görünümü). */
  doc: KareDocument;
  /** Asıl doküman ve depo: fırçalar ve dokular ana dokümanda tutulur. */
  mainDoc: KareDocument;
  mainStore: DocumentStore;
  editor: Editor;
  editorState: EditorState;
  /** Gösterilen alanlar: yalnızca aracın gerçekten kullandıkları. */
  parts?: readonly StylePart[];
  /** Fırçalar panelini açar. */
  onOpenBrushes?: (() => void) | undefined;
}

/** Seçili şekiller (etkin vektör katmanında); renk alanları bunları değiştirir. */
export function selectedStyleShapes(doc: KareDocument, editorState: EditorState) {
  const layer =
    editorState.activeLayerId === null ? undefined : findLayer(doc, editorState.activeLayerId);
  return layer?.type === "vector" ? selectedShapes(layer, editorState.selection) : [];
}

export function StyleFields({
  doc,
  mainDoc,
  mainStore,
  editor,
  editorState,
  parts = ALL_STYLE_PARTS,
  onOpenBrushes,
}: StyleFieldsProps) {
  const { activeLayerId } = editorState;
  const shapes = selectedStyleShapes(doc, editorState);
  // Tek şekil seçiliyse onun renkleri, değilse yeni şekillerin renkleri gösterilir.
  const only = shapes.length === 1 ? shapes[0] : undefined;
  // Canlanan renkler ve kalınlık bu karedeki halleriyle gösterilir.
  const shown = only && editor.getScene().layers.find((l) => l.id === activeLayerId);
  const animated =
    shown?.kind === "vector" ? shown.shapes.find((s) => s.id === only?.id)?.style : undefined;
  const style = animated ?? only?.style ?? editorState.style;

  const setStyle = (patch: Partial<ShapeStyle>, transaction?: string) =>
    editor.perform({ type: "style", patch, transaction });

  // Renk paleti (v2.26): ana dokümanın örnekleri; seçmek rengi uygular ve bağlar, "+" geçerli
  // rengi yeni örnek olarak ekleyip bağlar.
  const entries = paletteEntries(mainDoc);
  const paletteChoice = (part: "fill" | "stroke"): PaletteChoice => {
    const key = part === "fill" ? "fillSwatch" : "strokeSwatch";
    return {
      entries,
      linked: style[key],
      onPick: (entry) => setStyle({ [part]: entry.color, [key]: entry.id }),
      onAdd: (color) => {
        const id = createId("sw");
        const transaction = createId("tx");
        mainStore.execute(
          addSwatch(mainStore.getState().doc, nextSwatchName(mainStore.getState().doc), color, id),
          transaction,
        );
        setStyle({ [part]: color, [key]: id }, transaction);
      },
    };
  };

  // Gradyan ve doku: seçili şekiller için (yeni şekillerin rengi yalnızca düz renk).
  const textureInput = useRef<HTMLInputElement>(null);
  const first = shapes[0];
  const shapeStyle = animated ?? first?.style;
  /** Gradyan/doku verilen şeklin dolgusu yoksa ilk durağın rengi yedek dolgu olur. */
  const withFallback = (color: string | undefined) =>
    style.fill === null && color ? { fill: color } : {};
  const fillOptions: FillOptions = {
    gradient: shapeStyle?.fillGradient,
    texture: shapeStyle?.fillTexture,
    textures: mainDoc.textures ?? [],
    enabled: shapes.length > 0,
    makeGradient: (type) =>
      first
        ? defaultGradient(first, type, style.fill ?? editorState.style.fill ?? "#000000")
        : { type, from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, stops: [] },
    onGradient: (fillGradient, tx) =>
      setStyle({ fillGradient, ...withFallback(fillGradient?.stops[0]?.color) }, tx),
    onTexture: (fillTexture, tx) => setStyle({ fillTexture, ...withFallback("#ffffff") }, tx),
    onImportTexture: () => textureInput.current?.click(),
  };
  const importTexture = async (file: File) => {
    try {
      const texture = await readTextureFile(file);
      mainStore.execute(addTexture(mainStore.getState().doc, texture));
      setStyle({
        fillTexture: { textureId: texture.id, scale: 1, angle: 0 },
        ...withFallback("#ffffff"),
      });
    } catch {
      void showAlert(t("Couldn't open the image. Choose a PNG, JPEG, WebP or GIF file."));
    }
  };

  return (
    <div
      className="tool-options style-fields"
      title={
        shapes.length > 0
          ? shapes.length === 1
            ? t("Colors of the {n} selected shape", { n: shapes.length })
            : t("Colors of the {n} selected shapes", { n: shapes.length })
          : t("Colors of new shapes")
      }
    >
      {shapes.length > 0 && (
        <span className="style-target">
          {shapes.length === 1
            ? t("{n} shape", { n: shapes.length })
            : t("{n} shapes", { n: shapes.length })}
        </span>
      )}
      {parts.includes("fill") && (
        <ColorSwatch
          label={t("Fill")}
          value={style.fill}
          onChange={(fill, tx) => setStyle({ fill }, tx)}
          fill={fillOptions}
          palette={paletteChoice("fill")}
        />
      )}
      <input
        ref={textureInput}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void importTexture(file);
        }}
      />
      {parts.includes("stroke") && (
        <ColorSwatch
          label={t("Stroke")}
          value={style.stroke}
          onChange={(stroke, tx) => setStyle({ stroke }, tx)}
          palette={paletteChoice("stroke")}
        />
      )}
      {parts.includes("width") && (
        <NumberField
          label={t("Width")}
          value={style.strokeWidth}
          min={0}
          max={500}
          onCommit={(strokeWidth, tx) => setStyle({ strokeWidth }, tx)}
        />
      )}
      {parts.includes("brush") && (
        <BrushFields
          doc={mainDoc}
          brush={style.brush}
          width={style.strokeWidth}
          onChange={(patch, tx) => setStyle(patch, tx)}
          onOpenBrushes={onOpenBrushes}
        />
      )}
    </div>
  );
}
