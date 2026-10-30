import type { KareDocument } from "@kare/core";
import type { Tool } from "@kare/tools";

interface SidePanelProps {
  doc: KareDocument;
  tool: Tool;
  selectionSize: number;
}

export function SidePanel({ doc, tool, selectionSize }: SidePanelProps) {
  const { width, height, fps, duration } = doc.meta;
  const shapes = doc.layers.flatMap((layer) => layer.shapes);
  const pointCount = shapes.reduce((sum, shape) => sum + shape.points.length, 0);

  return (
    <aside className="side-panel">
      <section>
        <h2>{tool.label}</h2>
        <p className="hint">{tool.hint}</p>
      </section>

      <section>
        <h2>Seçim</h2>
        <dl className="props">
          <dt>Seçili nokta</dt>
          <dd>{selectionSize}</dd>
          <dt>Şekil</dt>
          <dd>{shapes.length}</dd>
          <dt>Nokta</dt>
          <dd>{pointCount}</dd>
        </dl>
      </section>

      <section>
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
      </section>
    </aside>
  );
}
