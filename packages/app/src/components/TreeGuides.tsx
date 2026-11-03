import type { TreeRow } from "../tree";

/**
 * Satırın solunda üst düzeylere bağlayan ağaç çizgileri: sürenler için dikey çizgi, satırın
 * kendisi için ├ ya da (son çocuksa) └. Kök satırda hiçbir şey çizilmez.
 */
export function TreeGuides({ row }: { row: TreeRow<unknown> }) {
  if (row.depth === 0) return null;
  return (
    <span className="tree-guides" aria-hidden="true">
      {row.lines.map((line, i) => (
        <span key={i} className={`tree-guide ${line ? "line" : ""}`} />
      ))}
      <span className={`tree-guide branch ${row.last ? "last" : ""}`} />
    </span>
  );
}
