import { FORMAT_VERSION, type KareDocument } from "@kare/core";
import { z } from "zod";

// Hata iletileri Türkçe olsun.
z.config(z.locales.tr());

// Dosya formatı v1 şeması. Nesneler `looseObject`: bilinmeyen alanlar silinmez, korunur
// (ileri uyumluluk: daha yeni bir sürümün eklediği alanlar eski sürümde kaybolmasın).

const id = z.string().min(1);
const vec2 = z.looseObject({ x: z.number(), y: z.number() });

const point = z.looseObject({
  id,
  x: z.number(),
  y: z.number(),
  mode: z.enum(["corner", "smooth", "symmetric", "auto"]),
  handleIn: vec2,
  handleOut: vec2,
});

const contour = z.looseObject({ id, closed: z.boolean(), points: z.array(point) });

const style = z.looseObject({
  fill: z.string().nullable(),
  stroke: z.string().nullable(),
  strokeWidth: z.number().min(0),
  fillRule: z.enum(["nonzero", "evenodd"]),
});

const shape = z.looseObject({ id, contours: z.array(contour), style });

const transform = z.looseObject({
  x: z.number(),
  y: z.number(),
  rotation: z.number(),
  scaleX: z.number(),
  scaleY: z.number(),
  pivotX: z.number(),
  pivotY: z.number(),
});

const layerBase = {
  id,
  name: z.string(),
  visible: z.boolean(),
  locked: z.boolean(),
  opacity: z.number().min(0).max(1),
  transform,
};

// Gruplar iç içe olabildiği için şema kendine başvurur.
const layer: z.ZodType<unknown> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.looseObject({ ...layerBase, type: z.literal("vector"), shapes: z.array(shape) }),
    z.looseObject({ ...layerBase, type: z.literal("group"), children: z.array(layer) }),
    z.looseObject({
      ...layerBase,
      type: z.literal("image"),
      src: z.string(),
      width: z.number().positive(),
      height: z.number().positive(),
    }),
  ]),
);

function channel<T extends z.ZodType>(value: T) {
  return z
    .looseObject({
      keys: z.array(
        z.looseObject({ frame: z.number().int().min(0), value, interpolation: z.string() }),
      ),
    })
    .check((ctx) => {
      const frames = ctx.value.keys.map((k) => k.frame);
      if (frames.some((f, i) => i > 0 && f <= (frames[i - 1] ?? -1))) {
        ctx.issues.push({
          code: "custom",
          input: ctx.value,
          path: ["keys"],
          message: "Anahtarlar kare numarasına göre sıralı ve tekil olmalı",
        });
      }
    });
}

const numberChannel = channel(z.number());

const animation = z.looseObject({
  layers: z.record(
    z.string(),
    z.looseObject({
      x: numberChannel.optional(),
      y: numberChannel.optional(),
      rotation: numberChannel.optional(),
      scaleX: numberChannel.optional(),
      scaleY: numberChannel.optional(),
      opacity: numberChannel.optional(),
    }),
  ),
  points: z.record(z.string(), channel(vec2)),
});

export const documentSchema = z.looseObject({
  formatVersion: z.literal(FORMAT_VERSION),
  id,
  meta: z.looseObject({
    name: z.string(),
    fps: z.number().int().min(1).max(240),
    width: z.number().positive(),
    height: z.number().positive(),
    duration: z.number().int().min(1),
  }),
  layers: z.array(layer),
  animation,
});

function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>(
    (out, part) =>
      typeof part === "number" ? `${out}[${part}]` : out ? `${out}.${String(part)}` : String(part),
    "",
  );
}

/** Şema ve kimliklerin tekilliği; ilk birkaç hata insan okuyabileceği biçimde döner. */
export function validateDocument(
  value: unknown,
): { ok: true; doc: KareDocument } | { ok: false; error: string } {
  const result = documentSchema.safeParse(value);
  if (!result.success) {
    const lines = result.error.issues
      .slice(0, 3)
      .map((issue) => `${formatPath(issue.path) || "(kök)"}: ${issue.message}`);
    return { ok: false, error: lines.join("\n") };
  }
  // Şema, `KareDocument` tipinin yapısını birebir doğruladı.
  const doc = result.data as unknown as KareDocument;
  const duplicate = findDuplicateId(doc);
  if (duplicate)
    return { ok: false, error: `Aynı kimlik birden fazla kez kullanılmış: ${duplicate}` };
  return { ok: true, doc };
}

/** Katman, şekil, kontur ve nokta kimlikleri doküman genelinde tekil olmalı. */
function findDuplicateId(doc: KareDocument): string | null {
  const seen = new Set<string>();
  const check = (value: string) => {
    if (seen.has(value)) return value;
    seen.add(value);
    return null;
  };
  const walk = (layers: KareDocument["layers"]): string | null => {
    for (const l of layers) {
      const found =
        check(l.id) ??
        (l.type === "group" ? walk(l.children) : null) ??
        (l.type === "vector"
          ? (l.shapes
              .flatMap((s) => [
                s.id,
                ...s.contours.flatMap((c) => [c.id, ...c.points.map((p) => p.id)]),
              ])
              .map(check)
              .find((d) => d !== null) ?? null)
          : null);
      if (found) return found;
    }
    return null;
  };
  return walk(doc.layers);
}
