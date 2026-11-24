// WebGPU çizicisinin gölgelendiricileri (WGSL). Koordinatlar cihaz pikselinde gelir; ekran
// boyutu `view` ile kırpma uzayına çevrilir. Renkler Canvas2D gibi sRGB değerleriyle
// karıştırılır (doğrusal ışığa çevrilmez) ve çıktı önceden çarpılmış (premultiplied) alfadır.

/** Boya kaydı: 6 × vec4 = 96 bayt. */
export const PAINT_FLOATS = 24;

export const COMMON = /* wgsl */ `
struct View { size: vec2<f32>, pad: vec2<f32> };

struct Paint {
  color: vec4<f32>,     // düz renk (sRGB, alfa saydamlıkla çarpılmış)
  info: vec4<f32>,      // x: tür, y: ilk durak, z: durak sayısı, w: saydamlık
  inv0: vec4<f32>,      // cihaz → boya uzayı: a b c d
  inv1: vec4<f32>,      // e f, doku boyutu (w h)
  geo: vec4<f32>,       // doğrusal: from.xy to.xy; dairesel: merkez.xy yarıçap; kutu: x0 y0 x1 y1
  extra: vec4<f32>,     // kutu gölgesi: sigma
};

@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> paints: array<Paint>;
@group(0) @binding(2) var<storage, read> stops: array<vec4<f32>>;

fn toClip(p: vec2<f32>) -> vec4<f32> {
  return vec4<f32>(p.x / view.size.x * 2.0 - 1.0, 1.0 - p.y / view.size.y * 2.0, 0.0, 1.0);
}

fn premultiply(c: vec4<f32>) -> vec4<f32> {
  return vec4<f32>(c.rgb * c.a, c.a);
}
`;

/** Şablon tamponuna yalnızca geometri yazan geçiş. */
export const STENCIL = /* wgsl */ `
${COMMON}
@vertex fn vs(@location(0) pos: vec2<f32>) -> @builtin(position) vec4<f32> {
  return toClip(pos);
}
@fragment fn fs() -> @location(0) vec4<f32> {
  return vec4<f32>(0.0);
}
`;

/** Kaplama: şablonun dolu olduğu yerde boya (düz, gradyan, doku, kutu gölgesi). */
export const COVER = /* wgsl */ `
${COMMON}
@group(1) @binding(0) var samp: sampler;
@group(1) @binding(1) var tex: texture_2d<f32>;

struct Out {
  @builtin(position) pos: vec4<f32>,
  @location(0) @interpolate(flat) paint: u32,
};

@vertex fn vs(@location(0) pos: vec2<f32>, @location(1) paint: f32) -> Out {
  var o: Out;
  o.pos = toClip(pos);
  o.paint = u32(paint);
  return o;
}

fn paintSpace(p: Paint, xy: vec2<f32>) -> vec2<f32> {
  return vec2<f32>(
    p.inv0.x * xy.x + p.inv0.z * xy.y + p.inv1.x,
    p.inv0.y * xy.x + p.inv0.w * xy.y + p.inv1.y,
  );
}

fn gradient(p: Paint, t: f32) -> vec4<f32> {
  let first = u32(p.info.y);
  let count = u32(p.info.z);
  let tt = clamp(t, 0.0, 1.0);
  var c = stops[first * 2u];
  if (tt <= stops[first * 2u + 1u].x) { return c; }
  for (var i = 1u; i < count; i = i + 1u) {
    let o0 = stops[(first + i - 1u) * 2u + 1u].x;
    let o1 = stops[(first + i) * 2u + 1u].x;
    let c0 = stops[(first + i - 1u) * 2u];
    let c1 = stops[(first + i) * 2u];
    if (tt <= o1) {
      let k = select((tt - o0) / (o1 - o0), 1.0, o1 - o0 < 1e-6);
      // Canvas2D gibi önceden çarpılmış renklerde ara değer.
      let m = mix(premultiply(c0), premultiply(c1), k);
      return select(vec4<f32>(m.rgb / m.a, m.a), vec4<f32>(0.0), m.a <= 0.0);
    }
    c = c1;
  }
  return c;
}

// erf yaklaşımı (Abramowitz–Stegun 7.1.26), kutu gölgesi için.
fn erf(x: f32) -> f32 {
  let s = sign(x);
  let a = abs(x);
  let t = 1.0 / (1.0 + 0.3275911 * a);
  let y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-a * a);
  return s * y;
}

@fragment fn fs(in: Out) -> @location(0) vec4<f32> {
  let p = paints[in.paint];
  let kind = u32(p.info.x);
  let xy = in.pos.xy;
  var c = p.color;
  if (kind == 1u) {
    let q = paintSpace(p, xy);
    let a = p.geo.xy;
    let d = p.geo.zw - a;
    let len2 = max(dot(d, d), 1e-12);
    c = gradient(p, dot(q - a, d) / len2);
    c.a = c.a * p.info.w;
  } else if (kind == 2u) {
    let q = paintSpace(p, xy);
    c = gradient(p, length(q - p.geo.xy) / max(p.geo.z, 1e-6));
    c.a = c.a * p.info.w;
  } else if (kind == 3u) {
    let q = paintSpace(p, xy);
    let s = textureSampleLevel(tex, samp, q / p.inv1.zw, 0.0);
    return s * p.info.w;
  } else if (kind == 4u) {
    let k = 0.70710678 / max(p.extra.x, 1e-3);
    let ax = 0.5 * (erf((xy.x - p.geo.x) * k) - erf((xy.x - p.geo.z) * k));
    let ay = 0.5 * (erf((xy.y - p.geo.y) * k) - erf((xy.y - p.geo.w) * k));
    c.a = c.a * ax * ay;
  }
  return premultiply(c);
}
`;

