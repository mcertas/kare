import { FORMAT_VERSION, isContainer, layerPointIds, type KareDocument } from "@kare/core";
import { z } from "zod";

// Zod doğrulamayı hızlandırmak için `new Function` dener. kare'nin içerik güvenlik politikası
// (CSP, v2.21.1) kod üretmeye izin vermez; denemesi her açılışta konsola hata yazardı.
z.config({ jitless: true });

// Hata iletileri İngilizce olsun.
z.config(z.locales.en());

// Dosya formatı v4 şeması. Nesneler `looseObject`: bilinmeyen alanlar silinmez, korunur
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
  // Değişken çizgi kalınlığı (v1.1, isteğe bağlı): çizgi kalınlığının katı.
  width: z.number().min(0).max(100).optional(),
});

const contour = z.looseObject({
  id,
  closed: z.boolean(),
  points: z.array(point),
  // Çizgisi gizli parçalar (v1.1, isteğe bağlı): parçanın başladığı nokta kimlikleri.
  hiddenEdges: z.array(id).optional(),
});

// Fırça (v0.13): kimlik ve ayarlar. Bilinmeyen fırça kimliği düz çizgi olarak çizilir.
const brushSettings = z.looseObject({
  spacing: z.number().positive(),
  align: z.boolean(),
  angleJitter: z.number().min(0),
  sizeJitter: z.number().min(0).max(1),
  opacityJitter: z.number().min(0).max(1),
  scatter: z.number().min(0),
  taperStart: z.number().min(0).max(0.5),
  taperEnd: z.number().min(0).max(0.5),
  tint: z.boolean(),
  stable: z.boolean(),
  // Fırça dokusu (v2.26, isteğe bağlı): eski sürümler yok sayar ve korur.
  grain: z
    .looseObject({
      textureId: z.string(),
      mode: z.enum(["paper", "stamp"]),
      scale: z.number().positive(),
      depth: z.number().min(0).max(1),
      invert: z.boolean(),
      // Parlaklık ve karşıtlık (v2.26, isteğe bağlı).
      brightness: z.number().min(-1).max(1).optional(),
      contrast: z.number().min(-1).max(3).optional(),
    })
    .optional(),
  // İkili fırça (v2.26, isteğe bağlı): eski sürümler yok sayar ve korur.
  dual: z
    .looseObject({
      brushId: z.string(),
      mode: z.enum(["intersect", "subtract"]),
      size: z.number().positive(),
      spacing: z.number().positive(),
      scatter: z.number().min(0),
      angleJitter: z.number().min(0),
      sizeJitter: z.number().min(0).max(1),
    })
    .optional(),
  // Islak boya (v2.26, isteğe bağlı; yalnızca raster): eski sürümler yok sayar ve korur.
  wet: z
    .looseObject({
      mix: z.number().min(0).max(1),
      dilution: z.number().min(0).max(1),
      charge: z.number().min(0),
    })
    .optional(),
});

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Expected #rrggbb");

