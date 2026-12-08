// Kullanım kılavuzu PDF'i: docs/guide sayfalarını (görüntüleriyle) ve kısayol listesini tek
// bir HTML belgesinde birleştirir, Chromium ile basar.
//
//   node docs/manual/build-pdf.mjs        → docs/kare-user-manual.pdf
//
// Yeni bir dilin kılavuzu LANGUAGES'a eklenir (çeviri klasörü ve sabit metinler); şimdilik
// yalnızca İngilizce (ADR 0078).
//
// Ekran görüntüleri önceden alınmış olmalı (docs/manual/screenshots.mjs).
import { chromium } from "@playwright/test";
import { Marked } from "marked";
import { readFileSync, writeFileSync } from "node:fs";
import { posix } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DOCS = fileURLToPath(new URL("../", import.meta.url));
const { version } = JSON.parse(readFileSync(`${DOCS}../package.json`, "utf8"));

/** Dile göre kaynak klasör, çıktı ve sabit metinler. */
const LANGUAGES = {
  en: {
    guide: "guide/",
    shortcuts: "shortcuts.md",
    pdf: "kare-user-manual.pdf",
    title: "kare User Manual",
    subtitle: "User Manual · 2D vector and bone animation in your browser",
    contents: "Contents",
    footer: "User Manual",
    versionLabel: "Version",
  },
};
const LANG = process.argv[2] ?? "en";
const L = LANGUAGES[LANG];
if (!L) throw new Error(`Unknown language: ${LANG} (en)`);
const OUT_PDF = `${DOCS}${L.pdf}`;
const OUT_HTML = fileURLToPath(new URL(`./manual-${LANG}.html`, import.meta.url));

/**
 * Sayfalar, sırayla (docs/guide/contents.json): giriş (README), bölümlerin sayfaları, kısayollar.
 * Kimlik: yolun ".md"siz, "/" yerine "--" ile hâli.
 */
const CONTENTS = JSON.parse(readFileSync(`${DOCS}${L.guide}contents.json`, "utf8"));
const pageId = (path) => path.replace(/\.md$/, "").replace(/\//g, "--");
const CHAPTERS = [
  [`${L.guide}README.md`, "README"],
  ...CONTENTS.sections.flatMap((section) =>
    section.pages.map((page) => [`${L.guide}${page}`, pageId(page)]),
  ),
  [L.shortcuts, "shortcuts"],
];
/** docs/ altındaki yol → sayfa kimliği. */
const CHAPTER_OF = new Map(CHAPTERS);
/** Bölüm başlıkları: bölümün ilk sayfasından önce. */
const PART_BEFORE = new Map(CONTENTS.sections.map((s) => [pageId(s.pages[0]), s]));

/** GitHub'ın başlık bağlantısı: küçük harf, noktalama yok, boşluk → "-". */
function slug(text) {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;|&#\d+;/g, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s/g, "-");
}

/** Sayfalar arası bağlantı → belge içi bağlantı; belge dışındakiler düz metin. */
function rewriteLink(rawHref, chapter, file) {
  if (/^[a-z]+:/i.test(rawHref)) return rawHref;
  // marked ASCII dışı harfleri (ı, ş…) %-kodlar; başlık kimlikleri kodlanmamış.
  const href = decodeURIComponent(rawHref);
  if (href.startsWith("#")) return `#${chapter}-${href.slice(1)}`;
  const [path, anchor] = href.split("#");
  const target = CHAPTER_OF.get(posix.normalize(posix.join(posix.dirname(file), path)));
  if (target === undefined) return null;
  return anchor ? `#${target}-${anchor}` : `#${target}`;
}

function renderChapter(file, id) {
  const markdown = readFileSync(`${DOCS}${file}`, "utf8")
    // Sayfa sonundaki gezinme ve girişteki içindekiler PDF'e girmez (yerini PDF'in
    // içindekiler sayfası alır).
    .replace(/<!-- (nav|contents) -->[\s\S]*?<!-- \/\1 -->/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        const anchor = depth === 1 ? id : `${id}-${slug(text)}`;
        return `<h${depth} id="${anchor}">${text}</h${depth}>\n`;
      },
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens);
        const target = rewriteLink(href, id, file);
        return target === null ? text : `<a href="${target}">${text}</a>`;
      },
    },
  });
  const base = pathToFileURL(`${DOCS}${file}`).href;
  const html = marked
    .parse(markdown)
    // Görüntüler dosya adresiyle.
    .replace(/<img src="([^"]+)"/g, (_, src) => `<img src="${new URL(src, base).href}"`)
    // Tek başına duran görüntü şekil olur, açıklaması altında.
    .replace(
      /(?:<p>)?<img src="([^"]+)" alt="([^"]*)" width="(\d+)">(?:<\/p>)?/g,
      (_, src, alt, width) =>
        `<figure><img src="${src}" alt="${alt}" style="width:${Math.min(Number(width), 680)}px"><figcaption>${alt}</figcaption></figure>`,
    );
  const part = PART_BEFORE.get(id);
  const intro = part
    ? `<section class="part"><h1 class="part-title" id="part-${id}">${part.title}</h1><p>${part.summary}</p></section>`
    : "";
  return `${intro}<section class="chapter" id="chapter-${id}">${html}</section>`;
}

