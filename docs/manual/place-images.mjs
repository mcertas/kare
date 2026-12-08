// Kılavuz sayfalarındaki görüntülerin genişliğini günceller: sayfalar görüntüleri kendileri
// yazar (<img src="../images/x.png" alt="…" width="…">); genişlik, 2x alınan görüntünün CSS
// pikseli kadar olur (GitHub'da da PDF'te de net görünür). Görüntü yeniden alınınca çalıştırılır.
// Çeviriler (docs/guide/<dil>/) de aynı yoldan geçer.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const GUIDE = fileURLToPath(new URL("../guide/", import.meta.url));

/** PNG genişliği (IHDR). */
function pngWidth(file) {
  return readFileSync(file).readUInt32BE(16);
}

function markdownFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "images" ? [] : markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

let changed = 0;
for (const file of markdownFiles(GUIDE)) {
  const text = readFileSync(file, "utf8");
  const next = text.replace(
    /<img src="([^"]+\.png)"([^>]*?) width="\d+">/g,
    (_, src, rest) =>
      `<img src="${src}"${rest} width="${Math.round(pngWidth(join(dirname(file), src)) / 2)}">`,
  );
  if (next !== text) {
    writeFileSync(file, next);
    changed++;
  }
}
if (changed > 0) console.log(`updated image widths in ${changed} guide pages`);
