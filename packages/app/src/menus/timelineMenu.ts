import {
  addClip,
  addMarker,
  createClip,
  insertFrames,
  createMarker,
  deleteAudioTrack,
  deleteClips,
  deleteMarker,
  findAction,
  listInterpolations,
  updateAudioTrack,
  updateClip,
  updateMeta,
  type ActionClip,
  type AudioTrack,
  type Id,
  type Marker,
} from "@kare/core";
import { addKeysCommand } from "../addKeys";
import { t, translate } from "../i18n";
import type { Playback } from "../usePlayback";
import { holdMenu } from "./drawingMenu";
import type { MenuEnv } from "./env";
import type { MaybeItem, MenuGroup } from "./menu";

/** Anahtarın ara değerleme türleri; `current`: işaretli olan. */
export function interpolationItems(
  current: string | null | undefined,
  title: string,
  onSelect: (id: string) => void,
) {
  return listInterpolations().map((i) => ({
    label: translate(i.label),
    checked: i.id === current,
    title,
    onSelect: () => onSelect(i.id),
  }));
}

const goTo = (env: MenuEnv, frame: number) => {
  env.stopPlayback();
  env.editor.setFrame(frame);
};

function addMarkerHere(env: MenuEnv, frame: number, edit: (id: Id) => void) {
  const marker = createMarker(frame);
  env.mainStore.execute(addMarker(env.mainStore.getState().doc, marker));
  edit(marker.id);
}

const FRAME_COUNTS = [1, 2, 4, 6, 12, 24] as const;

/** Araya kare ekleme ve çıkarma; bütün katmanlar, ses ve işaretçiler birlikte kayar. */
export function insertFramesMenus(env: MenuEnv, frame: number): MaybeItem[] {
  if (env.editor.getState().actionId !== null || frame < 1) return [];
  const menu = (sign: 1 | -1): MenuGroup => ({
    label: sign > 0 ? t("Insert frames here") : t("Remove frames from here"),
    title:
      sign > 0
        ? t("Everything from this frame on moves later, in every layer")
        : t("Removes these frames and their keys in every layer; what follows moves earlier"),
    items: FRAME_COUNTS.map((count) => ({
      label: count === 1 ? t("1 frame") : t("{n} frames", { n: count }),
      onSelect: () => {
        env.stopPlayback();
        env.store.execute(insertFrames(env.store.getState().doc, frame, sign * count));
      },
    })),
  });
  return [menu(1), menu(-1)];
}

/** Cetvelin menüsü; kare açılmadan önce o kareye gidilmiş olur. */
export function rulerMenu(
  env: MenuEnv,
  frame: number,
  edit: (id: Id) => void,
  playback: Pick<Playback, "range" | "setRange">,
): MaybeItem[] {
  const main = env.editor.getState().actionId === null;
  const { duration } = env.store.getState().doc.meta;
  return [
    { heading: t("Frame {n}", { n: frame }) },
    main && {
      label: t("Add marker here"),
      onSelect: () => addMarkerHere(env, frame, edit),
    },
    frame > 0 &&
      frame !== duration && {
        label: t("End the animation here"),
        title: t("Sets Duration to this frame"),
        onSelect: () =>
          env.store.execute(updateMeta(env.store.getState().doc, { duration: frame })),
      },
    ...insertFramesMenus(env, frame),
    "separator",
    frame > 0 &&
      frame < duration && {
        label: t("Play from here"),
        title: t("Playback starts and loops from this frame; export isn't affected"),
        onSelect: () => {
          const to = playback.range?.to ?? duration;
          playback.setRange({ from: frame, to: to > frame ? to : duration });
        },
      },
    frame > 1 && {
      label: t("Play to here"),
      title: t("Playback stops or loops at this frame; export isn't affected"),
      onSelect: () => {
        const from = playback.range?.from ?? 1;
        playback.setRange({ from: from < frame ? from : 1, to: frame });
      },
    },
    playback.range !== null && {
      label: t("Play the whole animation"),
      onSelect: () => playback.setRange(null),
    },
    env.action("playback.toggle"),
    env.action("animation.onionSkin", t("Onion skin")),
    main && env.action("animation.exposureSheet"),
  ];
}

