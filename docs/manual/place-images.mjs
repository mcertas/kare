// Ekran görüntülerini kılavuz sayfalarına yerleştirir (yeniden çalıştırılırsa yerindekilerin
// yalnızca genişliğini günceller). Her görüntü verilen başlığın altındaki ilk paragraftan sonra gelir
// (paragraf bir listeyi tanıtıyorsa başlığın hemen altına).
// Genişlik, 2x alınan görüntünün CSS pikseli kadardır: GitHub'da da PDF'te de net görünür.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const GUIDE = fileURLToPath(new URL("../guide/", import.meta.url));

/** [sayfa, başlık, görüntü, açıklama] */
const PLACES = [
  [
    "README.md",
    "# kare user guide",
    "overview",
    "The kare window with the Waving Arm example open",
  ],
  ["README.md", "## Your first animation in 5 minutes", "tour", "The welcome tour"],
  ["interface.md", "## Top bar", "menu-file", "The File menu"],
  ["interface.md", "## Toolbar", "toolbar", "The toolbar"],
  [
    "interface.md",
    "## Layer menu and floating panels",
    "floating-panel",
    "The Blend & Effects panel, opened from the Layer menu",
  ],
  ["interface.md", "## Options bar", "options-bar", "The options bar with the Select tool"],
  ["interface.md", "## Side panel", "side-panel", "The side panel"],
  [
    "interface.md",
    "## Timeline",
    "timeline-keys",
    "The timeline with the keys of the Bouncing Ball example",
  ],
  ["interface.md", "## Command palette", "command-palette", "The command palette"],
  ["interface.md", "## Keyboard shortcuts", "shortcuts", "The Keyboard Shortcuts window"],
  [
    "drawing.md",
    "## Selecting and moving",
    "drawing-select",
    "A rectangle and an ellipse with all points selected",
  ],
  ["drawing.md", "## Brushes", "brush-dialog", "Brush settings"],
  ["layers.md", "## Adding and deleting layers", "layers-add", "The menu of more layer types"],
  [
    "layers.md",
    "## Moving, scaling and rotating a layer",
    "transform-layer",
    "The Transform Layer tool",
  ],
  ["animation.md", "## The curve editor", "curves", "The Curves view of the timeline"],
  ["animation.md", "## Scenes", "scenes", "The Scenes menu"],
  ["animation.md", "## Onion skin", "onion-skin", "Onion skin shows the frames before and after"],
  ["animation.md", "## Camera", "camera", "The Camera Pan example"],
  ["bones.md", "## Pose and animate bones", "bones", "Posing the arm with Manipulate Bones"],
  [
    "bones.md",
    "### Points follow bones (rigid)",
    "bind-bar",
    "Points selected with Lasso, ready to bind to the Hand bone",
  ],
  [
    "actions.md",
    "## Use the dial",
    "actions",
    "The Head Turn example: the Actions panel and the dial",
  ],
  ["warp.md", "## Bend with the Warp Mesh tool (G)", "warp", "The warp mesh around a face"],
  ["files-and-export.md", "## Import PSD", "psd-import", "The Import PSD window"],
  [
    "files-and-export.md",
    "### Rig a character with layer tags",
    "psd-rig",
    "A tagged PSD imported as a bone layer with two bones in the arm",
  ],
  ["files-and-export.md", "## Export", "export", "The Export window"],
];

/** PNG genişliği (IHDR). */
function pngWidth(file) {
  return readFileSync(file).readUInt32BE(16);
}

const pages = new Map();
for (const [page, heading, image, alt] of PLACES) {
  const lines = pages.get(page) ?? readFileSync(`${GUIDE}${page}`, "utf8").split("\n");
  pages.set(page, lines);
  const src = `images/${image}.png`;
  const tag = () =>
    `<img src="${src}" alt="${alt}" width="${Math.round(pngWidth(`${GUIDE}${src}`) / 2)}">`;
  // Zaten yerindeyse yalnızca genişliği (görüntü yeniden alındıysa) güncellenir.
  const existing = lines.findIndex((l) => l.includes(`src="${src}"`));
  if (existing >= 0) {
    lines[existing] = tag();
    continue;
  }
  const at = lines.indexOf(heading);
  if (at < 0) throw new Error(`${page}: heading not found: ${heading}`);
  // Başlıktan sonraki ilk paragrafın sonu (boş satır ya da sonraki başlık).
  let i = at + 1;
  while (i < lines.length && lines[i].trim() === "") i++;
  const start = i;
  while (i < lines.length && lines[i].trim() !== "" && !lines[i].startsWith("#")) i++;
  // Paragraf ":" ile bitiyorsa ardından liste gelir; görüntü paragrafın önüne konur.
  if (lines[i - 1]?.trimEnd().endsWith(":")) i = start - 1;
  lines.splice(i, 0, "", tag());
}
for (const [page, lines] of pages) writeFileSync(`${GUIDE}${page}`, lines.join("\n"));

// Çeviriler (docs/guide/<dil>/) görüntüleri elle yerleştirir; yalnızca genişlikleri güncellenir.
// Şimdilik çeviri yok (ADR 0078).
const TRANSLATIONS = [];
for (const dir of TRANSLATIONS) {
  for (const name of readdirSync(`${GUIDE}${dir}`).filter((n) => n.endsWith(".md"))) {
    const file = `${GUIDE}${dir}${name}`;
    const text = readFileSync(file, "utf8");
    const next = text.replace(
      /<img src="\.\.\/images\/([\w-]+)\.png"([^>]*?) width="\d+">/g,
      (_, image, rest) =>
        `<img src="../images/${image}.png"${rest} width="${Math.round(pngWidth(`${GUIDE}images/${image}.png`) / 2)}">`,
    );
    if (next !== text) writeFileSync(file, next);
  }
}
