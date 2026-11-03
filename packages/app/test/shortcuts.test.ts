import { describe, expect, it } from "vitest";
import { eventToShortcut, normalizeShortcut, type KeyInput } from "../src/actions/shortcuts";

const key = (input: Partial<KeyInput> & Pick<KeyInput, "key" | "code">): KeyInput => ({
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...input,
});

describe("eventToShortcut", () => {
  it("değiştiricileri sabit sırayla yazar", () => {
    expect(eventToShortcut(key({ key: "S", code: "KeyS", ctrlKey: true, shiftKey: true }))).toBe(
      "Ctrl+Shift+S",
    );
    expect(eventToShortcut(key({ key: "z", code: "KeyZ", metaKey: true }))).toBe("Ctrl+Z");
  });

  it("harf ve rakamları fiziksel tuştan alır (klavye düzeninden bağımsız)", () => {
    expect(eventToShortcut(key({ key: "!", code: "Digit1", shiftKey: true }))).toBe("Shift+1");
    expect(eventToShortcut(key({ key: "ı", code: "KeyI" }))).toBe("I");
  });

  it("boşluk ve noktalama adları", () => {
    expect(eventToShortcut(key({ key: " ", code: "Space", ctrlKey: true }))).toBe("Ctrl+Space");
    expect(eventToShortcut(key({ key: ",", code: "Comma" }))).toBe(",");
    expect(eventToShortcut(key({ key: "Delete", code: "Delete" }))).toBe("Delete");
  });

  it("yalnızca değiştirici tuşa basılınca kısayol yoktur", () => {
    expect(eventToShortcut(key({ key: "Control", code: "ControlLeft", ctrlKey: true }))).toBeNull();
  });
});

describe("normalizeShortcut", () => {
  it("yazılışı standartlaştırır", () => {
    expect(normalizeShortcut("shift + ctrl + s")).toBe("Ctrl+Shift+S");
    expect(normalizeShortcut("cmd+k")).toBe("Ctrl+K");
    expect(normalizeShortcut("Space")).toBe("Space");
  });
});
