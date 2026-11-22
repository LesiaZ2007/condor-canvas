import { expect, test } from "@playwright/test";

test("make a board, add a tab, draw, write a note, and find it all after reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New board" }).click();
  await expect(page.getByRole("tab", { name: "Main" })).toBeVisible();

  await page.getByRole("button", { name: "Add tab" }).click();
  await page.getByRole("textbox", { name: "Tab name" }).fill("Aesthetic");
  await page.keyboard.press("Enter");
  await page.getByRole("tab", { name: "Main" }).click();

  // a pen stroke, sent as real pen pointer events
  await page.evaluate(() => {
    const el = document.querySelector(".cc-table")!;
    const fire = (type: string, x: number, y: number) =>
      el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "pen", clientX: x, clientY: y, pressure: 0.6, buttons: type === "pointerup" ? 0 : 1, bubbles: true }));
    fire("pointerdown", 300, 300);
    for (let i = 1; i <= 20; i++) fire("pointermove", 300 + i * 8, 300 + Math.sin(i / 3) * 30);
    fire("pointerup", 460, 300);
  });
  await expect(page.locator(".cc-item--ink path")).toHaveCount(1);

  await page.keyboard.press("t");
  await page.mouse.click(600, 420);
  await page.keyboard.type("crest");
  await page.mouse.click(1000, 650);
  await expect(page.locator(".cc-note", { hasText: "crest" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("tab", { name: "Aesthetic" })).toBeVisible();
  await expect(page.locator(".cc-item--ink path")).toHaveCount(1);
  await expect(page.locator(".cc-note", { hasText: "crest" })).toBeVisible();
});
