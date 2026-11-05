import { createDocument, evaluate, type GroupLayer, type VectorLayer } from "@kare/core";
import { describe, expect, it } from "vitest";
import { importSvg, readJson, serializeJson } from "../src";
import { parsePathData } from "../src/svg/path-data";
import { parseXml } from "../src/svg/xml";

function imported(svg: string): {
  group: GroupLayer;
  layers: VectorLayer[];
  warnings: readonly string[];
} {
  const result = importSvg(svg, "test.svg");
  if (!result.ok) throw new Error(result.error);
  const group = result.result.layer;
  return {
    group,
    layers: group.children.filter((l): l is VectorLayer => l.type === "vector"),
    warnings: result.result.warnings,
  };
}

const svg = (body: string, attrs = 'width="200" height="100"') =>
  `<?xml version="1.0"?><!-- yorum --><svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;

describe("XML", () => {
  it("öğeler, nitelikler, varlıklar, yorum ve CDATA", () => {
    const root = parseXml(
      `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x "y">]><svg a='1' b="&amp;&#65;"><!-- c --><style><![CDATA[.a{fill:red}]]></style><g/></svg>`,
    );
    expect(root.name).toBe("svg");
    expect(root.attributes).toEqual({ a: "1", b: "&A" });
    expect(root.children.map((c) => c.name)).toEqual(["style", "g"]);
    expect(root.children[0]?.text).toBe(".a{fill:red}");
  });

  it("bozuk XML hata verir", () => {
    expect(() => parseXml("<svg><g></svg>")).toThrow();
    expect(() => parseXml("<svg")).toThrow();
  });
});

describe("path verisi", () => {
  it("M, L, H, V, Z; göreli komutlar; M'den sonraki çiftler L sayılır", () => {
    const [s] = parsePathData("M10 10 20 10 h10 v10 l-20 0 z");
    expect(s?.closed).toBe(true);
    expect(s?.segments.map((g) => g.to)).toEqual([
      { x: 20, y: 10 },
      { x: 30, y: 10 },
      { x: 30, y: 20 },
      { x: 10, y: 20 },
    ]);
  });

  it("S ve T kolu yansıtır; Q kübiğe çevrilir", () => {
    const [s] = parsePathData("M0 0 C0 10 10 10 10 0 S20 -10 20 0");
    expect(s?.segments[1]?.c1).toEqual({ x: 10, y: -10 });
    const [q] = parsePathData("M0 0 Q 15 30 30 0");
    expect(q?.segments[0]?.c1).toEqual({ x: 10, y: 20 });
    expect(q?.segments[0]?.c2).toEqual({ x: 20, y: 20 });
  });

  it("yay: uç noktası doğru, ortası yarıçapta", () => {
    const [s] = parsePathData("M100 0 A100 100 0 0 1 0 100");
    const last = s?.segments.at(-1);
    expect(last?.to).toEqual({ x: 0, y: 100 });
    // Çeyrek dairenin ortası: kübik t=0.5 noktası merkezden ~100 uzakta.
    const seg = s?.segments[0];
    if (!seg) throw new Error("no arc");
    const mid = {
      x: 0.125 * 100 + 0.375 * seg.c1.x + 0.375 * seg.c2.x + 0.125 * seg.to.x,
      y: 0.125 * 0 + 0.375 * seg.c1.y + 0.375 * seg.c2.y + 0.125 * seg.to.y,
    };
    expect(Math.hypot(mid.x, mid.y)).toBeCloseTo(100, 0);
  });

  it("birden çok alt yol; bozuk veri hata verir", () => {
    expect(parsePathData("M0 0 L1 1 M5 5 L6 6 Z")).toHaveLength(2);
    expect(() => parsePathData("M0 0 L 1")).toThrow();
    expect(() => parsePathData("X 1 2")).toThrow();
  });
});

describe("SVG içe aktarma", () => {
  it("dikdörtgen ve daire; varsayılan siyah dolgu, çizgi yok", () => {
    const { layers } = imported(
      svg(
        '<rect x="10" y="10" width="50" height="30" fill="#f00" stroke="blue" stroke-width="3"/><circle cx="100" cy="50" r="20"/>',
      ),
    );
    expect(layers).toHaveLength(1);
    const [rect, circle] = layers[0]?.shapes ?? [];
    expect(rect?.style).toMatchObject({ fill: "#ff0000", stroke: "#0000ff", strokeWidth: 3 });
    expect(rect?.contours[0]?.points.map((p) => [p.x, p.y])).toEqual([
      [10, 10],
      [60, 10],
      [60, 40],
      [10, 40],
    ]);
    expect(rect?.contours[0]?.closed).toBe(true);
    expect(circle?.style).toMatchObject({ fill: "#000000", stroke: null });
    // Daire: dört nokta, düzgün (smooth) kollar.
    expect(circle?.contours[0]?.points).toHaveLength(4);
    expect(circle?.contours[0]?.points.every((p) => p.mode === "smooth")).toBe(true);
  });

  it("kök gruplar ayrı katman (Inkscape etiketiyle); stil kalıtılır, dönüşüm uygulanır", () => {
    const { group, layers } = imported(
      svg(
        `<g id="body" fill="green" transform="translate(10 20)"><rect width="10" height="10"/></g>` +
          `<g inkscape:label="Head" transform="scale(2)"><g stroke="#123456"><line x1="0" y1="0" x2="5" y2="0"/></g></g>`,
      ),
    );
    expect(group.name).toBe("test.svg");
    expect(layers.map((l) => l.name)).toEqual(["body", "Head"]);
    expect(layers[0]?.shapes[0]?.style.fill).toBe("#008000");
    expect(layers[0]?.shapes[0]?.contours[0]?.points[0]).toMatchObject({ x: 10, y: 20 });
    const line = layers[1]?.shapes[0];
    expect(line?.style).toMatchObject({ stroke: "#123456", strokeWidth: 2 });
    expect(line?.contours[0]?.points[1]).toMatchObject({ x: 10, y: 0 });
  });

  it("<style> sınıfları ve style niteliği; viewBox ölçeklenir", () => {
    const { layers } = imported(
      svg(
        `<style>.st0{fill:#00f;stroke:none}</style><rect class="st0" width="10" height="10" style="fill:yellow"/><rect class="st0" x="20" width="10" height="10"/>`,
        'width="100" height="100" viewBox="0 0 50 50"',
      ),
    );
    const [first, second] = layers[0]?.shapes ?? [];
    expect(first?.style.fill).toBe("#ffff00");
    expect(second?.style.fill).toBe("#0000ff");
    // viewBox 50 → 100 piksel: iki kat.
    expect(second?.contours[0]?.points[1]).toMatchObject({ x: 60, y: 0 });
  });

  it("doğrusal gradyan (kutu birimi) ve durakları", () => {
    const { layers } = imported(
      svg(
        `<defs><linearGradient id="g"><stop offset="0" stop-color="red"/><stop offset="100%" style="stop-color:#00f"/></linearGradient></defs>` +
          `<rect x="0" y="0" width="100" height="50" fill="url(#g)"/>`,
      ),
    );
    const style = layers[0]?.shapes[0]?.style;
    expect(style?.fill).toBe("#ff0000");
    expect(style?.fillGradient).toMatchObject({
      type: "linear",
      from: { x: 0, y: 0 },
      to: { x: 100, y: 0 },
      stops: [
        { offset: 0, color: "#ff0000" },
        { offset: 1, color: "#0000ff" },
      ],
    });
  });

  it("desteklenmeyenler uyarıyla atlanır; gizli öğeler alınmaz", () => {
    const { layers, warnings } = imported(
      svg(
        '<text>hi</text><image href="a.png"/><rect width="5" height="5" display="none"/><rect width="5" height="5" opacity="0.5"/>',
      ),
    );
    expect(layers[0]?.shapes).toHaveLength(1);
    expect(warnings.join(" ")).toMatch(/Text/);
    expect(warnings.join(" ")).toMatch(/Images/);
    expect(warnings.join(" ")).toMatch(/Transparency/);
  });

  it("geçersiz dosya ve şekilsiz SVG okunur bir hata verir", () => {
    expect(importSvg("not xml", "x")).toMatchObject({ ok: false });
    expect(importSvg("<html></html>", "x")).toMatchObject({ ok: false });
    expect(importSvg(svg("<text>only</text>"), "x")).toMatchObject({ ok: false });
  });

  it("sonuç geçerli bir doküman katmanı; kaydedilip açılır ve çizilir", () => {
    const { group } = imported(
      svg(
        '<path d="M10 10 C20 0 30 0 40 10 A10 10 0 0 1 40 30 Z" fill="#abc" fill-rule="evenodd"/>',
      ),
    );
    const doc = { ...createDocument(), layers: [group] };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    expect(() => evaluate(doc, 0)).not.toThrow();
  });
});
