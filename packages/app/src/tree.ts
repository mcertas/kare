/** Ağaç listesinde bir satır ve onu üst düzeylere bağlayan çizgilerin bilgisi. */
export interface TreeRow<T> {
  readonly item: T;
  readonly depth: number;
  /**
   * `depth - 1` uzunluğunda: k. sütunda dikey çizgi sürüyor mu (o düzeydeki ata kardeşlerinin
   * sonuncusu değilse çizgi aşağı devam eder).
   */
  readonly lines: readonly boolean[];
  /** Kardeşlerinin sonuncusu mu (dirsek └, değilse ├ çizilir)? */
  readonly last: boolean;
}

/** Ağacı görünüm sırasıyla düzleştirir: her öğe, altında çocukları. */
export function treeRows<T>(
  roots: readonly T[],
  children: (item: T) => readonly T[],
): TreeRow<T>[] {
  const rows: TreeRow<T>[] = [];
  const walk = (items: readonly T[], depth: number, lines: readonly boolean[]) => {
    items.forEach((item, i) => {
      const last = i === items.length - 1;
      rows.push({ item, depth, lines, last });
      walk(children(item), depth + 1, depth === 0 ? [] : [...lines, !last]);
    });
  };
  walk(roots, 0, []);
  return rows;
}
