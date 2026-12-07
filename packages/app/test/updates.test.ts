import { describe, expect, it } from "vitest";
import {
  CHECK_INTERVAL_MS,
  betaNumber,
  channelRelease,
  checkDue,
  displayVersion,
  findUpdateOffer,
  isNewer,
  latestRelease,
  parseVersion,
} from "../src/updates";

// Güncelleme bildirimi (v2.25).

describe("sürüm karşılaştırma", () => {
  it("etiketler okunur; sayılar sayı olarak karşılaştırılır", () => {
    expect(parseVersion("v2.24.0")).toEqual([2, 24, 0]);
    expect(parseVersion("2.25.1-beta")).toEqual([2, 25, 1]);
    expect(parseVersion("latest")).toBeNull();
    expect(isNewer("v2.25.0", "2.24.0")).toBe(true);
    expect(isNewer("2.10.0", "2.9.9")).toBe(true);
    expect(isNewer("2.24.0", "2.24.0")).toBe(false);
    expect(isNewer("2.23.5", "2.24.0")).toBe(false);
    expect(isNewer("nonsense", "2.24.0")).toBe(false);
  });

  it("kendiliğinden denetim kapalıyken ya da bir gün dolmadan yapılmaz", () => {
    const now = 1_000_000_000_000;
    expect(checkDue(true, null, now)).toBe(true);
    expect(checkDue(true, now - CHECK_INTERVAL_MS + 1, now)).toBe(false);
    expect(checkDue(true, now - CHECK_INTERVAL_MS, now)).toBe(true);
    expect(checkDue(false, null, now)).toBe(false);
  });
});

describe("en son sürüm", () => {
  it("GitHub yanıtından sürüm ve sayfa; başka bir adres ya da bozuk yanıt kabul edilmez", async () => {
    const answer = (data: unknown) => () => Promise.resolve(data);
    expect(
      await latestRelease(
        answer({
          tag_name: "v2.25.0",
          html_url: "https://github.com/mcertas/kare/releases/tag/v2.25.0",
        }),
      ),
    ).toEqual({ version: "2.25.0", url: "https://github.com/mcertas/kare/releases/tag/v2.25.0" });
    expect(
      await latestRelease(answer({ tag_name: "v2.25.0", html_url: "https://example.com/x" })),
    ).toBeNull();
    expect(await latestRelease(answer({ message: "Not Found" }))).toBeNull();
    expect(await latestRelease(answer(null))).toBeNull();
  });
});

describe("güncelleme kararı (v2.25)", () => {
  const release = {
    version: "2.26.0",
    url: "https://github.com/mcertas/kare/releases/tag/v2.26.0",
  };
  const update = { version: "2.26.0", install: () => Promise.resolve() };

  it("güncelleyici varsa kur; güncelse güncel", async () => {
    const offer = await findUpdateOffer("2.25.0", {
      installable: () => Promise.resolve(update),
      release: () => Promise.reject(new Error("sorulmamalı")),
    });
    expect(offer).toEqual({ kind: "install", update });
    expect(
      await findUpdateOffer("2.25.0", {
        installable: () => Promise.resolve(null),
        release: () => Promise.resolve(release),
      }),
    ).toEqual({ kind: "latest" });
  });

  it("güncelleyici yoksa (deb, rpm) sürüm sayfası; o da yoksa sorulamadı", async () => {
    const missing = () => Promise.reject(new Error("updater yok"));
    expect(
      await findUpdateOffer("2.25.0", {
        installable: missing,
        release: () => Promise.resolve(release),
      }),
    ).toEqual({ kind: "page", release });
    expect(
      await findUpdateOffer("2.26.0", {
        installable: missing,
        release: () => Promise.resolve(release),
      }),
    ).toEqual({ kind: "latest" });
    expect(
      await findUpdateOffer("2.25.0", {
        installable: missing,
        release: () => Promise.reject(new Error("ağ yok")),
      }),
    ).toEqual({ kind: "failed" });
  });
});

describe("beta kanalı (v2.26)", () => {
  it("beta numarası yalnızca rakam; arayüzde 'beta N' olarak gösterilir", () => {
    expect(betaNumber("2.26.0-3")).toBe(3);
    expect(betaNumber("v2.26.0-12")).toBe(12);
    expect(betaNumber("2.26.0")).toBeNull();
    expect(betaNumber("2.26.0-beta")).toBeNull();
    expect(displayVersion("2.26.0-3")).toBe("2.26.0 beta 3");
    expect(displayVersion("v2.26.0")).toBe("2.26.0");
  });

  it("bir sürümün betaları o sürümden eski, kendi aralarında numarayla sıralı", () => {
    expect(isNewer("2.26.0-1", "2.25.1")).toBe(true);
    expect(isNewer("2.26.0-2", "2.26.0-1")).toBe(true);
    expect(isNewer("2.26.0-10", "2.26.0-9")).toBe(true);
    expect(isNewer("2.26.0", "2.26.0-4")).toBe(true);
    expect(isNewer("2.26.0-4", "2.26.0")).toBe(false);
    expect(isNewer("2.26.0-1", "2.26.0-1")).toBe(false);
    expect(isNewer("2.25.1", "2.26.0-1")).toBe(false);
  });

  const item = (tag: string, extra: Record<string, unknown> = {}) => ({
    tag_name: tag,
    html_url: `https://github.com/mcertas/kare/releases/tag/${tag}`,
    prerelease: tag.includes("-"),
    draft: false,
    ...extra,
  });
  const list = (data: unknown) => (url: string) =>
    Promise.resolve(url.includes("/releases?") ? data : item("v2.25.1"));

  it("betalar dahil en yeni sürüm; taslaklar ve yabancı etiketler sayılmaz", async () => {
    const releases = [
      item("v2.26.0-3", { draft: true }),
      item("v2.26.0-2"),
      item("v2.26.0-1"),
      item("v2.25.1"),
      item("v9.0.0-rc1"),
    ];
    expect(await channelRelease("beta", list(releases))).toEqual({
      version: "2.26.0-2",
      url: "https://github.com/mcertas/kare/releases/tag/v2.26.0-2",
    });
    // Betadan sonra yayımlanan kararlı sürüm betadan yenidir.
    expect((await channelRelease("beta", list([item("v2.26.0"), ...releases])))?.version).toBe(
      "2.26.0",
    );
    expect(await channelRelease("beta", list({ message: "rate limited" }))).toBeNull();
  });

  it("kararlı kanal yalnızca GitHub'ın en son kararlı sürümüne bakar", async () => {
    expect((await channelRelease("stable", list([item("v2.26.0-2")])))?.version).toBe("2.25.1");
  });
});
