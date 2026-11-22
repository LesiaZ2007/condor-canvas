import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });

/** Sends real touch pointer events to the board (one or two fingers). */
async function fingers(page: Page, paths: [number, number][][]) {
  await page.evaluate((paths) => {
    const el = document.querySelector(".pb-table")!;
    const fire = (type: string, id: number, x: number, y: number) =>
      el.dispatchEvent(new PointerEvent(type, { pointerId: 10 + id, pointerType: "touch", isPrimary: id === 0, clientX: x, clientY: y, pressure: 0.5, buttons: type === "pointerup" ? 0 : 1, bubbles: true }));
    paths.forEach((p, i) => fire("pointerdown", i, p[0][0], p[0][1]));
    const steps = Math.max(...paths.map((p) => p.length));
    for (let s = 1; s < steps; s++) paths.forEach((p, i) => { const q = p[Math.min(s, p.length - 1)]; fire("pointermove", i, q[0], q[1]); });
    paths.forEach((p, i) => { const q = p[p.length - 1]; fire("pointerup", i, q[0], q[1]); });
  }, paths);
}

test("on a phone, fingers can draw, write, select and delete", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New board" }).click();
  await expect(page.locator(".pb-toolbar")).toBeVisible();

  // the toolbar fits on screen (it may scroll sideways, but never pushes the page wider)
  const docW = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(docW).toBeLessThanOrEqual(390);
  // every tool, including the last, is fully on screen
  const last = (await page.locator(".pb-tool").last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(390);

  // one finger draws with the pen
  await fingers(page, [Array.from({ length: 12 }, (_, i) => [80 + i * 15, 300 + Math.sin(i) * 20] as [number, number])]);
  await expect(page.locator(".pb-item--ink path")).toHaveCount(1);

  // on-screen undo / redo
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".pb-item--ink path")).toHaveCount(0);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.locator(".pb-item--ink path")).toHaveCount(1);

  // top-bar panels open fully on screen
  await page.getByRole("button", { name: /^Inbox/ }).click();
  const inbox = (await page.locator(".pb-inbox").boundingBox())!;
  expect(inbox.x).toBeGreaterThanOrEqual(0);
  expect(inbox.x + inbox.width).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: /^Inbox/ }).click();

  // two fingers pinch/pan and draw nothing
  await fingers(page, [[[100, 500], [90, 520], [80, 540]], [[250, 500], [270, 520], [290, 540]]]);
  await expect(page.locator(".pb-item--ink path")).toHaveCount(1);

  // the text tool writes a note
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await fingers(page, [[[120, 620]]]);
  await page.keyboard.type("on my phone");
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await expect(page.locator(".pb-note", { hasText: "on my phone" })).toBeVisible();

  // tap the note to select it, then delete it from the selection bar
  const box = (await page.locator(".pb-item--text").boundingBox())!;
  await fingers(page, [[[box.x + 10, box.y + 8]]]);
  await page.getByRole("button", { name: "Delete selection" }).click();
  await expect(page.locator(".pb-item--text")).toHaveCount(0);

  // a finger on empty board with the select tool moves the board instead of lassoing
  await fingers(page, [[[200, 200], [230, 240], [260, 280]]]);
  await expect(page.locator(".pb-lasso")).toHaveCount(0);
});
