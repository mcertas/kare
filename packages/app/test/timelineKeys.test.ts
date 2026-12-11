import { describe, expect, it } from "vitest";
import type { KeyRef } from "@kare/core";
import { clickKeySelection, isAdditive } from "../src/components/timelineKeys";

// Zaman çizelgesinde çoklu anahtar seçimi (v2.26.1): Ctrl/Cmd+tık da Shift+tık gibi ekler.

const key = (frame: number, layerId = "a"): KeyRef => ({
  channel: { kind: "layer", layerId, property: "x" },
  frame,
});
const id = (ref: KeyRef) => String(ref.frame);
const frames = (m: Map<string, KeyRef>) =>
  [...m.values()].map((r) => r.frame).sort((a, b) => a - b);
const none = { shiftKey: false, ctrlKey: false, metaKey: false };

describe("çoklu anahtar seçimi", () => {
  it("Shift, Ctrl ve Cmd ekleme kipidir", () => {
    expect(isAdditive(none)).toBe(false);
    expect(isAdditive({ ...none, shiftKey: true })).toBe(true);
    expect(isAdditive({ ...none, ctrlKey: true })).toBe(true);
    expect(isAdditive({ ...none, metaKey: true })).toBe(true);
  });

  it("ekleme kipinde seçili olmayan eklenir, seçili olan çıkarılır", () => {
    const one = clickKeySelection([key(0)], [key(12)], true, id);
    expect(frames(one)).toEqual([0, 12]);
    const two = clickKeySelection([...one.values()], [key(24)], true, id);
    expect(frames(two)).toEqual([0, 12, 24]);
    expect(frames(clickKeySelection([...two.values()], [key(12)], true, id))).toEqual([0, 24]);
  });

  it("düz tık: seçili olmayanı tek başına seçer, seçili olana tıklamak seçimi korur", () => {
    const selection = [key(0), key(12)];
    expect(frames(clickKeySelection(selection, [key(24)], false, id))).toEqual([24]);
    expect(frames(clickKeySelection(selection, [key(12)], false, id))).toEqual([0, 12]);
  });

  it("birkaç anahtarlı işaret (kapalı grup satırı) hep birlikte eklenir ya da çıkarılır", () => {
    const group = [key(6), key(6, "b")];
    const gid = (r: KeyRef) => `${r.channel.kind === "layer" ? r.channel.layerId : ""}@${r.frame}`;
    const added = clickKeySelection([key(0)], group, true, gid);
    expect(added.size).toBe(3);
    expect(clickKeySelection([...added.values()], group, true, gid).size).toBe(1);
  });
});
