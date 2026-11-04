import { defineConfig, devices } from "@playwright/test";

// Uçtan uca tarayıcı testleri (e2e/): temel iş akışı Chromium, Firefox ve WebKit'te (Safari'nin
// motoru). Geliştirme sunucusu ayrı bir portta açılır; çalışan `pnpm dev` (5173) etkilenmez.
const PORT = 5174;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1400, height: 900 },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1400, height: 900 } },
    },
    // Playwright'ın Firefox derlemesi geliştirme makinesindeki Windows 10'da açılmıyor (mozglue
    // "yan yana yapılandırma" hatası). Bu yüzden `pnpm test:e2e` Chromium ve WebKit'i çalıştırır;
    // Firefox'u açabilen makinelerde (Windows 11, macOS, Linux) `pnpm test:e2e:all`.
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"], viewport: { width: 1400, height: 900 } },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"], viewport: { width: 1400, height: 900 } },
    },
  ],
  webServer: {
    command: `pnpm --filter @kare/app dev --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
