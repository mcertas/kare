import { describe, expect, it } from "vitest";
import {
  addScene,
  createDocument,
  defaultPerspective,
  nearestPerspectiveDirection,
  perspectiveDirections,
  perspectiveLines,
  projectOnLine,
  setPerspective,
  switchScene,
  withPerspectiveKind,
  type PerspectiveGuide,
} from "../src";

const page = { width: 800, height: 600 };
const cross = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x * b.y - a.y * b.x;

describe("perspektif kılavuzu (v2.26)", () => {
  it("tek noktalıda kaçış noktasına, yataya ve dikeye; iki noktalıda ufka dik yön", () => {
    const one = defaultPerspective(1, page);
    const at = { x: 100, y: 500 };
    const dirs = perspectiveDirections(one, at);
    expect(dirs).toHaveLength(3);
    expect(dirs).toContainEqual({ x: 1, y: 0 });
    expect(dirs.some((d) => Math.abs(d.x) < 1e-9 && Math.abs(Math.abs(d.y) - 1) < 1e-9)).toBe(true);

    const tilted: PerspectiveGuide = {
      kind: 2,
      vanishing: [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 0 },
      ],
    };
    const vertical = perspectiveDirections(tilted, { x: 50, y: 300 }).at(-1);
    // Ufuk 45° eğik: "dikey" kenarlar ona diktir.
    expect(vertical?.x).toBeCloseTo(-Math.SQRT1_2);
    expect(vertical?.y).toBeCloseTo(Math.SQRT1_2);
    expect(perspectiveDirections(defaultPerspective(3, page), at)).toHaveLength(3);
  });

  it("ilk harekete en yakın doğru seçilir; nokta doğruya izdüşer", () => {
    const guide = defaultPerspective(1, page);
    const vp = guide.vanishing[0];
    const start = { x: 100, y: 500 };
    const toward = { x: start.x + (vp.x - start.x) * 0.1 + 4, y: start.y + (vp.y - start.y) * 0.1 };
    const d = nearestPerspectiveDirection(guide, start, toward);
    expect(d).not.toBeNull();
    expect(
      Math.abs(cross(d ?? { x: 0, y: 0 }, { x: vp.x - start.x, y: vp.y - start.y })),
    ).toBeLessThan(1e-6);
    expect(nearestPerspectiveDirection(guide, start, { x: 160, y: 503 })).toEqual({ x: 1, y: 0 });
    expect(nearestPerspectiveDirection(guide, start, start)).toBeNull();
    expect(projectOnLine({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 7, y: 9 })).toEqual({ x: 7, y: 0 });
  });

  it("ışınlar kaçış noktalarından çıkar; ufuk ilk noktadan geçer", () => {
    const guide = defaultPerspective(2, page);
    const { rays, horizon } = perspectiveLines(guide, page);
    const [a, b] = guide.vanishing;
    const fromA = rays.filter((r) => r.a === a).length;
    const fromB = rays.filter((r) => r.a === b).length;
    expect(fromA).toBeGreaterThan(4);
    expect(fromA).toBeLessThanOrEqual(97);
    expect(fromB).toBeGreaterThan(4);
    expect(fromA + fromB).toBe(rays.length);
    expect(horizon.a.y).toBeCloseTo(a.y);
    expect(horizon.b.y).toBeCloseTo(a.y);
    // Sayfanın içindeki nokta bütün çevreyi tarar.
    const inside = perspectiveLines(defaultPerspective(1, page), page).rays;
    expect(inside.length).toBeGreaterThanOrEqual(48);
  });

  it("tek noktalıdan iki noktalıya geçişte noktalar ufukta yanlara açılır", () => {
    const one: PerspectiveGuide = {
      ...defaultPerspective(1, page),
      vanishing: [
        { x: 400, y: 200 },
        { x: 0, y: 0 },
        { x: 5, y: 6 },
      ],
    };
    const two = withPerspectiveKind(one, 2, page);
    expect(two.kind).toBe(2);
    expect(two.vanishing[0].y).toBe(200);
    expect(two.vanishing[1].y).toBe(200);
    expect(two.vanishing[0].x).toBeLessThan(0);
    expect(two.vanishing[1].x).toBeGreaterThan(page.width);
    expect(two.vanishing[2]).toEqual({ x: 5, y: 6 });
    expect(withPerspectiveKind(two, 3, page)).toEqual({ ...two, kind: 3 });
    expect(withPerspectiveKind(two, 2, page)).toBe(two);
    const back = withPerspectiveKind(two, 1, page);
    expect(back.vanishing[0]).toEqual({ x: page.width / 2, y: 200 });
  });

  it("komut kılavuzu koyar, kaldırır ve geri alır; geçersiz kılavuz reddedilir", () => {
    const doc = createDocument();
    const guide = defaultPerspective(2, doc.meta);
    const add = setPerspective(doc, guide);
    const withGuide = add.apply(doc);
    expect(withGuide.perspective).toEqual(guide);
    expect("perspective" in add.revert(withGuide)).toBe(false);
    const remove = setPerspective(withGuide, null);
    expect(remove.label).toBe("Remove perspective");
    expect("perspective" in remove.apply(withGuide)).toBe(false);
    expect(remove.revert(remove.apply(withGuide)).perspective).toEqual(guide);
    const bad: PerspectiveGuide = {
      ...guide,
      vanishing: [{ x: NaN, y: 0 }, guide.vanishing[1], guide.vanishing[2]],
    };
    expect(() => setPerspective(doc, bad)).toThrow();
  });

  it("her sahnenin kendi kılavuzu var", () => {
    let doc = createDocument();
    doc = setPerspective(doc, defaultPerspective(1, doc.meta)).apply(doc);
    const first = doc.scenes?.[0]?.id;
    const { command } = addScene(doc);
    doc = command.apply(doc);
    expect(doc.perspective).toBeUndefined();
    const firstId = first ?? doc.scenes?.[0]?.id ?? "";
    doc = setPerspective(doc, defaultPerspective(3, doc.meta)).apply(doc);
    doc = switchScene(doc, firstId).apply(doc);
    expect(doc.perspective?.kind).toBe(1);
  });
});
