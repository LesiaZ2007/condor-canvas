import { expect, test } from "@playwright/test";

/*
 * Replays what a Galaxy tablet's Chrome sends for the S Pen side button (measured with /pen-check):
 * no pointerdown, only pen pointermoves with buttons=1 and pressure 0, and taps as bare context menus.
 */
test("S Pen side button on a Galaxy tablet: sweeping erases, a double tap undoes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New board" }).click();
  await expect(page.getByRole("tab", { name: "Main" })).toBeVisible({ timeout: 15000 });

  await page.evaluate(() => {
    const el = document.querySelector(".cc-table")!;
    const fire = (type: string, x: number, y: number) =>
      el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "pen", clientX: x, clientY: y, pressure: 0.6, buttons: type === "pointerup" ? 0 : 1, bubbles: true }));
    fire("pointerdown", 300, 300);
    for (let i = 1; i <= 20; i++) fire("pointermove", 300 + i * 8, 300);
    fire("pointerup", 460, 300);
  });
  await expect(page.locator(".cc-item--ink path")).toHaveCount(1);

  // the side button held: hover-style moves with a button flag, sweeping down across the stroke
  await page.evaluate(() => {
    const el = document.querySelector(".cc-table")!;
    const move = (x: number, y: number, buttons: number) =>
      el.dispatchEvent(new PointerEvent("pointermove", { pointerId: 7, pointerType: "pen", clientX: x, clientY: y, pressure: 0, buttons, bubbles: true }));
    move(380, 200, 0);
    for (let y = 200; y <= 400; y += 10) move(380, y, 1);
    move(380, 400, 0);
  });
  await expect(page.locator(".cc-item--ink path")).toHaveCount(0);

  // two taps with the button held: two context menus, no menu opens, the erase is undone
  await page.evaluate(() => {
    const el = document.querySelector(".cc-table")!;
    const move = (buttons: number) =>
      el.dispatchEvent(new PointerEvent("pointermove", { pointerId: 7, pointerType: "pen", clientX: 600, clientY: 500, pressure: 0, buttons, bubbles: true }));
    move(1);
    el.dispatchEvent(new MouseEvent("contextmenu", { clientX: 600, clientY: 500, button: -1 as never, bubbles: true, cancelable: true }));
    el.dispatchEvent(new MouseEvent("contextmenu", { clientX: 600, clientY: 500, button: -1 as never, bubbles: true, cancelable: true }));
    move(0);
  });
  await expect(page.locator(".cc-item--ink path")).toHaveCount(1);
  await expect(page.getByRole("menu")).toHaveCount(0);
});
