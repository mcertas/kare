import type { ChannelRef, CurveRef } from "@kare/core";
import type { CurveView } from "./CurveEditor";
import type { Row } from "./timelineRows";

/** Eğri renkleri; sırayla dağıtılır. */
const COLORS = [
  "#ff6b6b",
  "#4dabf7",
  "#51cf66",
  "#fcc419",
  "#cc5de8",
  "#ff922b",
  "#20c997",
  "#f06595",
];

/**
 * Bir kanalın eğrileri: sayı kanalı tek, konum kanalı x ve y olarak iki; switch, görünürlük ve
 * renk kanallarının eğrisi yok.
 */
function curveRefs(channel: ChannelRef): CurveRef[] {
  if (channel.kind === "switch" || channel.kind === "visibility") return [];
  if (channel.kind === "style" && channel.property !== "strokeWidth") return [];
  if (channel.kind === "point")
    return [
      { channel, component: "x" },
      { channel, component: "y" },
    ];
  return [{ channel }];
}

/** Zaman çizelgesi satırlarından eğri listesi; aynı satırın eğrileri aynı renkte. */
export function curvesFor(rows: readonly Row[]): (CurveView & { readonly rowId: string })[] {
  return rows.flatMap((row, i) => {
    const color = COLORS[i % COLORS.length] ?? "#ffffff";
    return row.channels.flatMap((channel) =>
      curveRefs(channel).map((curve) => ({
        curve,
        rowId: row.id,
        color,
        label: curve.component ? `${row.label} ${curve.component.toUpperCase()}` : row.label,
      })),
    );
  });
}