const style = z.looseObject({
  fill: z.string().nullable(),
  stroke: z.string().nullable(),
  strokeWidth: z.number().min(0),
  fillRule: z.enum(["nonzero", "evenodd"]),
  brush: z.looseObject({ id: z.string(), settings: brushSettings }).optional(),
  // Gradyan ve doku dolgu (v1.3, isteğe bağlı).
  fillGradient: z
    .looseObject({
      type: z.enum(["linear", "radial"]),
      from: vec2,
      to: vec2,
      stops: z.array(z.looseObject({ offset: z.number().min(0).max(1), color: hexColor })).min(2),
    })
    .optional(),
  fillTexture: z
    .looseObject({
      textureId: id,
      scale: z.number().positive(),
      angle: z.number(),
      x: z.number().optional(),
      y: z.number().optional(),
    })
    .optional(),
  // Renk paleti bağlantıları (v2.26, isteğe bağlı): bilinmeyen örnek bağlantısız sayılır.
  fillSwatch: id.optional(),
  strokeSwatch: id.optional(),
  // Vektör titremesi (v1.3, isteğe bağlı).
  wobble: z.looseObject({ amount: z.number().min(0), every: z.number().int().min(1) }).optional(),
  // Çizgi açılması (v1.5, isteğe bağlı).
  strokeStart: z.number().min(0).max(1).optional(),
  strokeEnd: z.number().min(0).max(1).optional(),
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
  // Karışım modu ve efektler (v1.4, isteğe bağlı).
  blend: z.enum(["normal", "multiply", "screen", "overlay", "darken", "lighten", "add"]).optional(),
  effects: z
    .looseObject({
      shadow: z
        .looseObject({
          x: z.number(),
          y: z.number(),
          blur: z.number().min(0),
          color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          opacity: z.number().min(0).max(1),
        })
        .optional(),
      blur: z.number().min(0).optional(),
      motionBlur: z.number().int().min(0).max(30).optional(),
      // Renk efektleri (v2.23, isteğe bağlı).
      hue: z.number().optional(),
      saturation: z.number().min(0).optional(),
      brightness: z.number().min(0).optional(),
      tint: z
        .looseObject({
          color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          amount: z.number().min(0).max(1),
        })
        .optional(),
      glow: z
        .looseObject({
          color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          blur: z.number().min(0),
          opacity: z.number().min(0).max(1),
        })
        .optional(),
    })
    .optional(),
  // Elle ayarlanmış pivot (v1.7.3, isteğe bağlı).
  customPivot: z.boolean().optional(),
  // Yol izleme (v1.5, isteğe bağlı).
  followPath: z
    .looseObject({ layerId: id, shapeId: id, progress: z.number(), orient: z.boolean() })
    .optional(),
  // Katman zamanı (v1.5, isteğe bağlı): kaydırma (kare) ve hız.
  timing: z.looseObject({ offset: z.number(), speed: z.number().positive().max(100) }).optional(),
  // Derinlik (v1.10): kamera hareketinin katmana etkisi (1 = tam, 0 = ekrana sabit).
  parallax: z.number().min(-10).max(10).optional(),
  // Taslak katmanı (v1.14): yalnızca editörde görünür.
  guide: z.boolean().optional(),
};

const bone = z.looseObject({
  id,
  name: z.string(),
  parentId: id.nullable(),
  x: z.number(),
  y: z.number(),
  angle: z.number(),
  length: z.number().min(0),
  scale: z.number(),
  color: z.string(),
  hidden: z.boolean(),
  strength: z.number().min(0),
  // Pin kemik ve esneme (v1.7, isteğe bağlı).
  pin: z.boolean().optional(),
  squash: z.looseObject({ volume: z.number().min(0).max(1) }).optional(),
  // Kemik seti ve gecikmeli takip (v1.7, isteğe bağlı).
  set: z.string().min(1).optional(),
  delay: z
    .looseObject({ frames: z.number().int().min(0).max(60), amount: z.number().min(0).max(1) })
    .optional(),
  // Fizik (v2.13, isteğe bağlı).
  physics: z
    .looseObject({
      stiffness: z.number().min(0).max(1),
      damping: z.number().min(0).max(1),
      gravity: z.number().min(-1).max(1),
      // Açı sallanması kapatılabilir; konum ve ölçek dinamiği (v2.23, isteğe bağlı).
      angle: z.boolean().optional(),
      position: z
        .looseObject({ stiffness: z.number().min(0).max(1), damping: z.number().min(0).max(1) })
        .optional(),
      scale: z
        .looseObject({ stiffness: z.number().min(0).max(1), damping: z.number().min(0).max(1) })
        .optional(),
    })
    .optional(),
  // Kısıtlar (v0.11): açı sınırı, açı takibi, IK hedefi. Hepsi isteğe bağlı.
  constraints: z
    .looseObject({
      minAngle: z.number().optional(),
      maxAngle: z.number().optional(),
      follow: z.looseObject({ boneId: id, ratio: z.number() }).optional(),
      target: z
        .looseObject({
          boneId: id,
          chain: z.number().int().min(1),
          softness: z.number().min(0).max(0.5).optional(),
          // v2.15: bükülme yönü ve esneme.
          bend: z.enum(["clockwise", "counterclockwise"]).optional(),
          stretch: z.boolean().optional(),
          // v2.27: hedef yakınken kısalma (stretch ile).
          squash: z.boolean().optional(),
        })
        .optional(),
      // Dönüşüm kısıtı (v2.15).
      transform: z
        .looseObject({
          boneId: id,
          rotate: z.number().min(0).max(1),
          translate: z.number().min(0).max(1),
          scale: z.number().min(0).max(1),
          offsetAngle: z.number(),
          offsetX: z.number(),
          offsetY: z.number(),
          offsetScale: z.number().positive(),
        })
        .optional(),
      // Yol kısıtı (v2.15).
      path: z
        .looseObject({
          layerId: id,
          shapeId: id,
          chain: z.number().int().min(1),
          position: z.number(),
          rotate: z.number().min(0).max(1),
        })
        .optional(),
    })
    .optional(),
});

// Kostüm (v2.12): switch kimliği → görünen alt katman kimliği.
const skin = z.looseObject({
  id,
  name: z.string(),
  choices: z.record(z.string(), id),
});

// Warp ızgarası: (cols + 1) × (rows + 1) nokta, satır satır.
const warpMesh = z
  .looseObject({
    x: z.number(),
    y: z.number(),
    width: z.number().positive(),
    height: z.number().positive(),
    cols: z.number().int().min(1).max(32),
    rows: z.number().int().min(1).max(32),
    points: z.array(z.looseObject({ id, x: z.number(), y: z.number() })),
    // Çizilen ağ (ADR 0089); varsa ızgaranın yerine geçer.
    net: z
      .looseObject({
        points: z.array(
          z.looseObject({
            id,
            x: z.number(),
            y: z.number(),
            restX: z.number(),
            restY: z.number(),
          }),
        ),
        edges: z.array(z.tuple([id, id])),
      })
      .optional(),
  })
  .check((ctx) => {
    const { cols, rows, points, net } = ctx.value;
    const known = new Set(net?.points.map((p) => p.id));
    if (net?.edges.some((e) => e.some((end) => !known.has(end)))) {
      ctx.issues.push({
        code: "custom",
        input: ctx.value,
        path: ["net", "edges"],
        message: "Mesh lines must connect points of the same mesh",
      });
    }
    if (points.length !== (cols + 1) * (rows + 1)) {
      ctx.issues.push({
        code: "custom",
        input: ctx.value,
        path: ["points"],
        message: "Warp mesh must have (cols + 1) × (rows + 1) points",
      });
    }
  });

/**
 * Resim, ses, fırça ve doku kaynakları dosyanın içinde olmalı (v2.21.1, güvenlik): `data:`
 * adresi ya da boş (boş raster çizimi). kare dış bağlantı yazmaz; başkasının hazırladığı bir
 * dosyadaki `https://…` adresi açılınca sessizce indirilir, dosyayı açanı ele verir ve tuvali
 * kirletip dışa aktarmayı bozardı.
 */
export function isEmbeddedSource(src: string): boolean {
  return src === "" || /^data:/i.test(src);
}

const source = z.string().refine(isEmbeddedSource, {
  message: "must be embedded in the file; links to other files or websites are not allowed",
});

// Gruplar iç içe olabildiği için şema kendine başvurur.
/** Raster katmanının en büyük kenarı (piksel). */
export const MAX_RASTER_SIZE = 8192;

const layer: z.ZodType<unknown> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.looseObject({
      ...layerBase,
      type: z.literal("vector"),
      shapes: z.array(shape),
      // Patch katmanı (v1.4, isteğe bağlı).
      patch: z.boolean().optional(),
      // Metin (v1.8, isteğe bağlı): katman bir metin katmanıdır.
      text: z
        .looseObject({
          content: z.string(),
          x: z.number(),
          y: z.number(),
          font: z.string(),
          size: z.number().positive(),
          color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          bold: z.boolean(),
          italic: z.boolean(),
          align: z.enum(["left", "center", "right"]),
          lineHeight: z.number().positive(),
          reveal: z.number().min(0).max(1).optional(),
        })
        .optional(),
      // Not (v1.9): yalnızca editörde görünen yapışkan not.
      note: z
        .looseObject({
          content: z.string(),
          x: z.number(),
          y: z.number(),
          width: z.number().positive(),
          size: z.number().positive(),
          color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        })
        .optional(),
    }),
    z.looseObject({
      ...layerBase,
      type: z.literal("group"),
      children: z.array(layer),
      // Canlandırılmış katman sırası (v2.12, isteğe bağlı).
      animatedOrder: z.boolean().optional(),
      // Kostümler (v2.12, isteğe bağlı).
      skins: z.array(skin).optional(),
      activeSkin: id.optional(),
      // Grup maskesi (v1.4, isteğe bağlı).
      mask: z.looseObject({ show: z.boolean() }).optional(),
    }),
    z.looseObject({
      ...layerBase,
      type: z.literal("switch"),
      // Kadranla değiştirme (v1.7, isteğe bağlı).
      driver: z.looseObject({ boneId: id, from: z.number(), to: z.number() }).optional(),
      children: z.array(layer),
      current: id.nullable(),
    }),
    z.looseObject({
      ...layerBase,
      type: z.literal("bone"),
      bones: z.array(bone),
      children: z.array(layer),
      animatedOrder: z.boolean().optional(),
      skins: z.array(skin).optional(),
      activeSkin: id.optional(),
      // Bağlamalar: hedef (katman / nokta) kimliği → kemik kimliği. Yoksa boş sayılır.
      layerBindings: z.record(z.string(), id).optional(),
      pointBindings: z.record(z.string(), id).optional(),
      // Esnek bağlama: katman → kemik listesi (`null`: tüm kemikler).
      flexiBindings: z.record(z.string(), z.array(id).min(1).nullable()).optional(),
      // Boyanmış ağırlıklar: nokta → (kemik → 0–1).
      pointWeights: z.record(z.string(), z.record(z.string(), z.number().min(0).max(1))).optional(),
      // Etkin kemik seti (v1.7, isteğe bağlı).
      activeSet: z.string().optional(),
      // Poz kütüphanesi (v1.6): kemik kimliği → değerleri.
      poses: z
        .array(
          z.looseObject({
            id,
            name: z.string(),
            bones: z.record(
              z.string(),
              z.looseObject({
                x: z.number(),
                y: z.number(),
                angle: z.number(),
                length: z.number(),
                scale: z.number(),
              }),
            ),
          }),
        )
        .optional(),
    }),
    // Warp katmanı (v0.14): alt katmanlar ve onları büken ızgara.
    z.looseObject({
      ...layerBase,
      type: z.literal("warp"),
      children: z.array(layer),
      animatedOrder: z.boolean().optional(),
      mesh: warpMesh,
    }),
    z.looseObject({
      ...layerBase,
      type: z.literal("image"),
      src: source,
      width: z.number().positive(),
      height: z.number().positive(),
    }),
    // Sembol örneği (format 9): bağlı sembolü kendi dönüşümüyle çizer.
    z.looseObject({
      ...layerBase,
      type: z.literal("symbol"),
      symbolId: id,
      loop: z.boolean().optional(),
    }),
    // Raster katmanı (format 9): bitmap çizimler; görünen çizim switch kanalında.
    z.looseObject({
      ...layerBase,
      type: z.literal("raster"),
      width: z.number().int().min(1).max(MAX_RASTER_SIZE),
      height: z.number().int().min(1).max(MAX_RASTER_SIZE),
      drawings: z.array(z.looseObject({ id, src: source })),
      current: id.nullable(),
    }),
    // Parçacık katmanı (format 10, v2.24): yağmur, kar, toz, kıvılcım.
    z.looseObject({
      ...layerBase,
      type: z.literal("particles"),
      particles: z.looseObject({
        emitter: z.looseObject({
          x: z.number(),
          y: z.number(),
          width: z.number().min(0),
          height: z.number().min(0),
        }),
        rate: z.number().min(0).max(100_000),
        life: z.number().positive().max(3600),
        speed: z.number(),
        speedVariance: z.number().min(0).max(1),
        direction: z.number(),
        spread: z.number().min(0).max(360),
        gravity: z.number(),
        wobble: z.number().min(0),
        size: z.number().min(0),
        sizeEnd: z.number().min(0),
        sizeVariance: z.number().min(0).max(1),
        color: hexColor,
        colorEnd: hexColor,
        opacity: z.number().min(0).max(1),
        fade: z.boolean(),
        shape: z.enum(["dot", "streak", "square"]),
        seed: z.number().int(),
        preroll: z.boolean(),
        // Çizim parçacık (v2.25, isteğe bağlı): bir vektör katmanına bağ.
        sprite: z.looseObject({ layerId: id, align: z.enum(["spin", "heading"]) }).optional(),
        // Şekil yayıcı (v2.24, isteğe bağlı): çokgene açılmış konturlar.
        emitterShape: z
          .looseObject({
            paths: z.array(z.looseObject({ points: z.array(vec2), closed: z.boolean() })),
            mode: z.enum(["area", "outline"]),
            // Canlı bağ (v2.25, isteğe bağlı).
            source: z.looseObject({ layerId: id, shapeIds: z.array(id) }).optional(),
          })
          .optional(),
      }),
    }),
  ]),
);

