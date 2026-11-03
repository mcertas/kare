import { describe, expect, it } from "vitest";
import { curvesFor } from "../src/components/curves";

describe("curvesFor", () => {
  it("konum kanalını X ve Y olarak ikiye ayırır, switch'i atlar; satır başına bir renk", () => {
    const curves = curvesFor([
      {
        id: "a",
        label: "Angle",
        channels: [{ kind: "layer", layerId: "l", property: "rotation" }],
      },
      { id: "p", label: "Points", channels: [{ kind: "point", pointId: "p1" }] },
      { id: "s", label: "Switch", channels: [{ kind: "switch", layerId: "sw" }] },
    ]);
    expect(curves.map((c) => c.label)).toEqual(["Angle", "Points X", "Points Y"]);
    expect(curves[1]?.color).toBe(curves[2]?.color);
    expect(curves[0]?.color).not.toBe(curves[1]?.color);
  });
});
