// İçe aktarmalar (App.tsx'ten ayrıldı): ses, PSD (yeniden içe aktarma dahil), SVG/resim, video ve
// resim dizisi. Her biri dosya seçtirir, seçenekleri sorar ve tek bir geri alma adımı ekler.

import type { DocumentStore } from "@kare/core";
import type { Editor } from "@kare/tools";
import type { Dispatch, SetStateAction } from "react";
import {
  addAudioTrack,
  addLayer,
  importRasterSequence,
  locateLayer,
  createAudioTrack,
  updateMeta,
  type Layer,
} from "@kare/core";

import { useCallback } from "react";

import { askConfirm } from "./components/ConfirmDialog";

import { importSvg } from "@kare/io";
import { pickFile, pickFiles } from "./import/files";
import { loadSequence, sequenceName, sequenceOrder } from "./import/sequence";
import { openVideo, readVideoFrames, videoFramePlan, videoName, videoSize } from "./import/video";
import { fitToPage } from "./import/place";

import { largeFileMessage } from "./fileLimits";
import { BRUSH_IMAGE_ACCEPT, BRUSH_SET_ACCEPT, importBrushFile } from "./brushImportFlow";

import { t, translate } from "./i18n";
import { audioEngine } from "./audio/engine";
import { pickAudioFile, readAsDataUrl } from "./audio/importAudio";

import type { Reimport } from "./import/reimport";
import { type Notice } from "./appState";

/** useImports'ın kullandığı, çizicinin kendi değerleri. */
export interface ImportsEnv {
  readonly runFileTask: (task: () => Promise<void>) => Promise<void>;
  readonly setNotice: Dispatch<SetStateAction<Notice | null>>;
  readonly store: DocumentStore;
  readonly editor: Editor;
}

