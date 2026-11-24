import { describe, expect, it } from "vitest";
import { isTabletLayout, toggledTabletPreference } from "../src/tablet";

// Tablet düzeni (v2.10): ne zaman açılır.

describe("tablet düzeni", () => {
  it("otomatikte dokunmatik ana girişte açılır; elle açılıp kapanır", () => {
    expect(isTabletLayout("auto", true)).toBe(true);
    expect(isTabletLayout("auto", false)).toBe(false);
    expect(isTabletLayout("on", false)).toBe(true);
    expect(isTabletLayout("off", true)).toBe(false);
  });

  it("menüdeki geçiş şu anki düzenin tersini seçer", () => {
    expect(toggledTabletPreference(true)).toBe("off");
    expect(toggledTabletPreference(false)).toBe("on");
  });
});
