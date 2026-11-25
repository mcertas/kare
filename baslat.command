#!/bin/bash
# kare'yi macOS'ta başlatır: Finder'da çift tıklayınca gerekenleri kurar, derler ve tarayıcıda
# açar. Gereken tek şey Node.js 20 ya da üstü (https://nodejs.org). Terminal penceresi açık
# kaldıkça kare çalışır.
cd "$(dirname "$0")" || exit 1
# Finder'dan açılınca PATH kısa olabilir: Node'un olağan kurulum yerleri.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
URL="http://localhost:4173/"

fail() {
  echo
  echo "$1"
  read -r -p "Press Return to close this window."
  exit 1
}

if ! command -v node >/dev/null 2>&1; then
  open "https://nodejs.org/"
  fail "kare needs Node.js 20 or later. The download page is opening now: install the LTS version, then double-click baslat.command again."
fi
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 20 ]; then
  open "https://nodejs.org/"
  fail "kare needs Node.js 20 or later; this Mac has Node.js $NODE_MAJOR. Install the LTS version, then try again."
fi

# kare zaten çalışıyorsa yalnızca tarayıcıda aç.
if curl -s -o /dev/null "$URL"; then
  echo "kare is already running. Opening it in the browser..."
  [ -z "$KARE_NO_OPEN" ] && open "$URL"
  exit 0
fi

if command -v pnpm >/dev/null 2>&1; then
  PNPM=(pnpm)
else
  PNPM=(npx --yes pnpm@9.15.0)
fi

# Sürüm değişince (ilk açılış ya da güncelleme) bağımlılıklar kurulur ve uygulama derlenir.
if ! node -e "const fs=require('fs');const v=require('./package.json').version;let m='';try{m=fs.readFileSync('packages/app/dist/.kare-version','utf8')}catch{};process.exit(m===v?0:1)"; then
  echo "Preparing kare. The first time this takes a few minutes..."
  "${PNPM[@]}" install --frozen-lockfile ||
    fail "kare could not be prepared. See the messages above; check the internet connection and try again."
  "${PNPM[@]}" --filter @kare/app build ||
    fail "kare could not be prepared. See the messages above and try again."
  node -e "require('fs').writeFileSync('packages/app/dist/.kare-version',require('./package.json').version)"
fi

echo
echo "kare is starting at $URL"
echo "Keep this window open while you use kare. Close it to stop kare."
echo
if [ -n "$KARE_NO_OPEN" ]; then
  exec "${PNPM[@]}" --filter @kare/app preview --port 4173 --strictPort
fi
exec "${PNPM[@]}" --filter @kare/app preview --port 4173 --strictPort --open
