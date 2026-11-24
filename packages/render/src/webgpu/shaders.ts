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

/** Efekt kaydı: 16 × f32 (64 bayt), 256 baytlık dilimlerde (dinamik kayma). */
export const FX_FLOATS = 64;

/**
 * Ayrı çizilen katmanın birleştirilmesi (v2.8 2. bölüm): saydamlık, maske, gölge ve karışım
 * modu. `mode` 0 normal (sabit src-over karışım), diğerleri arka planı okuyup formülle (W3C
 * Compositing, önceden çarpılmış renk) yazar.
 */
export const FX_COMMON = /* wgsl */ `
struct Fx {
  a: vec4<f32>,      // composite: opacity, mode, hasMask, hasShadow | blur: dirX, dirY, sigma, taps
  b: vec4<f32>,      // composite: shadow kayması xy, boyut xy        | blur: adım, -, boyut xy
  c: vec4<f32>,      // composite: gölge rengi (düz, alfa saydamlıkla)
  d: vec4<f32>,
};
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var content: texture_2d<f32>;
@group(0) @binding(2) var maskTex: texture_2d<f32>;
@group(0) @binding(3) var shadowTex: texture_2d<f32>;
@group(0) @binding(4) var backdrop: texture_2d<f32>;
@group(0) @binding(5) var<uniform> fx: Fx;

@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4<f32> {
  var p = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  return vec4<f32>(p[vi], 0.0, 1.0);
}

fn inside(uv: vec2<f32>) -> bool {
  return uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0;
}
`;

export const COMPOSITE = /* wgsl */ `
${FX_COMMON}

fn blendChannel(mode: u32, cb: f32, cs: f32) -> f32 {
  switch mode {
    case 1u: { return cb * cs; }                                   // multiply
    case 2u: { return cb + cs - cb * cs; }                         // screen
    case 3u: {                                                     // overlay
      if (cb <= 0.5) { return 2.0 * cs * cb; }
      return 1.0 - 2.0 * (1.0 - cs) * (1.0 - cb);
    }
    case 4u: { return min(cb, cs); }                               // darken
    case 5u: { return max(cb, cs); }                               // lighten
    default: { return cs; }
  }
}

// Önceden çarpılmış s rengini b'nin üstüne mode ile koyar.
fn blendOver(mode: u32, b: vec4<f32>, s: vec4<f32>) -> vec4<f32> {
  if (mode == 6u) { return min(b + s, vec4<f32>(1.0)); }           // add (lighter)
  if (mode == 0u) { return s + b * (1.0 - s.a); }
  let ub = select(b.rgb / b.a, vec3<f32>(0.0), b.a <= 0.0);
  let us = select(s.rgb / s.a, vec3<f32>(0.0), s.a <= 0.0);
  let mixed = vec3<f32>(blendChannel(mode, ub.r, us.r), blendChannel(mode, ub.g, us.g), blendChannel(mode, ub.b, us.b));
  let rgb = (1.0 - b.a) * s.rgb + (1.0 - s.a) * b.rgb + s.a * b.a * mixed;
  return vec4<f32>(rgb, s.a + b.a - s.a * b.a);
}

@fragment fn fs(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {
  let size = fx.b.zw;
  let uv = pos.xy / size;
  var src = textureSampleLevel(content, samp, uv, 0.0);
  if (fx.a.z > 0.5) { src = src * textureSampleLevel(maskTex, samp, uv, 0.0).a; }
  var sh = vec4<f32>(0.0);
  if (fx.a.w > 0.5) {
    let suv = (pos.xy - fx.b.xy) / size;
    let a = select(0.0, textureSampleLevel(shadowTex, samp, suv, 0.0).a, inside(suv));
    sh = vec4<f32>(fx.c.rgb * fx.c.a * a, fx.c.a * a);
  }
  let opacity = fx.a.x;
  src = src * opacity;
  sh = sh * opacity;
  let mode = u32(fx.a.y);
  if (mode == 0u) {
    // Sabit karışım src-over: gölgenin üstüne katman.
    return src + sh * (1.0 - src.a);
  }
  let b = textureSampleLevel(backdrop, samp, uv, 0.0);
  return blendOver(mode, blendOver(mode, b, sh), src);
}
`;

/**
 * Ayrılabilir Gauss bulanıklığı: bir yönde `taps` örnek, `step` texel arayla. Tuvalin dışı
 * saydam sayılır (Canvas2D filtresi gibi): dışarıdaki örnekler 0 katkıyla toplama girer.
 */
export const BLUR = /* wgsl */ `
${FX_COMMON}
@fragment fn fs(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {
  let size = fx.b.zw;
  let dir = fx.a.xy;
  let sigma = fx.a.z;
  let taps = i32(fx.a.w);
  let step = fx.b.x;
  var sum = vec4<f32>(0.0);
  var total = 0.0;
  for (var i = -taps; i <= taps; i = i + 1) {
    let d = f32(i) * step;
    let w = exp(-(d * d) / (2.0 * sigma * sigma));
    let uv = (pos.xy + dir * d) / size;
    if (inside(uv)) { sum = sum + textureSampleLevel(content, samp, uv, 0.0) * w; }
    total = total + w;
  }
  return sum / total;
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