function channel<T extends z.ZodType>(value: T) {
  return z
    .looseObject({
      keys: z.array(
        z.looseObject({
          frame: z.number().int().min(0),
          value,
          interpolation: z.string(),
          params: z.array(z.number()).optional(),
        }),
      ),
    })
    .check((ctx) => {
      const frames = ctx.value.keys.map((k) => k.frame);
      if (frames.some((f, i) => i > 0 && f <= (frames[i - 1] ?? -1))) {
        ctx.issues.push({
          code: "custom",
          input: ctx.value,
          path: ["keys"],
          message: "Keys must be sorted by frame number and unique",
        });
      }
    });
}

const numberChannel = channel(z.number());
const colorValue = z.string().regex(/^(#[0-9a-fA-F]{6}|none)$/, "Expected #rrggbb or none");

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
      path: numberChannel.optional(),
      reveal: numberChannel.optional(),
      hue: numberChannel.optional(),
      saturation: numberChannel.optional(),
      brightness: numberChannel.optional(),
      tint: numberChannel.optional(),
      glow: numberChannel.optional(),
      // Parçacık sıklığı (v2.24); eski sürümler bilinmeyen kanalı yok sayar.
      rate: numberChannel.optional(),
    }),
  ),
  points: z.record(z.string(), channel(vec2)),
  // Switch kanalı: alt katman kimliği; kemik katmanında etkin kemik setinin adı (v1.7).
  switches: z.record(z.string(), channel(z.string())),
  // Canlandırılmış kemik ebeveyni (v1.7): kemik kimliği ya da "" (kök).
  boneParents: z.record(z.string(), channel(z.string())).optional(),
  // Kapların çizim sırası kanalları (v2.12, isteğe bağlı): alt katman kimlikleri, boşlukla.
  layerOrder: z.record(z.string(), channel(z.string())).optional(),
  // Anahtarlanabilir görünürlük (v2.23, isteğe bağlı): katman ya da kemik kimliği → değer.
  visibility: z.record(z.string(), channel(z.enum(["visible", "hidden"]))).optional(),
  // Sahne kamerası kanalları (v1.10, isteğe bağlı).
  camera: z
    .looseObject({
      x: numberChannel.optional(),
      y: numberChannel.optional(),
      zoom: numberChannel.optional(),
      rotation: numberChannel.optional(),
    })
    .optional(),
  bones: z.record(
    z.string(),
    z.looseObject({
      x: numberChannel.optional(),
      y: numberChannel.optional(),
      angle: numberChannel.optional(),
      length: numberChannel.optional(),
      scale: numberChannel.optional(),
      // Yol kısıtının konumu (v2.15).
      path: numberChannel.optional(),
    }),
  ),
  // Şekil stili kanalları (v1.3, isteğe bağlı): renk "#rrggbb" ya da "none".
  shapes: z
    .record(
      z.string(),
      z.looseObject({
        fill: channel(colorValue).optional(),
        stroke: channel(colorValue).optional(),
        strokeWidth: numberChannel.optional(),
        strokeStart: numberChannel.optional(),
        strokeEnd: numberChannel.optional(),
      }),
    )
    .optional(),
});