/** İçindekiler: bölümler ve sayfaları (giriş ve kısayollar bölüm dışında). */
function tableOfContents() {
  const pageLink = (id, file) => {
    const title = /^# (.*)$/m.exec(readFileSync(`${DOCS}${file}`, "utf8"))?.[1] ?? id;
    return `<li><a href="#${id}">${title}</a></li>`;
  };
  const parts = CONTENTS.sections.map((section) => {
    const items = section.pages.map((p) => pageLink(pageId(p), `${L.guide}${p}`)).join("");
    return `<li><a href="#part-${pageId(section.pages[0])}">${section.title}</a><ul>${items}</ul></li>`;
  });
  const intro = pageLink("README", `${L.guide}README.md`);
  const shortcuts = pageLink("shortcuts", L.shortcuts);
  return `<nav class="toc"><h1>${L.contents}</h1><ol>${intro}${parts.join("")}${shortcuts}</ol></nav>`;
}

const STYLE = `
@page { size: A4; margin: 18mm 16mm 20mm; }
* { box-sizing: border-box; }
body { font-family: "Segoe UI", -apple-system, "Helvetica Neue", Arial, sans-serif; font-size: 10.5pt;
  line-height: 1.5; color: #1d1f24; margin: 0; }
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; page-break-after: always; }
.cover .brand { display: flex; align-items: center; gap: 14px; }
.cover .brand img { width: 64px; height: 64px; }
.cover h1 { font-size: 40pt; margin: 0; border: 0; }
.cover .subtitle { font-size: 16pt; color: #4b5060; margin: 6px 0 28px; }
.cover .shot { width: 100%; border: 1px solid #d6d9e0; border-radius: 6px; }
.cover .meta { color: #6b7080; margin-top: 18px; }
.toc { page-break-after: always; }
.toc ol { padding-left: 1.2em; }
.toc > ol > li { margin: 6px 0; font-weight: 600; }
.toc ul { font-weight: 400; columns: 2; column-gap: 24px; padding-left: 1em; margin: 2px 0 8px; font-size: 9.5pt; }
.toc a { color: inherit; text-decoration: none; }
.chapter { page-break-before: always; }
.part + .chapter { page-break-before: avoid; }
.part { page-break-before: always; padding-top: 70mm; }
.part h1.part-title { font-size: 30pt; border-bottom: 3px solid #2f6bff; }
.part p { font-size: 13pt; color: #4b5060; page-break-after: always; }
h1 { font-size: 22pt; margin: 0 0 12px; padding-bottom: 6px; border-bottom: 2px solid #2f6bff; }
h2 { font-size: 15pt; margin: 22px 0 8px; color: #23365e; page-break-after: avoid; }
h3 { font-size: 12pt; margin: 16px 0 6px; page-break-after: avoid; }
h4 { font-size: 11pt; margin: 12px 0 4px; page-break-after: avoid; }
p, li { orphans: 3; widows: 3; }
a { color: #2457d6; text-decoration: none; }
code { font-family: Consolas, Menlo, monospace; font-size: 9.5pt; background: #f0f2f6; padding: 1px 4px; border-radius: 3px; }
pre { background: #f0f2f6; padding: 8px 10px; border-radius: 4px; overflow: hidden; white-space: pre-wrap; }
pre code { background: none; padding: 0; }
kbd { font-family: inherit; font-size: 9pt; border: 1px solid #c4c8d2; border-bottom-width: 2px; border-radius: 3px;
  padding: 0 4px; background: #fafbfc; white-space: nowrap; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 9.5pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th, td { border: 1px solid #d6d9e0; padding: 4px 6px; text-align: left; vertical-align: top; }
th { background: #eef1f7; }
figure { margin: 12px 0 16px; text-align: center; page-break-inside: avoid; }
figure img { max-width: 100%; border: 1px solid #d6d9e0; border-radius: 4px; }
figcaption { font-size: 9pt; color: #6b7080; margin-top: 4px; }
blockquote { margin: 8px 0; padding: 4px 12px; border-left: 3px solid #2f6bff; color: #3d4250; background: #f5f7fb; }
`;

const chapters = CHAPTERS.map(([file, id]) => renderChapter(file, id));
const icon = pathToFileURL(`${DOCS}../packages/app/public/icon-192.png`).href;
const overview = pathToFileURL(`${DOCS}guide/images/overview.png`).href;
const date = new Date().toISOString().slice(0, 10);
const html = `<!doctype html>
<html lang="${LANG}"><head><meta charset="utf-8"><title>${L.title}</title><style>${STYLE}</style></head>
<body>
<section class="cover">
  <div class="brand"><img src="${icon}" alt=""><h1>kare</h1></div>
  <p class="subtitle">${L.subtitle}</p>
  <img class="shot" src="${overview}" alt="">
  <p class="meta">${L.versionLabel} ${version} · ${date}</p>
</section>
${tableOfContents()}
${chapters.join("\n")}
</body></html>`;
const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
const broken = [...html.matchAll(/ href="#([^"]+)"/g)]
  .map((m) => m[1])
  .filter((id) => !ids.has(id));
if (broken.length > 0)
  throw new Error(`Links to missing headings: ${[...new Set(broken)].join(", ")}`);
writeFileSync(OUT_HTML, html);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(OUT_HTML).href, { waitUntil: "load" });
  await page.pdf({
    path: OUT_PDF,
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="font-size:8pt;color:#8a8f9c;width:100%;padding:0 16mm;display:flex;justify-content:space-between;font-family:Segoe UI,Arial,sans-serif">
      <span>kare ${version} · ${L.footer}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margin: { top: "18mm", bottom: "20mm", left: "16mm", right: "16mm" },
    outline: true,
    tagged: true,
  });
  console.log(`wrote ${OUT_PDF}`);
} finally {
  await browser.close();
}
