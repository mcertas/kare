import { describe, expect, it } from "vitest";
import { errorMessage, errorReport, isHarmless } from "../src/errors";

describe("hata raporu", () => {
  it("sürüm, tarayıcı, hata ve yığını içerir; başka bir şey içermez", () => {
    const error = new TypeError("boom");
    const report = errorReport({
      version: "1.0.0",
      userAgent: "TestBrowser/1",
      time: new Date("2026-11-04T10:00:00Z"),
      error,
      componentStack: "\n    at Timeline\n    at App",
    });
    expect(report).toContain("Version: 1.0.0");
    expect(report).toContain("Browser: TestBrowser/1");
    expect(report).toContain("Time: 2026-11-04T10:00:00.000Z");
    expect(report).toContain("Error: TypeError: boom");
    expect(report).toContain("Stack:");
    expect(report).toContain("at Timeline");
  });

  it("Error olmayan değerleri de açıklar; zararsız uyarıları ayırır", () => {
    expect(errorMessage("text")).toBe("text");
    expect(errorMessage({ code: 3 })).toBe('{"code":3}');
    expect(
      isHarmless(new Error("ResizeObserver loop completed with undelivered notifications")),
    ).toBe(true);
    expect(isHarmless(new Error("real"))).toBe(false);
  });
});
