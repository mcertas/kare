// SVG için küçük, bağımlılıksız XML ayrıştırıcı (DOM'suz; io paketi tarayıcıya bağlı değil).
// Öğeler, nitelikler, metin (yalnızca <style> için), yorum, CDATA, işlem talimatı ve DOCTYPE.
// Ad alanı önekleri adın parçası olarak kalır ("inkscape:label", "xlink:href").

export interface XmlElement {
  readonly name: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  /** Öğenin doğrudan metni (CDATA dahil), birleştirilmiş. */
  readonly text: string;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n =
        code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

interface Building {
  name: string;
  attributes: Record<string, string>;
  children: XmlElement[];
  text: string;
}

/** Metni ayrıştırır; kök öğeyi döndürür. Bozuk XML'de hata atar. */
export function parseXml(source: string): XmlElement {
  const stack: Building[] = [];
  let root: XmlElement | null = null;
  let i = 0;
  const n = source.length;

  const close = () => {
    const done = stack.pop();
    if (!done) throw new Error("Unexpected closing tag");
    const element: XmlElement = done;
    const parent = stack.at(-1);
    if (parent) parent.children.push(element);
    else root ??= element;
  };

  while (i < n) {
    const lt = source.indexOf("<", i);
    if (lt < 0) break;
    if (lt > i && stack.length > 0) {
      const top = stack.at(-1);
      if (top) top.text += decodeEntities(source.slice(i, lt));
    }
    if (source.startsWith("<!--", lt)) {
      const end = source.indexOf("-->", lt + 4);
      if (end < 0) throw new Error("Unclosed comment");
      i = end + 3;
    } else if (source.startsWith("<![CDATA[", lt)) {
      const end = source.indexOf("]]>", lt + 9);
      if (end < 0) throw new Error("Unclosed CDATA");
      const top = stack.at(-1);
      if (top) top.text += source.slice(lt + 9, end);
      i = end + 3;
    } else if (source.startsWith("<?", lt)) {
      const end = source.indexOf("?>", lt + 2);
      if (end < 0) throw new Error("Unclosed processing instruction");
      i = end + 2;
    } else if (source.startsWith("<!", lt)) {
      // DOCTYPE (iç alt küme köşeli parantezlerle olabilir).
      let depth = 0;
      let j = lt + 2;
      for (; j < n; j++) {
        const c = source[j];
        if (c === "[") depth++;
        else if (c === "]") depth--;
        else if (c === ">" && depth <= 0) break;
      }
      i = j + 1;
    } else if (source[lt + 1] === "/") {
      const end = source.indexOf(">", lt);
      if (end < 0) throw new Error("Unclosed tag");
      const name = source.slice(lt + 2, end).trim();
      if (stack.at(-1)?.name !== name) throw new Error(`Mismatched closing tag: ${name}`);
      close();
      i = end + 1;
    } else {
      // Açılış etiketi: ad, nitelikler, "/>" ya da ">".
      let j = lt + 1;
      while (j < n && !/[\s/>]/.test(source[j] ?? "")) j++;
      const name = source.slice(lt + 1, j);
      if (!name) throw new Error("Empty tag name");
      const attributes: Record<string, string> = {};
      for (;;) {
        while (j < n && /\s/.test(source[j] ?? "")) j++;
        const c = source[j];
        if (c === undefined) throw new Error("Unclosed tag");
        if (c === ">" || (c === "/" && source[j + 1] === ">")) break;
        let k = j;
        while (k < n && !/[\s=/>]/.test(source[k] ?? "")) k++;
        const key = source.slice(j, k);
        j = k;
        while (j < n && /\s/.test(source[j] ?? "")) j++;
        if (source[j] !== "=") {
          attributes[key] = "";
          continue;
        }
        j++;
        while (j < n && /\s/.test(source[j] ?? "")) j++;
        const quote = source[j];
        if (quote !== '"' && quote !== "'") throw new Error(`Unquoted attribute: ${key}`);
        const end = source.indexOf(quote, j + 1);
        if (end < 0) throw new Error("Unclosed attribute value");
        attributes[key] = decodeEntities(source.slice(j + 1, end));
        j = end + 1;
      }
      stack.push({ name, attributes, children: [], text: "" });
      if (source[j] === "/") {
        close();
        i = j + 2;
      } else {
        i = j + 1;
      }
    }
  }
  if (stack.length > 0) throw new Error(`Unclosed element: ${stack.at(-1)?.name}`);
  if (!root) throw new Error("No root element");
  return root;
}
