import {
  applyParticlePreset,
  channelValue,
  findLayer,
  flattenLayers,
  PARTICLE_PRESETS,
  setLayerValues,
  setParticleSettings,
  type DocumentStore,
  type KareDocument,
  type ParticleLayer,
  type ParticlePreset,
  type ParticleSettings,
  type ParticleShape,
  type VectorLayer,
} from "@kare/core";
import { ColorSwatch } from "./ColorPicker";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";
import { msg, t } from "../i18n";

// Parçacık katmanının ayarları (v2.24): hazır ayar, biçim, yayıcı alanı, sayı, ömür, hareket,
// boyut, renk. Alanlar yazarken uygulanır (tek undo adımı).

const PRESET_LABELS: Record<ParticlePreset, string> = {
  rain: msg("Rain"),
  snow: msg("Snow"),
  dust: msg("Dust"),
  sparks: msg("Sparks"),
  fire: msg("Fire"),
  smoke: msg("Smoke"),
};

const SHAPE_LABELS: Record<ParticleShape, string> = {
  dot: msg("Dots"),
  streak: msg("Streaks"),
  square: msg("Squares"),
};

interface ParticlePanelProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: ParticleLayer;
  /** Katmanın kendi karesi: sıklık bu kareye yazılır (otomatik anahtar, v2.24). */
  frame: number;
  interpolation: string;
}

/** Biçim listesinde çizim parçacığın değeri (v2.25). */
const DRAWING = "drawing";

