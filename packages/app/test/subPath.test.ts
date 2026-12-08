import { describe, expect, it } from "vitest";
import manifestText from "../public/manifest.webmanifest?raw";
import swText from "../public/sw.js?raw";
import desktopText from "../src/desktop.ts?raw";
import mainText from "../src/main.tsx?raw";
import topBarText from "../src/components/TopBar.tsx?raw";

// Alt adreste çalışma (v2.26, ADR 0080): GitHub Pages sürümü /kare/ altında. Sitenin kendi
// dosyaları kökten ("/...") çağrılırsa orada 404 olur.

describe("alt adres", () => {
  it("manifest yolları göreli", () => {
    const manifest = JSON.parse(manifestText) as Record<string, unknown>;
    const paths = JSON.stringify(manifest).match(/"(start_url|scope|action|src)":"[^"]*"/g) ?? [];
    expect(paths.length).toBeGreaterThan(4);
    for (const entry of paths) expect(entry).not.toMatch(/:"\//);
  });

  it("kod kendi dosyalarını BASE_URL ile çağırır", () => {
    for (const source of [desktopText, mainText, topBarText]) {
      expect(source).not.toMatch(/["'`]\/(icon|favicon|sw|player|manifest)[\w-]*\./);
    }
    expect(mainText).toContain("import.meta.env.BASE_URL}sw.js");
  });

  it("service worker kök sayfayı kendi kapsamından bulur", () => {
    expect(swText).toContain("self.registration.scope");
    expect(swText).not.toContain('url.pathname === "/"');
  });
});
