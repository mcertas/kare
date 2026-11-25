// baslat.bat ve baslat.command için yardımcı: derlemenin güncel olup olmadığını söyler.
//   node scripts/launcher.mjs check  → derleme güncelse 0, kurulum + derleme gerekiyorsa 1
//   node scripts/launcher.mjs mark   → derlemeden sonra işareti yazar
// İşaret (packages/app/dist/.kare-build.json) derlenen kaynakların en son değişme zamanını ve
// kilit dosyasının zamanını tutar; kaynak değişince (güncelleme, düzenleme) yeniden derlenir.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const marker = path.join(root, "packages", "app", "dist", ".kare-build.json");
const SKIP = new Set(["node_modules", "dist", "dist-standalone", "test", ".turbo"]);

/** Klasördeki (alt klasörler dahil) dosyaların en son değişme zamanı. */
function latest(dir) {
  let newest = 0;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    newest = Math.max(newest, entry.isDirectory() ? latest(full) : mtime(full));
  }
  return newest;
}

function mtime(file) {
  try {
    return Math.floor(fs.statSync(file).mtimeMs);
  } catch {
    return 0;
  }
}

function fingerprint() {
  return {
    sources: Math.max(latest(path.join(root, "packages")), mtime(path.join(root, "package.json"))),
    lock: mtime(path.join(root, "pnpm-lock.yaml")),
  };
}

const command = process.argv[2];
if (command === "mark") {
  fs.writeFileSync(marker, JSON.stringify(fingerprint()));
} else if (command === "check") {
  let saved = null;
  try {
    saved = JSON.parse(fs.readFileSync(marker, "utf8"));
  } catch {
    process.exit(1);
  }
  const now = fingerprint();
  const fresh =
    fs.existsSync(path.join(root, "node_modules")) &&
    saved.sources === now.sources &&
    saved.lock === now.lock;
  process.exit(fresh ? 0 : 1);
} else {
  console.error("usage: node scripts/launcher.mjs check|mark");
  process.exit(2);
}