const baseDocument = z.looseObject({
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
  // Biçim 3'ün ilk taslağında yoktu; eksikse boş sayılır.
  audio: z
    .array(
      z.looseObject({
        id,
        name: z.string(),
        src: source,
        startFrame: z.number().int().min(0),
        volume: z.number().min(0).max(1),
        muted: z.boolean(),
      }),
    )
    .default([]),
  // İçe aktarılmış fırçalar (v0.13): PNG görüntüsü ve varsayılan ayarlar.
  brushes: z.array(
    z.looseObject({
      id,
      name: z.string(),
      src: source,
      width: z.number().positive(),
      height: z.number().positive(),
      defaults: brushSettings,
    }),
  ),
  // Doku resimleri (v1.3, isteğe bağlı).
  textures: z
    .array(
      z.looseObject({
        id,
        name: z.string(),
        src: source,
        width: z.number().positive(),
        height: z.number().positive(),
      }),
    )
    .optional(),
  // Renk paleti (v2.26, isteğe bağlı): örnekler ve renk takımları.
  palette: z
    .looseObject({
      swatches: z.array(z.looseObject({ id, name: z.string() })),
      sets: z
        .array(
          z.looseObject({
            id,
            name: z.string(),
            colors: z.record(z.string(), hexColor),
          }),
        )
        .min(1),
      active: id,
    })
    .optional(),
  // Aksiyonlar (v0.12): ana animasyonla aynı kanal yapısında kısa poz animasyonları.
  actions: z.array(
    z.looseObject({
      id,
      name: z.string(),
      duration: z.number().int().min(1),
      animation,
      driver: z.looseObject({ boneId: id, from: z.number(), to: z.number() }).nullable(),
    }),
  ),
  // Aksiyon klipleri (v1.6, isteğe bağlı).
  clips: z
    .array(
      z.looseObject({
        id,
        actionId: id,
        start: z.number().int().min(0),
        repeat: z.number().int().min(1),
        speed: z.number().positive().max(100),
      }),
    )
    .optional(),
  // Katman düzenleri (v1.9, isteğe bağlı): görünür katmanların kimlikleri.
  comps: z.array(z.looseObject({ id, name: z.string(), layers: z.array(id) })).optional(),
  // Bağlı semboller (format 9, isteğe bağlı): kendi katmanları ve kanallarıyla.
  symbols: z
    .array(
      z.looseObject({
        id,
        name: z.string(),
        layers: z.array(layer),
        animation,
        duration: z.number().int().min(1),
      }),
    )
    .optional(),
  // Sahne kamerasının kayıtlı değerleri (v1.10, isteğe bağlı).
  camera: z
    .looseObject({
      x: z.number(),
      y: z.number(),
      zoom: z.number().positive(),
      rotation: z.number(),
    })
    .optional(),
  // Perspektif kılavuzu (v2.26, isteğe bağlı; format 10 kaldı).
  perspective: z
    .looseObject({
      kind: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      vanishing: z.tuple([vec2, vec2, vec2]),
    })
    .optional(),
  markers: z
    .array(
      z.looseObject({
        id,
        frame: z.number().int().min(0),
        label: z.string(),
        note: z.string(),
        // Oyun çıktısındaki rolü (v2.14, isteğe bağlı).
        game: z
          .union([
            z.looseObject({
              kind: z.literal("clip"),
              loop: z.boolean(),
              next: z.string().optional(),
            }),
            z.looseObject({ kind: z.literal("event") }),
          ])
          .optional(),
      }),
    )
    .default([]),
});