/** Resim: dokulu üçgenler (düz resim iki üçgen, bükülen resim ızgara üçgenleri). */
export const IMAGE = /* wgsl */ `
${COMMON}
@group(1) @binding(0) var samp: sampler;
@group(1) @binding(1) var tex: texture_2d<f32>;

struct Out {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) @interpolate(flat) alpha: f32,
};

@vertex fn vs(@location(0) pos: vec2<f32>, @location(1) uv: vec2<f32>, @location(2) alpha: f32) -> Out {
  var o: Out;
  o.pos = toClip(pos);
  o.uv = uv;
  o.alpha = alpha;
  return o;
}

@fragment fn fs(in: Out) -> @location(0) vec4<f32> {
  return textureSample(tex, samp, in.uv) * in.alpha;
}
`;

/**
 * Fırça damgaları: her damga bir örnek (instance) dörtgen. Renklendirmede (tint) pikselin
 * opaklığı, saydamlığı ile koyuluğunun çarpımıdır (Canvas2D'deki `tinted` ile aynı).
 */
export const STAMP = /* wgsl */ `
${COMMON}
@group(1) @binding(0) var samp: sampler;
@group(1) @binding(1) var tex: texture_2d<f32>;

struct Out {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) @interpolate(flat) alpha: f32,
  @location(2) @interpolate(flat) paint: u32,
};

@vertex fn vs(
  @builtin(vertex_index) vi: u32,
  @location(0) center: vec2<f32>,
  @location(1) u: vec2<f32>,
  @location(2) v: vec2<f32>,
  @location(3) alphaPaint: vec2<f32>,
) -> Out {
  var corners = array<vec2<f32>, 6>(
    vec2<f32>(-0.5, -0.5), vec2<f32>(0.5, -0.5), vec2<f32>(-0.5, 0.5),
    vec2<f32>(0.5, -0.5), vec2<f32>(0.5, 0.5), vec2<f32>(-0.5, 0.5),
  );
  let k = corners[vi];
  var o: Out;
  o.pos = toClip(center + u * k.x + v * k.y);
  o.uv = k + vec2<f32>(0.5);
  o.alpha = alphaPaint.x;
  o.paint = u32(alphaPaint.y);
  return o;
}

@fragment fn fs(in: Out) -> @location(0) vec4<f32> {
  let s = textureSample(tex, samp, in.uv);
  let p = paints[in.paint];
  if (p.info.x > 0.5) {
    // Renklendirilmiş: renk çizgi rengi, opaklık = alfa × (1 − koyuluk).
    let rgb = select(s.rgb / s.a, vec3<f32>(0.0), s.a <= 0.0);
    let lum = dot(rgb, vec3<f32>(0.299, 0.587, 0.114));
    let a = s.a * (1.0 - lum) * in.alpha;
    return vec4<f32>(p.color.rgb * a, a);
  }
  return s * in.alpha;
}
`;
