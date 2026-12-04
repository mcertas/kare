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
import { msg, t } from "../i18n";

// Zaman çizelgesinin satırları: katman ağacı ve katmanların kanal satırları (saf, test edilebilir).

const PROPERTY_LABELS: Record<AnimatableLayerProperty, string> = {
  x: msg("Position X"),
  y: msg("Position Y"),
  rotation: msg("Angle"),
  scaleX: msg("Scale X"),
  scaleY: msg("Scale Y"),
  opacity: msg("Opacity"),
  path: msg("Path"),
  reveal: msg("Reveal"),
  hue: msg("Hue"),
  saturation: msg("Saturation"),
  brightness: msg("Brightness"),
  tint: msg("Tint"),
  glow: msg("Glow"),
  rate: msg("Particle rate"),
};

const STYLE_ROWS: readonly (readonly [AnimatableStyleProperty, string])[] = [
  ["fill", msg("Fill color")],
  ["stroke", msg("Line color")],
  ["strokeWidth", msg("Line width")],
  ["strokeStart", msg("Line start")],
  ["strokeEnd", msg("Line end")],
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
    if (ref) rows.push({ id: property, label: t(PROPERTY_LABELS[property]), channels: [ref] });
  }
  // Anahtarlanabilir görünürlük (v2.23).
  const visibilityRef = refs.find((r) => r.kind === "visibility" && r.id === layer.id);
  if (visibilityRef) {
    rows.push({ id: "visibility", label: t("Visibility"), channels: [visibilityRef] });
  }
  const switchRef = refs.find((r) => r.kind === "switch");
  // Kemik katmanında switch kanalı etkin kemik setidir.
  if (switchRef) {
    const label =
      layer.type === "bone" ? t("Bone set") : layer.type === "raster" ? t("Drawing") : t("Switch");
    rows.push({ id: "switch", label, channels: [switchRef] });
  }
  // Alt katmanların çizim sırası (v2.12).
  const orderRef = refs.find((r) => r.kind === "order");
  if (orderRef) rows.push({ id: "order", label: t("Layer order"), channels: [orderRef] });
  // Stil kanalları özelliğe göre birleşir (katmandaki bütün şekiller tek satırda).
  for (const [property, label] of STYLE_ROWS) {
    const channels = refs.filter((r) => r.kind === "style" && r.property === property);
    if (channels.length > 0) rows.push({ id: `style:${property}`, label: t(label), channels });
  }
  const points = refs.filter((r) => r.kind === "point");
  if (points.length > 0) rows.push({ id: "points", label: t("Points"), channels: points });
  // Kemik katmanında her canlandırılmış kemik bir satır.
  if (layer.type === "bone") {
    for (const bone of layer.bones) {
      const channels = refs.filter(
        (r) =>
          ((r.kind === "bone" || r.kind === "parent") && r.boneId === bone.id) ||
          (r.kind === "visibility" && r.id === bone.id),
      );
      if (channels.length > 0) rows.push({ id: `bone:${bone.id}`, label: bone.name, channels });
    }
  }
  return rows.map((row) => ({ ...row, id: `${layer.id}:${row.id}` }));
}

const CAMERA_LABELS: Record<CameraProperty, string> = {
  x: msg("Camera X"),
  y: msg("Camera Y"),
  zoom: msg("Camera zoom"),
  rotation: msg("Camera angle"),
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
