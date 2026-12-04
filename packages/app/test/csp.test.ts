import { describe, expect, it } from "vitest";
import tauriConfig from "../../../src-tauri/tauri.conf.json?raw";
import { CONTENT_SECURITY_POLICY, PLAYER_POLICY } from "../csp";

// İçerik güvenlik politikası (v2.21.1).

describe("CSP", () => {
  it("masaüstü uygulaması web sayfasıyla aynı politikayı kullanır", () => {
    const config = JSON.parse(tauriConfig) as { app: { security: { csp: string } } };
    expect(config.app.security.csp).toBe(CONTENT_SECURITY_POLICY);
  });

  it("kod üretmeye ve başka sitelere bağlanmaya izin vermez; yalnızca oynatıcı indirebilir", () => {
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/unsafe-eval|\*/);
    expect(CONTENT_SECURITY_POLICY).toMatch(/script-src 'self';/);
    // Tek dış adres (v2.25): güncelleme bildiriminin sürüm sorgusu; başka https adresi yok.
    const https = CONTENT_SECURITY_POLICY.match(/https:\/\/[^\s;]+/g) ?? [];
    expect(https).toEqual(["https://api.github.com"]);
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/https: /);
    expect(PLAYER_POLICY).toMatch(/connect-src [^;]*https:/);
    expect(PLAYER_POLICY).not.toMatch(/img-src [^;]*https:/);
  });
});