const sceneFields = baseDocument.shape;

/** Sahneler (format 9): etkin olmayanların içeriği kendi kaydında. */
export const documentSchema = baseDocument.extend({
  scenes: z
    .array(
      z.looseObject({
        id,
        name: z.string(),
        content: z
          .looseObject({
            duration: z.number().int().min(1),
            layers: sceneFields.layers,
            animation: sceneFields.animation,
            audio: sceneFields.audio,
            markers: sceneFields.markers,
            actions: sceneFields.actions,
            clips: sceneFields.clips,
            comps: sceneFields.comps,
            camera: sceneFields.camera,
            perspective: sceneFields.perspective,
          })
          .optional(),
      }),
    )
    .min(1)
    .optional(),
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
      .map((issue) => `${formatPath(issue.path) || "(root)"}: ${issue.message}`);
    return { ok: false, error: lines.join("\n") };
  }
  // Şema, `KareDocument` tipinin yapısını birebir doğruladı.
  const doc = result.data as unknown as KareDocument;
  if (doc.scenes && doc.scenes.filter((s) => !s.content).length !== 1) {
    return { ok: false, error: "Exactly one scene must be the active one (without content)" };
  }
  const duplicate = findDuplicateId(doc);
  if (duplicate) return { ok: false, error: `The same ID is used more than once: ${duplicate}` };
  for (const layers of [
    doc.layers,
    ...(doc.symbols ?? []).map((s) => s.layers),
    ...(doc.scenes ?? []).flatMap((s) => (s.content ? [s.content.layers] : [])),
  ]) {
    const badParent = findBadBoneParent(layers);
    if (badParent) return { ok: false, error: badParent };
  }
  return { ok: true, doc };
}

