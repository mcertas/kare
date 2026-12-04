# ADR 0066 — Particle layer and format 10

- Status: Accepted
- Date: 2026-12-03

## Context

Animators asked for rain, snow, dust and sparks, as Moho's particle layers give them; it is
also the first step toward organic effects such as fire and smoke. Drawing hundreds of moving
specks by hand, or as shapes with their own keys, is impractical. kare's rules require
`evaluate` to be a pure function of the document and the frame.

## Decision

1. **A new layer type, `particles`**, holding only settings (`ParticleSettings`): emitter
   rectangle, rate, life, speed and its variance, direction and spread, gravity, sway, size,
   color, opacity, fade, shape (dot, streak, square), seed and pre-roll. Presets (rain, snow,
   dust, sparks) fill the settings for the page size.
2. **A stateless simulation.** Particle `k` is born at `k / rate`; its lifetime, direction,
   speed, start point, size and sway phase come from a hash of `seed` and `k`. The particles
   alive at time `t` are computed directly from their age, with no integration over earlier
   frames, so `evaluate` stays pure, any frame can be drawn on its own, and scrubbing and
   playback agree. Motion is ballistic (velocity plus gravity) with a sine sway; this covers the
   four presets. At most 5000 particles are alive at once.
3. **A new resolved layer kind, `particles`**, with the list of particles in layer coordinates.
   Canvas2D draws them; the WebGPU renderer reports them as unsupported and the hybrid renderer
   falls back to Canvas2D. (**Since 2026-12-04 WebGPU draws them too:** one instanced quad per
   particle, the shape — disc, turned square or round-capped streak — worked out per pixel from
   its distance, with a one-pixel soft edge like Canvas2D's anti-aliasing.) They don't become vector shapes: shapes have no per-shape opacity, and
   tools would try to edit them. Exports that render frames (video, GIF, PNG, sprite sheet,
   HTML player) get them for free; Lottie leaves them out with a warning.
4. **The layer behaves like any other:** transform, opacity, visibility keys, blend modes,
   effects (glow on sparks), layer time, copy/paste, symbols. Its bounds are the emitter.
5. **Format 10.** A new layer type is a change older versions cannot ignore, so
   `formatVersion` goes from 9 to 10 with an empty migration (ADR 0018's rules). kare 2.23 and
   older refuse format 10 files with "saved with a newer version of kare".

## Consequences

- Settings are not animatable yet; stopping rain is done with a visibility key or opacity.
  Animating the rate needs the birth times to follow the integral of the rate; that can be added
  without a format change (as a layer channel).
  **Update (2026-12-04):** done that way: the `rate` layer channel. Births follow the running
  total of the rate, sampled once per frame and cached per channel (channels are immutable
  data, so the cache never goes stale and the order frames are drawn in doesn't matter). A
  constant rate without a channel keeps the old birth times exactly, so existing files look
  the same.
- Later: drawings as particles. **A shape as emitter** was added on 2026-12-04:
  the chosen shapes are copied into the settings as polygons (`emitterShape`), not linked, so
  `evaluate` stays a function of the particle layer alone and deleting or editing the source
  can't break it; the new layer takes the source layer's transform so the coordinates match.
  Fire and smoke presets were
  added on 2026-12-04 (soft dots: the presets add a blur, and a glow for fire).