export function useImports(env: ImportsEnv) {
  const { runFileTask, setNotice, store, editor } = env;
  /** Ses dosyası seçtirip 0. kareden başlayan ses izi olarak ekler. */
  const importAudio = useCallback(
    () =>
      runFileTask(async () => {
        const file = await pickAudioFile();
        if (!file) return;
        const large = largeFileMessage(file);
        if (large) {
          setNotice({ kind: "error", text: large });
          return;
        }
        const src = await readAsDataUrl(file);
        const buffer = await audioEngine.decode(src);
        if (!buffer) {
          setNotice({
            kind: "error",
            text: t("Couldn't play {file}. Try MP3, WAV or OGG.", { file: file.name }),
          });
          return;
        }
        const current = store.getState().doc;
        store.execute(addAudioTrack(current, createAudioTrack(file.name, src)));
        const frames = Math.ceil(buffer.duration * current.meta.fps);
        if (
          frames > current.meta.duration &&
          (await askConfirm(
            t(
              "The audio is longer than the animation ({frames} frames). Make the animation that long?",
              {
                frames,
              },
            ),
            { confirm: t("Make it longer"), cancel: t("Keep length") },
          ))
        ) {
          store.execute(updateMeta(store.getState().doc, { duration: frames }));
        }
        setNotice({ kind: "info", text: t("Imported {file}.", { file: file.name }) });
      }),
    [store, runFileTask, setNotice],
  );

  /**
   * SVG ya da PSD dosyasını içe aktarır: dosya adıyla bir grup (SVG'de kök grupları vektör
   * katmanları, PSD'de katmanları resim katmanları), sayfaya sığdırılıp ortalanır ve etkin
   * katmanın üstüne eklenir (tek undo adımı).
   */
  /** Yeniden içe aktarmanın hedefi: etkin katmanın en üstteki kapsayıcısı (içe aktarılan kök). */
  const reimportTarget = useCallback((): Layer | null => {
    const activeId = editor.getState().activeLayerId;
    if (activeId === null) return null;
    const location = locateLayer(store.getState().doc.layers, activeId);
    if (!location) return null;
    const root = location.ancestors[0] ?? location.layer;
    return "children" in root ? root : null;
  }, [store, editor]);

  /**
   * PSD'yi yeniden içe aktarır (v2.3): seçili içe aktarmayı güncel dosyadan günceller; kemikler,
   * bağlar ve animasyon korunur. Pencere değişiklikleri önceden gösterir.
   */
  const reimportPsd = useCallback(
    () =>
      runFileTask(async () => {
        const target = reimportTarget();
        if (!target) {
          setNotice({
            kind: "error",
            text: t("Select the imported PSD group (or a layer inside it) first."),
          });
          return;
        }
        const file = await pickFile(".psd,image/vnd.adobe.photoshop");
        if (!file) return;
        const large = largeFileMessage(file);
        if (large) {
          setNotice({ kind: "error", text: large });
          return;
        }
        const name = file.name.replace(/.psd$/i, "");
        const psd = await import("./import/psd");
        const { reimportPsd: merge, reportText } = await import("./import/reimport");
        const read = psd.readPsdFile(await file.arrayBuffer());
        if (!read.ok) {
          setNotice({
            kind: "error",
            text: `${t("Couldn't read {file}.", { file: file.name })} ${translate(read.error)}`,
          });
          return;
        }
        type Plan = { result: Reimport } | { error: string };
        const plan = (options: { skipHidden?: boolean }): Plan => {
          const built = psd.buildPsdImport(read.file, name, options);
          if (!built.ok) return { error: built.error };
          const result = merge(store.getState().doc, target.id, built.result, file.name);
          return result ? { result } : { error: t("Nothing to update.") };
        };
        const { askPsdImport } = await import("./components/PsdImportDialog");
        const options = await askPsdImport(file.name, name, read.file, {
          targetName: target.name,
          describe: (o) => {
            const p = plan(o);
            return "result" in p ? { lines: reportText(p.result.report) } : p;
          },
        });
        if (!options) return;
        const p = plan(options);
        if (!("result" in p)) {
          setNotice({
            kind: "error",
            text: `${t("Couldn't update from {file}.", { file: file.name })} ${translate(p.error)}`,
          });
          return;
        }
        store.execute(p.result.command);
        setNotice({
          kind: "info",
          text: t("Updated {layer} from {file}: {changes}.", {
            layer: target.name,
            file: file.name,
            changes: reportText(p.result.report).join("; "),
          }),
        });
      }),
    [store, runFileTask, reimportTarget, setNotice],
  );

  const importArt = useCallback(
    (kind: "svg" | "psd") =>
      runFileTask(async () => {
        const file = await pickFile(
          kind === "svg" ? ".svg,image/svg+xml" : ".psd,image/vnd.adobe.photoshop",
        );
        if (!file) return;
        const large = largeFileMessage(file);
        if (large) {
          setNotice({ kind: "error", text: large });
          return;
        }
        const name = file.name.replace(/.(svg|psd)$/i, "");
        let result;
        if (kind === "svg") {
          result = importSvg(await file.text(), name);
        } else {
          // PSD (v2.3): önce okunur, pencere neyin kurulacağını gösterir, sonra kurulur.
          const psd = await import("./import/psd");
          const read = psd.readPsdFile(await file.arrayBuffer());
          if (!read.ok) {
            setNotice({
              kind: "error",
              text: `${t("Couldn't import {file}.", { file: file.name })} ${translate(read.error)}`,
            });
            return;
          }
          const { askPsdImport } = await import("./components/PsdImportDialog");
          const options = await askPsdImport(file.name, name, read.file);
          if (!options) return;
          result = psd.buildPsdImport(read.file, name, options);
        }
        if (!result.ok) {
          setNotice({
            kind: "error",
            text: `${t("Couldn't import {file}.", { file: file.name })} ${translate(result.error)}`,
          });
          return;
        }
        const current = store.getState().doc;
        const { layer, width, height, warnings } = result.result;
        const placed = { ...layer, transform: fitToPage(current.meta, width, height) };
        const activeId = editor.getState().activeLayerId;
        const location = activeId === null ? null : locateLayer(current.layers, activeId);
        const parentId = location?.parent?.id ?? null;
        const index = location ? location.index + 1 : current.layers.length;
        store.execute(
          addLayer(current, placed, parentId, index, kind === "svg" ? "Import SVG" : "Import PSD"),
        );
        editor.setActiveLayer(placed.id);
        // Etiketlerden iskelet kurulduysa (v2.3): kemiklerin yeri 0. karede düzeltilebilir.
        const rig =
          placed.type === "bone"
            ? t(
                placed.bones.length === 1
                  ? "It has {n} bone: fix their places on frame 0, pose them on later frames."
                  : "It has {n} bones: fix their places on frame 0, pose them on later frames.",
                { n: placed.bones.length },
              )
            : null;
        setNotice({
          kind: "info",
          text: [
            t("Imported {file}.", { file: file.name }),
            ...(rig ? [rig] : []),
            ...warnings.map(translate),
          ].join(" "),
        });
      }),
    [store, editor, runFileTask, setNotice],
  );

  /**
   * Video (v2.25): bir video seçtirir, seçenekleri sorar, kareleri belgenin kare hızında okur
   * ve resim dizisi gibi tek bir raster katmanı ekler.
   */
  const importVideo = useCallback(
    () =>
      runFileTask(async () => {
        const [file] = await pickFiles("video/mp4,video/webm,video/quicktime,video/*");
        if (!file) return;
        let opened;
        try {
          opened = await openVideo(file);
        } catch (error) {
          setNotice({
            kind: "error",
            text: t(error instanceof Error ? error.message : String(error)),
          });
          return;
        }
        try {
          const name = videoName(file.name);
          const { fps, duration } = store.getState().doc.meta;
          const { askVideoImport } = await import("./components/VideoImportDialog");
          const options = await askVideoImport(
            name,
            opened.info,
            fps,
            editor.getState().frame,
            duration,
          );
          if (!options) return;
          const plan = videoFramePlan(
            opened.info.duration,
            fps,
            options.step,
            options.from,
            options.to,
          );
          const size = videoSize(opened.info.width, opened.info.height, options.half);
          let sources: string[];
          try {
            sources = await readVideoFrames(opened.video, plan.times, size, (done, total) => {
              if (done % 10 === 0 && done < total) {
                setNotice({
                  kind: "info",
                  text: t("Reading video frames… {done} of {total}", { done, total }),
                });
              }
            });
          } catch (error) {
            setNotice({
              kind: "error",
              text: t(error instanceof Error ? error.message : String(error)),
            });
            return;
          }
          if (sources.length === 0) return;
          const current = store.getState().doc;
          const activeId = editor.getState().activeLayerId;
          const location = activeId === null ? null : locateLayer(current.layers, activeId);
          const { command, layerId, endFrame } = importRasterSequence(current, {
            name,
            width: size.width,
            height: size.height,
            sources,
            startFrame: options.startFrame,
            hold: options.step,
            guide: options.guide,
            parentId: location?.parent?.id ?? null,
            index: location ? location.index + 1 : current.layers.length,
            transform: fitToPage(current.meta, size.width, size.height),
          });
          store.execute(command);
          editor.setActiveLayer(layerId);
          setNotice({
            kind: "info",
            text: [
              t("Imported {n} video frames as {name}.", { n: sources.length, name }),
              ...(plan.truncated
                ? [t("Only the first {max} frames were imported.", { max: sources.length })]
                : []),
              ...(endFrame - 1 > current.meta.duration
                ? [t("The document is now {n} frames long.", { n: endFrame - 1 })]
                : []),
              options.guide
                ? t("It's a guide layer: draw the clean lines on a new layer above it.")
                : "",
            ]
              .filter(Boolean)
              .join(" "),
          });
        } finally {
          opened.close();
        }
      }),
    [store, editor, runFileTask, setNotice],
  );

  /**
   * Resim dizisi (v2.23): kaba animasyonun karelerini seçtirir, sıralar, seçenekleri sorar,
   * resimleri aynı boyutta çizimlere çevirir ve tek bir raster katmanı ekler.
   */
  const importSequence = useCallback(
    () =>
      runFileTask(async () => {
        const chosen = await pickFiles("image/png,image/jpeg");
        if (chosen.length === 0) return;
        const files = sequenceOrder(chosen);
        const name = sequenceName(files.map((f) => f.name));
        const { askSequenceImport } = await import("./components/SequenceImportDialog");
        const options = await askSequenceImport(
          name,
          files.map((f) => f.name),
          editor.getState().frame,
          store.getState().doc.meta.duration,
        );
        if (!options) return;
        let loaded;
        try {
          loaded = await loadSequence(files, (done, total) => {
            if (done % 10 === 0 && done < total) {
              setNotice({
                kind: "info",
                text: t("Importing images… {done} of {total}", { done, total }),
              });
            }
          });
        } catch (error) {
          setNotice({
            kind: "error",
            text: error instanceof Error ? error.message : String(error),
          });
          return;
        }
        const current = store.getState().doc;
        const activeId = editor.getState().activeLayerId;
        const location = activeId === null ? null : locateLayer(current.layers, activeId);
        const { command, layerId, endFrame } = importRasterSequence(current, {
          name,
          width: loaded.width,
          height: loaded.height,
          sources: loaded.sources,
          startFrame: options.startFrame,
          hold: options.hold,
          guide: options.guide,
          parentId: location?.parent?.id ?? null,
          index: location ? location.index + 1 : current.layers.length,
          transform: fitToPage(current.meta, loaded.width, loaded.height),
        });
        store.execute(command);
        editor.setActiveLayer(layerId);
        // Süre son karedir (v2.27); dizinin son karesi endFrame − 1.
        const extended = endFrame - 1 > current.meta.duration;
        setNotice({
          kind: "info",
          text: [
            t(
              files.length === 1
                ? "Imported {n} image as {name}."
                : "Imported {n} images as {name}.",
              {
                n: files.length,
                name,
              },
            ),
            ...(loaded.resized > 0
              ? [
                  loaded.resized === 1
                    ? t("1 image had a different size and was fitted to the first one.")
                    : t("{n} images had a different size and were fitted to the first one.", {
                        n: loaded.resized,
                      }),
                ]
              : []),
            ...(extended ? [t("The document is now {n} frames long.", { n: endFrame - 1 })] : []),
            options.guide
              ? t("It's a guide layer: draw the clean lines on a new layer above it.")
              : "",
          ]
            .filter(Boolean)
            .join(" "),
        });
      }),
    [store, editor, runFileTask, setNotice],
  );

  /**
   * Fırça içe aktarma (v2.26, Dosya menüsü ve sürükle-bırak): dosya verilmezse seçtirir; eklenen
   * ilk fırça çizim stiline geçer. Fırça eklendiyse `true` (Fırçalar paneli açılır).
   */
  const importBrushes = useCallback(
    async (dropped?: File): Promise<boolean> => {
      let added = false;
      await runFileTask(async () => {
        const file = dropped ?? (await pickFile(`${BRUSH_SET_ACCEPT},${BRUSH_IMAGE_ACCEPT}`));
        if (!file) return;
        const result = await importBrushFile(store, file);
        if (!result) return;
        if (!result.ok) {
          setNotice({ kind: "error", text: result.error });
          return;
        }
        const first = result.brushes[0];
        if (first) editor.perform({ type: "style", patch: { brush: first } });
        setNotice({ kind: "info", text: result.text });
        added = true;
      });
      return added;
    },
    [store, editor, runFileTask, setNotice],
  );

  return {
    importAudio,
    reimportTarget,
    reimportPsd,
    importArt,
    importVideo,
    importSequence,
    importBrushes,
  };
}