/** Kemiğin ebeveyni aynı katmanda olmalı ve kemik ağacında döngü olmamalı. */
function findBadBoneParent(layers: KareDocument["layers"]): string | null {
  for (const l of layers) {
    if (l.type === "bone") {
      const parents = new Map(l.bones.map((b) => [b.id, b.parentId]));
      for (const b of l.bones) {
        if (b.parentId !== null && !parents.has(b.parentId)) {
          return `Bone ${b.id} has a parent that doesn't exist: ${b.parentId}`;
        }
        // Ebeveyn zincirini izle; kemik sayısından uzunsa döngü vardır.
        let current: string | null = b.id;
        for (let steps = 0; current !== null; steps++) {
          if (steps > l.bones.length) return `Bone ${b.id} is its own ancestor`;
          current = parents.get(current) ?? null;
        }
      }
    }
    if (isContainer(l)) {
      const found = findBadBoneParent(l.children);
      if (found) return found;
    }
  }
  return null;
}

/** Katman, şekil, kontur, nokta ve kemik kimlikleri doküman genelinde tekil olmalı. */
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
        (l.type === "bone"
          ? (l.bones.map((b) => check(b.id)).find((d) => d !== null) ?? null)
          : null) ??
        (isContainer(l) ? walk(l.children) : null) ??
        (l.type === "vector"
          ? (l.shapes
              .flatMap((s) => [s.id, ...s.contours.map((c) => c.id)])
              .map(check)
              .find((d) => d !== null) ?? null)
          : null) ??
        layerPointIds(l)
          .map(check)
          .find((d) => d !== null) ??
        null;
      if (found) return found;
    }
    return null;
  };
  return (
    walk(doc.layers) ??
    (doc.symbols ?? []).map((s) => check(s.id) ?? walk(s.layers)).find((d) => d !== null) ??
    (doc.scenes ?? [])
      .map(
        (s) =>
          check(s.id) ??
          (s.content
            ? (walk(s.content.layers) ??
              s.content.actions.map((a) => check(a.id)).find((d) => d !== null) ??
              null)
            : null),
      )
      .find((d) => d !== null) ??
    [...doc.actions, ...doc.brushes, ...(doc.textures ?? [])]
      .map((a) => check(a.id))
      .find((d) => d !== null) ??
    null
  );
}
