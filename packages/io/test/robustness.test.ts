import { createDocument, evaluate } from "@kare/core";
import { describe, expect, it } from "vitest";
import { openProject, readJson, readKare, writeKare } from "../src";
import { readFixtureText } from "./fixtures";

// Bozuk dosyalar: açılış hiçbir zaman istisna fırlatmamalı, anlaşılır bir hata vermeli; açılan
// her doküman da çizilebilmeli (evaluate hatasız).

describe("bozuk dosyalar", () => {
  const good = writeKare(createDocument());
  const cases: [string, () => ReturnType<typeof openProject>, RegExp][] = [
    ["boş dosya", () => openProject(new Uint8Array()), /not valid JSON|corrupt/],
    ["rastgele baytlar", () => openProject(new Uint8Array([1, 2, 3, 4, 5])), /not valid JSON/],
    ["yarım zip", () => readKare(good.slice(0, good.length / 2)), /package \(zip\) is corrupt/],
    ["bozuk JSON", () => readJson("{ not json"), /not valid JSON/],
    ["dizi", () => readJson("[]"), /not a kare project/],
    ["sürümsüz", () => readJson('{"layers": []}'), /missing formatVersion/],
  ];
  for (const [name, open, message] of cases) {
    it(`${name}: anlaşılır hata`, () => {
      const result = open();
      expect(result.ok).toBe(false);
      expect(!result.ok && result.error).toMatch(message);
    });
  }
});

/** Tohumlu sözde rastgele sayılar (test her seferinde aynı bozulmaları dener). */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** JSON ağacındaki rastgele bir değeri siler, türünü değiştirir ya da tuhaf bir değer yazar. */
function mutate(value: Json, next: () => number): Json {
  const weird: Json[] = [null, -1, 0, 1e9, "", "x", [], {}, true];
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T;
  if (Array.isArray(value)) {
    if (value.length === 0 || next() < 0.15) return pick(weird);
    const i = Math.floor(next() * value.length);
    if (next() < 0.2) return value.filter((_, k) => k !== i);
    return value.map((v, k) => (k === i ? mutate(v, next) : v));
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0 || next() < 0.15) return pick(weird);
    const key = pick(keys);
    if (next() < 0.2) {
      const { [key]: _removed, ...rest } = value;
      void _removed;
      return rest;
    }
    return { ...value, [key]: mutate(value[key] ?? null, next) };
  }
  return pick(weird);
}

describe("rastgele bozulmalar", () => {
  it("bozulan dosya ya anlaşılır hata verir ya da açılıp çizilir; asla çökmez", () => {
    const text = readFixtureText("format8-v0.14.0.json");
    const original = JSON.parse(text) as Json;
    const next = random(1);
    let opened = 0;
    for (let i = 0; i < 400; i++) {
      let damaged = original;
      for (let n = 1 + Math.floor(next() * 3); n > 0; n--) damaged = mutate(damaged, next);
      const result = readJson(JSON.stringify(damaged));
      if (result.ok) {
        opened++;
        for (const frame of [0, 12, 24]) evaluate(result.doc, frame);
      } else {
        expect(result.error.length).toBeGreaterThan(0);
      }
    }
    // Bazı bozulmalar zararsızdır (ör. bir adı değiştirmek); hepsi reddedilmemeli.
    expect(opened).toBeGreaterThan(0);
  });
});
