import type { KareDocument } from "@kare/core";

export function SidePanel({ doc }: { doc: KareDocument }) {
  const { width, height, fps, duration } = doc.meta;

  return (
    <aside className="side-panel">
      <h2>Doküman</h2>
      <dl className="props">
        <dt>Boyut</dt>
        <dd>
          {width} × {height}
        </dd>
        <dt>FPS</dt>
        <dd>{fps}</dd>
        <dt>Süre</dt>
        <dd>
          {duration} kare ({(duration / fps).toFixed(1)} sn)
        </dd>
        <dt>Katman</dt>
        <dd>{doc.layers.length}</dd>
      </dl>
    </aside>
  );
}