/** Satırın boş yerinin menüsü: etkin katmana bu karede ekleme. */
export function trackMenu(
  env: MenuEnv,
  frame: number,
  edit: (id: Id) => void,
  paste: MaybeItem,
): MaybeItem[] {
  const main = env.editor.getState().actionId === null;
  const layerId = env.editor.getState().activeLayerId;
  const newKeys: MenuGroup = {
    label: t("Interpolation for new keys"),
    items: interpolationItems(
      env.editor.getState().interpolation,
      t("Use this for keys you create from now on"),
      (id) => env.editor.setInterpolation(id),
    ),
  };
  return [
    {
      label: t("Add key here"),
      title: t("Keeps the layer as it is on this frame"),
      onSelect: () => {
        const command = addKeysCommand(env.store, env.editor);
        if (command) env.store.execute(command);
      },
    },
    paste,
    env.action("animation.newDrawing", t("New drawing here")),
    env.action("animation.duplicateDrawing", t("Duplicate drawing here")),
    layerId !== null && holdMenu(env, layerId),
    main && { label: t("Add marker here"), onSelect: () => addMarkerHere(env, frame, edit) },
    "separator",
    ...insertFramesMenus(env, frame),
    "separator",
    newKeys,
  ];
}

export function markerMenu(env: MenuEnv, marker: Marker, edit: (id: Id) => void): MaybeItem[] {
  return [
    { label: t("Edit marker…"), onSelect: () => edit(marker.id) },
    {
      label: t("Go to frame {n}", { n: marker.frame }),
      onSelect: () => goTo(env, marker.frame),
    },
    "separator",
    {
      label: t("Delete"),
      onSelect: () => env.mainStore.execute(deleteMarker(env.mainStore.getState().doc, marker.id)),
    },
  ];
}

const SPEEDS = [0.5, 1, 2] as const;
const REPEATS = [1, 2, 3, 4] as const;

export function clipMenu(env: MenuEnv, clip: ActionClip): MaybeItem[] {
  const doc = () => env.mainStore.getState().doc;
  const action = findAction(doc(), clip.actionId);
  const patch = (value: Partial<Pick<ActionClip, "repeat" | "speed">>) =>
    env.mainStore.execute(updateClip(doc(), clip.id, value));
  return [
    action && {
      label: t('Edit action "{name}"', { name: action.name }),
      onSelect: () => {
        env.stopPlayback();
        env.editor.setEditingAction(action.id);
      },
    },
    { label: t("Go to frame {n}", { n: clip.start }), onSelect: () => goTo(env, clip.start) },
    "separator",
    {
      label: t("Repeat"),
      items: REPEATS.map((repeat) => ({
        label: `×${repeat}`,
        checked: clip.repeat === repeat,
        onSelect: () => patch({ repeat }),
      })),
    },
    {
      label: t("Speed"),
      items: SPEEDS.map((speed) => ({
        label: `${speed * 100}%`,
        checked: clip.speed === speed,
        onSelect: () => patch({ speed }),
      })),
    },
    "separator",
    action && {
      label: t("Duplicate after it"),
      onSelect: () =>
        env.mainStore.execute(
          addClip(doc(), {
            ...clip,
            ...createClip(clip.actionId, clip.start + (action.duration * clip.repeat) / clip.speed),
            repeat: clip.repeat,
            speed: clip.speed,
          }),
        ),
    },
    {
      label: t("Delete"),
      shortcut: "Delete",
      onSelect: () => env.mainStore.execute(deleteClips(doc(), new Set([clip.id]))),
    },
  ];
}

export function audioMenu(env: MenuEnv, track: AudioTrack, settings: () => void): MaybeItem[] {
  const { frame } = env.editor.getState();
  const doc = () => env.mainStore.getState().doc;
  const set = (patch: Parameters<typeof updateAudioTrack>[2], label: string) =>
    env.mainStore.execute(updateAudioTrack(doc(), track.id, patch, label));
  return [
    { label: t("Sound settings…"), onSelect: settings },
    {
      label: track.muted ? t("Unmute") : t("Mute"),
      onSelect: () => set({ muted: !track.muted }, track.muted ? "Unmute audio" : "Mute audio"),
    },
    frame > 0 &&
      frame !== track.startFrame && {
        label: t("Start at the current frame ({n})", { n: frame }),
        onSelect: () => set({ startFrame: frame }, "Move audio"),
      },
    "separator",
    {
      label: t("Remove audio"),
      onSelect: () => env.mainStore.execute(deleteAudioTrack(doc(), track.id)),
    },
  ];
}
