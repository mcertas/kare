/**
 * Uygulamanın kullanıcıya açık her komutu bir eylemdir: menüler, komut paleti ve kısayollar
 * aynı listeden beslenir. Dokümanı değiştiren `Command`'dan (undo) farklı bir kavramdır;
 * bir eylem çalışınca genellikle bir veya daha çok `Command` üretir.
 */
export interface AppAction {
  readonly id: string;
  readonly label: string;
  /** Alt menüdeki kısa adı (ör. Import altında "SVG (.svg)…"); yoksa `label`. */
  readonly menuLabel?: string;
  readonly category: string;
  /** Varsayılan kısayollar ("Ctrl+S" biçiminde); kullanıcı değiştirebilir. */
  readonly shortcuts: readonly string[];
  readonly run: () => void;
  /** Aç/kapat eylemi: açıksa menüde onay işareti görünür. */
  readonly checked?: () => boolean;
  /** Kullanılamıyorsa menüde pasif görünür ve kısayolu çalışmaz. */
  readonly enabled?: () => boolean;
  /** Metin alanına yazarken de çalışsın mı (ör. Kaydet, komut paleti)? */
  readonly global?: boolean;
  /** Komut paletinde gösterilmesin (ör. yalnızca menüde anlamlı olanlar). */
  readonly hidden?: boolean;
  /** Tuş basılı tutulunca tekrarlansın mı (ör. sonraki kare, geri al)? Varsayılan: hayır. */
  readonly repeat?: boolean;
}

/** Kullanıcının değiştirdiği kısayollar: eylem kimliği → kısayollar. */
export type ShortcutOverrides = Readonly<Record<string, readonly string[]>>;

export function effectiveShortcuts(
  action: AppAction,
  overrides: ShortcutOverrides,
): readonly string[] {
  return overrides[action.id] ?? action.shortcuts;
}

/** Kısayol → eylem eşlemesi; aynı kısayolu iki eylem kullanıyorsa ilk tanımlanan kazanır. */
export function shortcutMap(
  actions: readonly AppAction[],
  overrides: ShortcutOverrides,
): Map<string, AppAction> {
  const map = new Map<string, AppAction>();
  for (const action of actions) {
    for (const shortcut of effectiveShortcuts(action, overrides)) {
      if (!map.has(shortcut)) map.set(shortcut, action);
    }
  }
  return map;
}

/** Aynı kısayolu kullanan başka eylem (çakışma uyarısı için). */
export function findConflict(
  actions: readonly AppAction[],
  overrides: ShortcutOverrides,
  shortcut: string,
  exceptId: string,
): AppAction | undefined {
  return actions.find(
    (a) => a.id !== exceptId && effectiveShortcuts(a, overrides).includes(shortcut),
  );
}

/** Komut paleti için basit bulanık eşleşme: sorgunun harfleri sırayla geçiyor mu? Puan döner. */
export function fuzzyScore(query: string, text: string): number | null {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const t = text.toLowerCase();
  const direct = t.indexOf(q);
  if (direct !== -1) return direct === 0 ? 1000 : 500 - direct;
  let score = 0;
  let position = 0;
  for (const char of q) {
    if (char === " ") continue;
    const found = t.indexOf(char, position);
    if (found === -1) return null;
    // Ardışık harfler ve kelime başları daha değerli.
    score += found === position ? 10 : 1;
    if (found === 0 || t[found - 1] === " ") score += 5;
    position = found + 1;
  }
  return score;
}
