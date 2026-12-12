import { expect, test } from "playwright/test";

test("temporary CI trace upload verification", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(418);
});
