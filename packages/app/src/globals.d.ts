/** Uygulamanın sürümü (package.json); Vite derlerken yazar. */
declare const __APP_VERSION__: string;

interface ImportMeta {
  /** Vitest (Node) altında test dosyasının klasörü. */
  dirname: string;
}
