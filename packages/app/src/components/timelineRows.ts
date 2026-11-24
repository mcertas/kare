import {
  flattenLayers,
  isContainer,
  layerChannelRefs,
  ANIMATABLE_LAYER_PROPERTIES,
  CAMERA_PROPERTIES,
  type CameraProperty,
  type AnimatableLayerProperty,
  type AnimatableStyleProperty,
  type ChannelRef,
  type Id,
  type KareDocument,
  type Layer,
} from "@kare/core";
import { treeRows, type TreeRow } from "../tree";

// Zaman çizelgesinin satırları: katman ağacı ve katmanların kanal satırları (saf, test edilebilir).

const PROPERTY_LABELS: Record<AnimatableLayerProperty, string> = {
  x: "Position X",
  y: "Position Y",
  rotation: "Angle",
  scaleX: "Scale X",
  scaleY: "Scale Y",
  opacity: "Opacity",
  path: "Path",
  reveal: "Reveal",
};

const STYLE_ROWS: readonly (readonly [AnimatableStyleProperty, string])[] = [
  ["fill", "Fill color"],
  ["stroke", "Line color"],
  ["strokeWidth", "Line width"],
  ["strokeStart", "Line start"],
  ["strokeEnd", "Line end"],
];

export interface Row {
  id: string;
  label: string;
  channels: ChannelRef[];
}

/** Zaman çizelgesi ağacında bir satır: katman (özet) ya da katmanın bir kanalı. */
export type TimelineItem =
  | {
      readonly kind: "layer";
      readonly layer: Layer;
      readonly row: Row;
      readonly expandable: boolean;
    }
  | { readonly kind: "channel"; readonly row: Row };

/** Katmanın kanal satırları: canlandırılmış her özellik, switch, noktalar, kemikler. */
export function rowsFor(doc: KareDocument, layer: Layer): Row[] {
  const refs = layerChannelRefs(doc, layer);
  if (refs.length === 0) return [];
  const rows: Row[] = [];
  for (const property of ANIMATABLE_LAYER_PROPERTIES) {
    const ref = refs.find((r) => r.kind === "layer" && r.property === property);
    if (ref) rows.push({ id: property, label: PROPERTY_LABELS[property], channels: [ref] });
  }
  const switchRef = refs.find((r) => r.kind === "switch");
  // Kemik katmanında switch kanalı etkin kemik setidir.
  if (switchRef) {
    const label =
      layer.type === "bone" ? "Bone set" : layer.type === "raster" ? "Drawing" : "Switch";
    rows.push({ id: "switch", label, channels: [switchRef] });
  }
  // Alt katmanların çizim sırası (v2.12).
  const orderRef = refs.find((r) => r.kind === "order");
  if (orderRef) rows.push({ id: "order", label: "Layer order", channels: [orderRef] });
  // Stil kanalları özelliğe göre birleşir (katmandaki bütün şekiller tek satırda).
  for (const [property, label] of STYLE_ROWS) {
    const channels = refs.filter((r) => r.kind === "style" && r.property === property);
    if (channels.length > 0) rows.push({ id: `style:${property}`, label, channels });
  }
  const points = refs.filter((r) => r.kind === "point");
  if (points.length > 0) rows.push({ id: "points", label: "Points", channels: points });
  // Kemik katmanında her canlandırılmış kemik bir satır.
  if (layer.type === "bone") {
    for (const bone of layer.bones) {
      const channels = refs.filter(
        (r) => (r.kind === "bone" || r.kind === "parent") && r.boneId === bone.id,
      );
      if (channels.length > 0) rows.push({ id: `bone:${bone.id}`, label: bone.name, channels });
    }
  }
  return rows.map((row) => ({ ...row, id: `${layer.id}:${row.id}` }));
}

const CAMERA_LABELS: Record<CameraProperty, string> = {
  x: "Camera X",
  y: "Camera Y",
  zoom: "Camera zoom",
  rotation: "Camera angle",
};

/** Sahne kamerasının canlandırılmış özellikleri (v1.10); her biri bir satır. */
export function cameraRows(doc: KareDocument): Row[] {
  const channels = doc.animation.camera;
  if (!channels) return [];
  return CAMERA_PROPERTIES.flatMap((property) =>
    channels[property]
      ? [
          {
            id: `camera:${property}`,
            label: CAMERA_LABELS[property],
            channels: [{ kind: "camera" as const, property }],
          },
        ]
      : [],
  );
}

/** Katmanın ve alt katmanlarının bütün kanalları (kapalı satırın özeti için). */
function subtreeChannels(doc: KareDocument, layer: Layer): ChannelRef[] {
  return flattenLayers([layer]).flatMap((entry) => layerChannelRefs(doc, entry.layer));
}

/**
 * Zaman çizelgesi ağacı: katmanlar katman panelindeki sırayla (üstteki başta). Açık katmanın
 * altında önce kendi kanal satırları, sonra (grupsa) alt katmanları. Kapalı katmanın satırı
 * altındakilerin de anahtarlarını özetler.
 */
export function timelineTree(doc: KareDocument, open: ReadonlySet<Id>): TreeRow<TimelineItem>[] {
  const layerItem = (layer: Layer): TimelineItem => {
    const isOpen = open.has(layer.id);
    const channels = isOpen ? layerChannelRefs(doc, layer) : subtreeChannels(doc, layer);
    const expandable =
      rowsFor(doc, layer).length > 0 || (isContainer(layer) && layer.children.length > 0);
    return {
      kind: "layer",
      layer,
      row: { id: "layer:" + layer.id, label: layer.name, channels },
      expandable,
    };
  };
  // Kamera satırları en üstte, katmanlardan önce.
  const camera = cameraRows(doc).map((row): TimelineItem => ({ kind: "channel", row }));
  return treeRows([...camera, ...[...doc.layers].reverse().map(layerItem)], (item) => {
    if (item.kind !== "layer" || !open.has(item.layer.id)) return [];
    const channels = rowsFor(doc, item.layer).map((row): TimelineItem => ({
      kind: "channel",
      row,
    }));
    const children = isContainer(item.layer)
      ? [...item.layer.children].reverse().map(layerItem)
      : [];
    return [...channels, ...children];
  });
}
