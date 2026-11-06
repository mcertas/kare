/** Uygulamanın sürümü (package.json); Vite derlerken yazar. */
declare const __APP_VERSION__: string;

interface ImportMeta {
  /** Vitest (Node) altında test dosyasının klasörü. */
  dirname: string;
}

/** Salt okunur oynatıcının tek parça kodu (vite.config.ts → playerBundle). */
declare module "virtual:kare-player-bundle" {
  const code: string;
  export default code;
}

/** Vite: dosyanın içeriği dizi olarak (`?raw`). */
declare module "*.css?raw" {
  const text: string;
  export default text;
}
