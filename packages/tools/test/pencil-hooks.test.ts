import { describe, expect, it } from "vitest";
import { trimHooks } from "../src/tools/pencil";

// Kalemin uç kancaları (v2.24).

/** (x0, y) – (x1, y) arası 1,5 birim aralıklı yatay çizgi. */
function line(x0: number, x1: number, y = 0) {
  const out = [];
  for (let x = x0; x <= x1; x += 1.5) out.push({ x, y });
  return out;
}

describe("trimHooks", () => {
  it("bitişteki küçük geri dönüşü keser", () => {
    // 200 birim sağa, sonra kalkarken 4 birim geri ve aşağı kıvrım.
    const path = [...line(0, 200), { x: 199, y: 2 }, { x: 197.5, y: 3.5 }, { x: 196, y: 4 }];
    const trimmed = trimHooks(path, 1);
    expect(trimmed.at(-1)?.y).toBe(0);
    expect(trimmed.at(-1)?.x).toBeGreaterThan(196);
    expect(trimmed[0]).toEqual({ x: 0, y: 0 });
  });

  it("başlangıçtaki kancayı da keser", () => {
    const path = [{ x: 4, y: -4 }, { x: 2, y: -2 }, ...line(0, 200)];
    const trimmed = trimHooks(path, 1);
    expect(trimmed[0]?.y).toBe(0);
    expect(trimmed.at(-1)).toEqual(path.at(-1));
  });

  it("kancasız çizgiye ve kısa çizgiye dokunmaz; ölçek ekran pikseline göre", () => {
    const straight = line(0, 200);
    expect(trimHooks(straight, 1)).toEqual(straight);
    const short = [...line(0, 20), { x: 19, y: 2 }, { x: 18, y: 3 }];
    expect(trimHooks(short, 1)).toEqual(short);
    // Uzaklaştırılmış görünümde (1 piksel = 10 birim) 40 birimlik dönüş de kancadır, ama
    // yakınlaştırılmışta (1 piksel = 0,1 birim) aynı kıvrım çizimin parçasıdır.
    const curl = [...line(0, 600), { x: 595, y: 10 }, { x: 590, y: 20 }, { x: 585, y: 25 }];
    expect(trimHooks(curl, 10).at(-1)?.y).toBe(0);
    expect(trimHooks(curl, 0.1)).toEqual(curl);
  });
});
