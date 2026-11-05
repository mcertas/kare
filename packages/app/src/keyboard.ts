/** Yazı yazılan `input` türleri; onay kutusu, kaydırıcı, düğme gibi olanlar sayılmaz. */
const TEXT_INPUTS = new Set(["text", "number", "search", "email", "url", "password", "tel"]);

/**
 * Kullanıcı bir metin alanına yazarken uygulama kısayolları devre dışı kalır. Onay kutusu ya da
 * düğme odaktayken kısayollar (ör. Ctrl+Z) çalışır; kaydırıcı ve açılır listede yalnızca ok,
 * Home/End ve sayfa tuşları alanın kendisinindir.
 */
export function isTypingTarget(target: EventTarget | null, key?: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  const navigation = key !== undefined && /^(Arrow|Home$|End$|Page)/.test(key);
  if (target instanceof HTMLSelectElement) return key === undefined || navigation;
  if (!(target instanceof HTMLInputElement)) return false;
  if (TEXT_INPUTS.has(target.type)) return true;
  return target.type === "range" && (key === undefined || navigation);
}
