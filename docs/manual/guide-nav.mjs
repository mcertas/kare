// Kılavuzun içindekilerini docs/guide/contents.json'dan üretir ve denetler:
// - README.md'de <!-- contents --> … <!-- /contents --> arası: bölümler ve sayfaları,
// - her sayfanın sonunda <!-- nav --> … <!-- /nav --> arası: önceki / içindekiler / sonraki,
// - listede olmayan sayfa, kırık sayfa bağlantısı ve eksik görüntü hatadır.
//
//   node docs/manual/guide-nav.mjs           → dosyaları günceller
//   node docs/manual/guide-nav.mjs --check   → yalnızca denetler (değişecek dosya varsa hata)
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

const GUIDE = fileURLToPath(new URL("../guide/", import.meta.url));
const check = process.argv.includes("--check");

export function readContents() {
  return JSON.parse(readFileSync(`${GUIDE}contents.json`, "utf8"));
}

/** Sayfanın başlığı: ilk "# " satırı. */
export function pageTitle(file) {
  const line = readFileSync(`${GUIDE}${file}`, "utf8")
    .split("\n")
    .find((l) => l.startsWith("# "));
  if (!line) throw new Error(`${file}: no "# " title`);
  return line.slice(2).trim();
}

/** `from` sayfasından `to` sayfasına göreli bağlantı (ikisi de docs/guide altında). */
function link(from, to) {
  return posix.relative(posix.dirname(from), to) || posix.basename(to);
}

function replaceBlock(text, tag, body) {
  const start = `<!-- ${tag} -->`;
  const end = `<!-- /${tag} -->`;
  // Boş satırlar Prettier'ın biçimiyle aynı olsun.
  const block = `${start}\n\n${body}\n\n${end}`;
  const i = text.indexOf(start);
  const j = text.indexOf(end);
  if (i >= 0 && j > i) return text.slice(0, i) + block + text.slice(j + end.length);
  return `${text.trimEnd()}\n\n${block}\n`;
}

function allMarkdown(dir = GUIDE) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "images") out.push(...allMarkdown(path));
    } else if (entry.name.endsWith(".md")) {
      out.push(relative(GUIDE, path).replace(/\\/g, "/"));
    }
  }
  return out;
}

function main() {
  const { sections } = readContents();
  const pages = sections.flatMap((s) => s.pages);
  const titles = new Map(pages.map((p) => [p, pageTitle(p)]));
  const errors = [];
  const changed = [];

  const write = (file, next) => {
    const path = `${GUIDE}${file}`;
    if (readFileSync(path, "utf8") === next) return;
    changed.push(file);
    if (!check) writeFileSync(path, next);
  };

  // README: içindekiler.
  const contents = sections
    .map((s) => {
      const items = s.pages.map((p) => `- [${titles.get(p)}](${p})`).join("\n");
      return `### ${s.title}\n\n${s.summary}\n\n${items}`;
    })
    .join("\n\n");
  write("README.md", replaceBlock(readFileSync(`${GUIDE}README.md`, "utf8"), "contents", contents));

  // Sayfa sonları: önceki / içindekiler / sonraki.
  pages.forEach((page, i) => {
    const prev = pages[i - 1];
    const next = pages[i + 1];
    const parts = [
      prev ? `[← ${titles.get(prev)}](${link(page, prev)})` : null,
      `[Contents](${link(page, "README.md")})`,
      next ? `[${titles.get(next)} →](${link(page, next)})` : null,
    ].filter(Boolean);
    const body = `---\n\n${parts.join(" · ")}`;
    write(page, replaceBlock(readFileSync(`${GUIDE}${page}`, "utf8"), "nav", body));
  });

  // Denetim: listede olmayan sayfalar, kırık bağlantılar, eksik görüntüler.
  const listed = new Set(["README.md", ...pages]);
  for (const file of allMarkdown()) {
    if (!listed.has(file)) errors.push(`${file}: not in contents.json`);
    const text = readFileSync(`${GUIDE}${file}`, "utf8");
    const base = dirname(`${GUIDE}${file}`);
    for (const [, href] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:|^#/i.test(href)) continue;
      const target = href.split("#")[0];
      if (!existsSync(join(base, decodeURIComponent(target))))
        errors.push(`${file}: broken link ${href}`);
    }
    for (const [, src] of text.matchAll(/<img src="([^"]+)"/g)) {
      if (!existsSync(join(base, src))) errors.push(`${file}: missing image ${src}`);
    }
  }
  for (const page of pages) {
    if (!existsSync(`${GUIDE}${page}`)) errors.push(`contents.json: missing page ${page}`);
  }

  if (check && changed.length > 0) {
    errors.push(`Out of date (run node docs/manual/guide-nav.mjs): ${changed.join(", ")}`);
  }
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  if (!check && changed.length > 0) console.log(`updated ${changed.length} guide pages`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
