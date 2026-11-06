import type { KareDocument } from "@kare/core";
import { serializeJson } from "@kare/io";

// Tek dosyalık HTML (v1.13): oynatıcının kodu, stili ve proje tek bir sayfada. İnternet
// bağlantısı ya da sunucu gerekmez; dosya çift tıklanarak açılabilir ya da bir siteye konabilir.

/** JS kodunda sayfayı erken kapatacak `</script` etkisizleştirilir (`<\/` aynı anlama gelir). */
const scriptSafe = (text: string) => text.replace(/<\/(script)/gi, "<\\/$1");

/** JSON'da `<` karakteri `\u003c` olarak yazılır: geçerli JSON, HTML'i bozmaz. */
const jsonSafe = (text: string) => text.replace(/</g, "\\u003c");

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );

/**
 * Oynatıcılı sayfa. `playerCode` oynatıcının tek parça kodu, `playerCss` stili. Proje
 * `#kare-project` JSON betiğinde; oynatıcı açılınca onu okur.
 */
export function buildPlayerHtml(doc: KareDocument, playerCode: string, playerCss: string): string {
  const title = escapeHtml(doc.meta.name.trim() || "Untitled");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="generator" content="kare">
<title>${title}</title>
<style>${playerCss}</style>
</head>
<body>
<main class="player">
<canvas class="player-canvas" aria-label="Animation"></canvas>
<p class="player-message" hidden></p>
<div class="player-controls">
<button type="button" class="player-play" aria-label="Play">▶</button>
<input type="range" class="player-seek" min="0" value="0" aria-label="Frame">
<span class="player-time">0 / 0</span>
</div>
</main>
<script type="application/json" id="kare-project">${jsonSafe(serializeJson(doc))}</script>
<script>${scriptSafe(playerCode)}</script>
</body>
</html>
`;
}
