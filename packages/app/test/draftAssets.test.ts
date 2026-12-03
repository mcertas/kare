import { describe, expect, it } from "vitest";
import { ASSET_MIN_LENGTH, ASSET_PREFIX, createAssetLedger, hydrate } from "../src/draftAssets";

// Otomatik kayıtta büyük dosyaları ayrı saklama (v2.24).

const big = (tag: string) => `data:image/png;base64,${tag}${"A".repeat(ASSET_MIN_LENGTH)}`;

function ledger() {
  let n = 0;
  return createAssetLedger(() => `a${++n}`);
}

describe("otomatik kayıt dosyaları", () => {
  it("büyük data URL'leri referansla değiştirir; küçükler ve öteki metinler kalır", () => {
    const doc = { layers: [{ src: big("x") }, { src: "data:image/png;base64,small", name: "N" }] };
    const result = ledger().dehydrate(doc);
    expect(result.value).toEqual({
      layers: [{ src: `${ASSET_PREFIX}a1` }, { src: "data:image/png;base64,small", name: "N" }],
    });
    expect([...result.fresh]).toEqual([["a1", big("x")]]);
    expect([...result.used]).toEqual(["a1"]);
    // Geri dönüş birebir.
    expect(hydrate(result.value, (id) => result.fresh.get(id))).toEqual(doc);
  });

  it("kaydedilen dosya yeniden yazılmaz; değişmeyen alt ağaç aynı nesne kalır", () => {
    const l = ledger();
    const image = { src: big("x") };
    const vector = { shapes: [{ id: "s" }] };
    const first = l.dehydrate({ layers: [image, vector] });
    l.markSaved(first.fresh.keys());
    const second = l.dehydrate({ layers: [image, vector], name: "changed" });
    expect(second.fresh.size).toBe(0);
    expect([...second.used]).toEqual(["a1"]);
    const layers = (second.value as { layers: unknown[] }).layers;
    expect(layers[1]).toBe(vector);
    expect(layers[0]).toBe((first.value as { layers: unknown[] }).layers[0]);
  });

  it("yazma başarısızsa (kaydedildi işaretlenmezse) dosya bir sonraki kayıtta yine gelir", () => {
    const l = ledger();
    const image = { src: big("x") };
    l.dehydrate({ layers: [image] });
    const again = l.dehydrate({ layers: [image] });
    expect([...again.fresh.keys()]).toEqual(["a1"]);
  });

  it("yüklenen dosyalar deftere işlenir: aynı metin yeniden saklanmaz", () => {
    const l = ledger();
    l.remember("old", big("y"));
    const result = l.dehydrate({ src: big("y") });
    expect(result.value).toEqual({ src: `${ASSET_PREFIX}old` });
    expect(result.fresh.size).toBe(0);
  });

  it("bulunamayan referans boş metin olur", () => {
    expect(hydrate({ src: `${ASSET_PREFIX}missing` }, () => undefined)).toEqual({ src: "" });
  });
});
