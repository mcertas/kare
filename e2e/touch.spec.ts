import { expect, test, type CDPSession, type Page } from "@playwright/test";

// Dokunma hareketleri (v2.10): Chrome'un geliştirici protokolüyle çok parmaklı dokunuşlar.

test.use({ hasTouch: true });

interface Finger {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

async function setup(page: Page, browserName: string) {
  test.skip(browserName !== "chromium", "Touch events are sent through Chrome's DevTools protocol");
  await page.addInitScript(() => {
    localStorage.setItem("kare.tourSeen", "true");
    // Hareketler masaüstü düzeninde sınanır; tablet düzeninin kendi testi var (tablet.spec.ts).
    localStorage.setItem("kare.tabletLayout", JSON.stringify("off"));
  });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();
  const box = await page.getByLabel("Drawing canvas").boundingBox();
  if (!box) throw new Error("no canvas");
  const cdp = await page.context().newCDPSession(page);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  return { cdp, cx, cy };
}

const touch = (
  cdp: CDPSession,
  type: "touchStart" | "touchMove" | "touchEnd",
  fingers: readonly Finger[],
) =>
  cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: fingers.map((f) => ({ id: f.id, x: f.x, y: f.y })),
  });

/** Parmaklar aynı anda konur ve hemen kalkar (dokunuş). */
async function tap(cdp: CDPSession, fingers: readonly Finger[]) {
  await touch(cdp, "touchStart", fingers);
  await touch(cdp, "touchEnd", []);
}

test("one finger draws; two fingers tap to undo, three to redo", async ({ page, browserName }) => {
  const { cdp, cx, cy } = await setup(page, browserName);
  await page.getByRole("button", { name: "Pencil" }).click();
  const undo = page.getByRole("button", { name: "Undo" });

  const path = Array.from({ length: 12 }, (_, i) => ({ id: 1, x: cx - 120 + i * 20, y: cy }));
  // Sayfa yeni açıldı: dokunuşlar dinlenmeye başlayana dek ilk çizgi boşa gidebilir.
  await expect(async () => {
    await touch(cdp, "touchStart", [path[0] as Finger]);
    for (const p of path.slice(1)) await touch(cdp, "touchMove", [p]);
    await touch(cdp, "touchEnd", []);
    await expect(undo).toHaveAttribute("title", /Add shape/, { timeout: 1500 });
  }).toPass();

  await tap(cdp, [
    { id: 2, x: cx - 50, y: cy + 100 },
    { id: 3, x: cx + 50, y: cy + 100 },
  ]);
  await expect(undo).toBeDisabled();

  await tap(cdp, [
    { id: 4, x: cx - 60, y: cy + 100 },
    { id: 5, x: cx, y: cy + 100 },
    { id: 6, x: cx + 60, y: cy + 100 },
  ]);
  await expect.poll(() => undo.getAttribute("title")).toContain("Add shape");
});

test("two fingers pinch to zoom without drawing", async ({ page, browserName }) => {
  const { cdp, cx, cy } = await setup(page, browserName);
  await page.getByRole("button", { name: "Pencil" }).click();
  const zoom = page.locator(".canvas-zoom");
  const before = Number.parseInt((await zoom.textContent()) ?? "0", 10);

  // Parmaklar 100 pikselden 300 piksele açılır: 3 kat yakınlaşma.
  for (let i = 0; i <= 10; i++) {
    const half = 50 + i * 10;
    await touch(cdp, i === 0 ? "touchStart" : "touchMove", [
      { id: 1, x: cx - half, y: cy },
      { id: 2, x: cx + half, y: cy },
    ]);
  }
  await touch(cdp, "touchEnd", []);

  const after = Number.parseInt((await zoom.textContent()) ?? "0", 10);
  expect(after).toBeGreaterThan(before * 2.5);
  expect(after).toBeLessThan(before * 3.5);
  // İlk parmağın başlattığı çizim ikinci parmak değince iptal edildi.
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});
