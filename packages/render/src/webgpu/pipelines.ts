// WebGPU çizicisinin bağlama düzenleri ve boru hatları (renderer.ts'ten ayrıldı): şablon, kaplama,
// resim, fırça damgası, parçacık, birleştirme, bulanıklık ve renk geçişleri. Aygıt ve tuval
// biçimiyle bir kez kurulur.

import { BLUR, COLOR, COMPOSITE, COVER, IMAGE, PARTICLE, STAMP, STENCIL } from "./shaders";

/** Kenar yumuşatma: 4× çoklu örnekleme (MSAA). */
export const SAMPLES = 4;
/** Parçacık örneği: merkez, u, v, tür (+boşluk), renk = 12 × f32. */
export const PARTICLE_FLOATS = 12;
export const STENCIL_FORMAT: GPUTextureFormat = "stencil8";

export function createPipelines(device: GPUDevice, format: GPUTextureFormat) {
  // --- Bağlama düzenleri ve boru hatları ---
  const layout0 = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform" },
      },
      {
        binding: 1,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: "read-only-storage" },
      },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "read-only-storage" } },
    ],
  });
  const layout1 = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    ],
  });
  const fxLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      {
        binding: 5,
        visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform", hasDynamicOffset: true, minBindingSize: 64 },
      },
      // Işımanın bulanık kopyası (v2.24).
      { binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    ],
  });
  const stencilLayout = device.createPipelineLayout({ bindGroupLayouts: [layout0] });
  const texturedLayout = device.createPipelineLayout({ bindGroupLayouts: [layout0, layout1] });
  const fxPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [fxLayout] });

  const blend: GPUBlendState = {
    color: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
    alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
  };
  const keep: GPUStencilFaceState = { compare: "always", passOp: "keep", failOp: "keep" };
  const keepStencil: GPUDepthStencilState = {
    format: STENCIL_FORMAT,
    stencilFront: keep,
    stencilBack: keep,
  };
  const multisample: GPUMultisampleState = { count: SAMPLES };

  const stencilModule = device.createShaderModule({ code: STENCIL });
  const stencilPipeline = (front: GPUStencilOperation, back: GPUStencilOperation) =>
    device.createRenderPipeline({
      layout: stencilLayout,
      vertex: {
        module: stencilModule,
        entryPoint: "vs",
        buffers: [
          { arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }] },
        ],
      },
      fragment: { module: stencilModule, entryPoint: "fs", targets: [{ format, writeMask: 0 }] },
      primitive: { topology: "triangle-list", cullMode: "none" },
      depthStencil: {
        format: STENCIL_FORMAT,
        stencilFront: { compare: "always", passOp: front, failOp: "keep" },
        stencilBack: { compare: "always", passOp: back, failOp: "keep" },
      },
      multisample,
    });
  const stencilPipelines = {
    nonzero: stencilPipeline("increment-wrap", "decrement-wrap"),
    evenodd: stencilPipeline("invert", "invert"),
    union: stencilPipeline("increment-clamp", "increment-clamp"),
  };

  const coverModule = device.createShaderModule({ code: COVER });
  const coverPipeline = (stencil: GPUStencilFaceState) =>
    device.createRenderPipeline({
      layout: texturedLayout,
      vertex: {
        module: coverModule,
        entryPoint: "vs",
        buffers: [
          {
            arrayStride: 12,
            attributes: [
              { shaderLocation: 0, offset: 0, format: "float32x2" },
              { shaderLocation: 1, offset: 8, format: "float32" },
            ],
          },
        ],
      },
      fragment: { module: coverModule, entryPoint: "fs", targets: [{ format, blend }] },
      primitive: { topology: "triangle-list", cullMode: "none" },
      depthStencil: { format: STENCIL_FORMAT, stencilFront: stencil, stencilBack: stencil },
      multisample,
    });
  // Kaplama: şablonu dolu örneklerde boyar ve şablonu sıfırlar (sonraki şekil için).
  const cover = coverPipeline({ compare: "not-equal", passOp: "zero", failOp: "keep" });
  const paintDirect = coverPipeline(keep);

  const imageModule = device.createShaderModule({ code: IMAGE });
  const imagePipeline = device.createRenderPipeline({
    layout: texturedLayout,
    vertex: {
      module: imageModule,
      entryPoint: "vs",
      buffers: [
        {
          arrayStride: 20,
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 8, format: "float32x2" },
            { shaderLocation: 2, offset: 16, format: "float32" },
          ],
        },
      ],
    },
    fragment: { module: imageModule, entryPoint: "fs", targets: [{ format, blend }] },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: keepStencil,
    multisample,
  });

  const stampModule = device.createShaderModule({ code: STAMP });
  const stampPipeline = device.createRenderPipeline({
    layout: texturedLayout,
    vertex: {
      module: stampModule,
      entryPoint: "vs",
      buffers: [
        {
          arrayStride: 32,
          stepMode: "instance",
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 8, format: "float32x2" },
            { shaderLocation: 2, offset: 16, format: "float32x2" },
            { shaderLocation: 3, offset: 24, format: "float32x2" },
          ],
        },
      ],
    },
    fragment: { module: stampModule, entryPoint: "fs", targets: [{ format, blend }] },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: keepStencil,
    multisample,
  });

  const compositeModule = device.createShaderModule({ code: COMPOSITE });
  const compositePipeline = (withBlend: boolean) =>
    device.createRenderPipeline({
      layout: fxPipelineLayout,
      vertex: { module: compositeModule, entryPoint: "vs" },
      fragment: {
        module: compositeModule,
        entryPoint: "fs",
        // Karışım modunda arka plan gölgelendiricide okunur ve sonuç olduğu gibi yazılır.
        targets: [withBlend ? { format, blend } : { format }],
      },
      primitive: { topology: "triangle-list" },
      depthStencil: keepStencil,
      multisample,
    });
  const compositeNormal = compositePipeline(true);
  const compositeBlend = compositePipeline(false);
  const blurModule = device.createShaderModule({ code: BLUR });
  const blurPipeline = device.createRenderPipeline({
    layout: fxPipelineLayout,
    vertex: { module: blurModule, entryPoint: "vs" },
    fragment: { module: blurModule, entryPoint: "fs", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  });
  const colorModule = device.createShaderModule({ code: COLOR });
  const colorPipeline = device.createRenderPipeline({
    layout: fxPipelineLayout,
    vertex: { module: colorModule, entryPoint: "vs" },
    fragment: { module: colorModule, entryPoint: "fs", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  });
  const particleModule = device.createShaderModule({ code: PARTICLE });
  const particlePipeline = device.createRenderPipeline({
    layout: stencilLayout,
    vertex: {
      module: particleModule,
      entryPoint: "vs",
      buffers: [
        {
          arrayStride: PARTICLE_FLOATS * 4,
          stepMode: "instance",
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 8, format: "float32x2" },
            { shaderLocation: 2, offset: 16, format: "float32x2" },
            { shaderLocation: 3, offset: 24, format: "float32x2" },
            { shaderLocation: 4, offset: 32, format: "float32x4" },
          ],
        },
      ],
    },
    fragment: { module: particleModule, entryPoint: "fs", targets: [{ format, blend }] },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: keepStencil,
    multisample,
  });
  return {
    layout0,
    layout1,
    fxLayout,
    stencilPipelines,
    cover,
    paintDirect,
    imagePipeline,
    stampPipeline,
    compositeNormal,
    compositeBlend,
    blurPipeline,
    colorPipeline,
    particlePipeline,
  };
}