export function ParticlePanel({ doc, store, layer, frame, interpolation }: ParticlePanelProps) {
  const settings = layer.particles;
  // Canlı şekil yayıcı (v2.25): bağlı katmanın adı; şekiller silindiyse null, bağ yoksa undefined.
  const link = settings.emitterShape?.source;
  const linkedLayer = link ? findLayer(doc, link.layerId) : undefined;
  const linkedName = !link
    ? undefined
    : linkedLayer?.type === "vector" && linkedLayer.shapes.some((s) => link.shapeIds.includes(s.id))
      ? linkedLayer.name
      : null;
  // Çizim parçacık olabilecek katmanlar: şekli olan vektör katmanları (metin ve not değil).
  const drawings = flattenLayers(doc.layers)
    .map((entry) => entry.layer)
    .filter(
      (l): l is VectorLayer =>
        l.type === "vector" && l.id !== layer.id && !l.text && !l.note && l.shapes.length > 0,
    );
  // Sıklık canlandırılabilir (v2.24): 0. kare dışında anahtar yazar (yağmuru dindirmek).
  const rateChannel = doc.animation.layers[layer.id]?.rate;
  const rate = rateChannel
    ? Math.max(0, channelValue(rateChannel, frame, `layer:${layer.id}:rate`) ?? 0)
    : settings.rate;
  const rateMark = rateChannel ? (rateChannel.keys.some((k) => k.frame === frame) ? "◆" : "◇") : "";
  const setRate = (value: number, transaction?: string) =>
    store.execute(
      setLayerValues(
        store.getState().doc,
        layer.id,
        { rate: value },
        frame,
        "Particle settings",
        interpolation,
      ),
      transaction,
    );
  const set = (patch: Partial<ParticleSettings>, transaction?: string) =>
    store.execute(setParticleSettings(store.getState().doc, layer.id, patch), transaction);
  // Canlı alanlar art arda yazar: yayıcı alanı en güncel dokümandan okunur.
  const current = () => {
    const now = findLayer(store.getState().doc, layer.id);
    return now?.type === "particles" ? now.particles : settings;
  };

  /** Satır içi sayı alanı; değeri `scale` ile gösterilir (ör. yüzde için 100). */
  const number = (
    label: string,
    unit: string,
    value: number,
    min: number,
    max: number,
    apply: (value: number, tx?: string) => void,
    title?: string,
    scale = 1,
  ) => (
    <div className="prop-row" title={title}>
      <span className="prop-label">{label}</span>
      <NumberField
        className="axis-field"
        label={unit}
        value={Math.round(value * scale * 100) / 100}
        min={min}
        max={max}
        onCommit={(v, tx) => apply(v / scale, tx)}
      />
    </div>
  );

  return (
    <PanelSection id="particles" title={t("Particles")}>
      <div className="prop-row">
        <span className="prop-label">{t("Preset")}</span>
        <select
          className="prop-wide"
          aria-label={t("Particle preset")}
          title={t(
            "Replaces the settings with a ready-made effect for this page size. Fire and Smoke also add a blur (and Fire a glow) to the layer's effects; another preset removes them unless you changed them.",
          )}
          value=""
          onChange={(e) => {
            const preset = e.target.value as ParticlePreset;
            if (!preset) return;
            store.execute(applyParticlePreset(store.getState().doc, layer.id, preset));
          }}
        >
          <option value="">{t("Choose…")}</option>
          {PARTICLE_PRESETS.map((preset) => (
            <option key={preset} value={preset}>
              {t(PRESET_LABELS[preset])}
            </option>
          ))}
        </select>
      </div>
      <div className="prop-row">
        <span className="prop-label">{t("Shape")}</span>
        <select
          className="prop-wide"
          aria-label={t("Particle shape")}
          value={settings.sprite ? DRAWING : settings.shape}
          onChange={(e) => {
            const value = e.target.value;
            if (value === DRAWING) {
              // Çizim parçacık (v2.25): ilk uygun katman; eski sürümler kare çizer.
              const first = drawings[0];
              if (first) set({ shape: "square", sprite: { layerId: first.id, align: "spin" } });
              return;
            }
            set({ shape: value as ParticleShape, sprite: undefined });
          }}
        >
          {(Object.keys(SHAPE_LABELS) as ParticleShape[]).map((shape) => (
            <option key={shape} value={shape}>
              {t(SHAPE_LABELS[shape])}
            </option>
          ))}
          <option value={DRAWING} disabled={drawings.length === 0}>
            {t("Drawing")}
          </option>
        </select>
      </div>
      {settings.sprite ? (
        <>
          <div
            className="prop-row"
            title={t(
              "Each particle draws this layer's shapes, as they look on this frame. Hide the layer so it shows only as particles.",
            )}
          >
            <span className="prop-label">{t("Drawing")}</span>
            <select
              className="prop-wide"
              aria-label={t("Particle drawing")}
              value={settings.sprite.layerId}
              onChange={(e) => {
                const sprite = current().sprite;
                if (sprite) set({ sprite: { ...sprite, layerId: e.target.value } });
              }}
            >
              {drawings.some((l) => l.id === settings.sprite?.layerId) ? null : (
                <option value={settings.sprite.layerId}>{t("(missing layer)")}</option>
              )}
              {drawings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div className="prop-row">
            <span className="prop-label">{t("Turn")}</span>
            <select
              className="prop-wide"
              aria-label={t("How particles turn")}
              value={settings.sprite.align}
              onChange={(e) => {
                const sprite = current().sprite;
                const align = e.target.value === "heading" ? "heading" : "spin";
                if (sprite) set({ sprite: { ...sprite, align } });
              }}
            >
              <option value="spin">{t("Tumble (leaves, confetti)")}</option>
              <option value="heading">{t("Face where they go (birds)")}</option>
            </select>
          </div>
        </>
      ) : null}

      <p className="effects-subhead">{t("Emitter")}</p>
      {settings.emitterShape ? (
        <>
          <div
            className="prop-row"
            title={t(
              "The particles are born on the shape you chose (Layer → Particles from Selected Shapes)",
            )}
          >
            <span className="prop-label">{t("Shape")}</span>
            <select
              className="prop-wide"
              aria-label={t("Where on the shape")}
              value={settings.emitterShape.mode}
              onChange={(e) => {
                const shape = settings.emitterShape;
                if (!shape) return;
                set({ emitterShape: { ...shape, mode: e.target.value as "area" | "outline" } });
              }}
            >
              <option value="area">{t("Inside")}</option>
              <option value="outline">{t("On the outline")}</option>
            </select>
          </div>
          <div className="prop-row">
            <button
              type="button"
              className="prop-wide"
              title={t("Forget the shape and use a rectangle around it")}
              onClick={() => set({ emitterShape: undefined })}
            >
              {t("Use a rectangle")}
            </button>
          </div>
          {linkedName !== undefined && (
            <p className="hint">
              {linkedName === null
                ? t("The linked shapes are gone: a copy of them is used.")
                : t("Follows the shapes on {layer}: edit them and the particles follow.", {
                    layer: linkedName,
                  })}
            </p>
          )}
        </>
      ) : (
        <>
          <div
            className="prop-row"
            title={t(
              "Where particles are born, in the layer's coordinates (width or height 0: a line)",
            )}
          >
            <span className="prop-label">{t("Position")}</span>
            <NumberField
              className="axis-field"
              label="X"
              value={Math.round(settings.emitter.x)}
              min={-100000}
              max={100000}
              onCommit={(x, tx) => set({ emitter: { ...current().emitter, x } }, tx)}
            />
            <NumberField
              className="axis-field"
              label="Y"
              value={Math.round(settings.emitter.y)}
              min={-100000}
              max={100000}
              onCommit={(y, tx) => set({ emitter: { ...current().emitter, y } }, tx)}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">{t("Size")}</span>
            <NumberField
              className="axis-field"
              label={t("W")}
              value={Math.round(settings.emitter.width)}
              min={0}
              max={100000}
              onCommit={(width, tx) => set({ emitter: { ...current().emitter, width } }, tx)}
            />
            <NumberField
              className="axis-field"
              label={t("H")}
              value={Math.round(settings.emitter.height)}
              min={0}
              max={100000}
              onCommit={(height, tx) => set({ emitter: { ...current().emitter, height } }, tx)}
            />
          </div>
          <p className="hint">
            {t(
              "To use a shape instead, select shapes on a vector layer and choose Layer → Particles from Selected Shapes.",
            )}
          </p>
        </>
      )}
      <div
        className="prop-row"
        title={t(
          "How many particles are born each second. Change it on a later frame to make a key (let the rain die down).",
        )}
      >
        <span className="prop-label">{t("Rate")}</span>
        <span className="key-mark">{rateMark}</span>
        <NumberField
          className="axis-field"
          label={t("/s")}
          value={Math.round(rate * 100) / 100}
          min={0}
          max={2000}
          onCommit={(v, tx) => setRate(v, tx)}
        />
      </div>
      {number(
        t("Life"),
        t("s"),
        settings.life,
        0.05,
        60,
        (life, tx) => set({ life }, tx),
        t("How long each particle lives, in seconds"),
      )}
      <label
        className="check-row"
        title={t("Particles are already falling on frame 0, as if it had started earlier")}
      >
        <input
          type="checkbox"
          checked={settings.preroll}
          onChange={(e) => set({ preroll: e.target.checked })}
        />
        {t("Already running on frame 0")}
      </label>

      <p className="effects-subhead">{t("Motion")}</p>
      {number(t("Speed"), "", settings.speed, 0, 100000, (speed, tx) => set({ speed }, tx))}
      {number(
        t("Variation"),
        "%",
        settings.speedVariance,
        0,
        100,
        (speedVariance, tx) => set({ speedVariance }, tx),
        t("How much the speed differs between particles"),
        100,
      )}
      {number(
        t("Direction"),
        "°",
        settings.direction,
        -360,
        360,
        (direction, tx) => set({ direction }, tx),
        t("0° is right, 90° is down, −90° is up"),
      )}
      {number(
        t("Spread"),
        "°",
        settings.spread,
        0,
        360,
        (spread, tx) => set({ spread }, tx),
        t("How widely the directions fan out around the direction"),
      )}
      {number(
        t("Gravity"),
        "",
        settings.gravity,
        -100000,
        100000,
        (gravity, tx) => set({ gravity }, tx),
        t("Pulls the particles down while they fly (negative: up), like sparks falling back"),
      )}
      {number(
        t("Sway"),
        "",
        settings.wobble,
        0,
        10000,
        (wobble, tx) => set({ wobble }, tx),
        t("Side-to-side sway, like falling snowflakes"),
      )}

      <p className="effects-subhead">{t("Look")}</p>
      <div className="prop-row" title={t("Size when born and when dying")}>
        <span className="prop-label">{t("Size")}</span>
        <NumberField
          className="axis-field"
          label="↦"
          value={Math.round(settings.size * 100) / 100}
          min={0}
          max={10000}
          onCommit={(size, tx) => set({ size }, tx)}
        />
        <NumberField
          className="axis-field"
          label="⇥"
          value={Math.round(settings.sizeEnd * 100) / 100}
          min={0}
          max={10000}
          onCommit={(sizeEnd, tx) => set({ sizeEnd }, tx)}
        />
      </div>
      {number(
        t("Variation"),
        "%",
        settings.sizeVariance,
        0,
        100,
        (sizeVariance, tx) => set({ sizeVariance }, tx),
        t("How much smaller some particles are"),
        100,
      )}
      <div className="prop-row" title={t("Color when born and when dying; it blends in between")}>
        <span className="prop-label">{t("Color")}</span>
        <ColorSwatch
          label={t("Start color")}
          value={settings.color}
          onChange={(color, tx) => {
            if (color) set({ color }, tx);
          }}
        />
      </div>
      <div className="prop-row" title={t("Color when born and when dying; it blends in between")}>
        <span className="prop-label" />
        <ColorSwatch
          label={t("End color")}
          value={settings.colorEnd}
          onChange={(colorEnd, tx) => {
            if (colorEnd) set({ colorEnd }, tx);
          }}
        />
      </div>
      {number(
        t("Opacity"),
        "%",
        settings.opacity,
        0,
        100,
        (opacity, tx) => set({ opacity }, tx),
        undefined,
        100,
      )}
      <label className="check-row" title={t("Particles fade in when born and fade out at the end")}>
        <input
          type="checkbox"
          checked={settings.fade}
          onChange={(e) => set({ fade: e.target.checked })}
        />
        {t("Fade in and out")}
      </label>
      {number(
        t("Pattern"),
        "#",
        settings.seed,
        0,
        99999,
        (seed, tx) => set({ seed: Math.round(seed) }, tx),
        t("Change it for a different random pattern with the same settings"),
      )}
      <p className="hint">
        {t(
          "Particles are drawn fresh on every frame and can't be edited one by one. Move, scale or hide the layer like any other; its keys and effects apply.",
        )}
      </p>
    </PanelSection>
  );
}
