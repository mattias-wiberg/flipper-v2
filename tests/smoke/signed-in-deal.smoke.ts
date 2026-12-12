import { expect, test } from "playwright/test";
import { credentials } from "./deal-fixture.mjs";

test("a signed-in user can find the seeded deal", async ({ page }) => {
  await page.goto("/log-in");
  await page.getByLabel("Email", { exact: true }).fill(credentials.email);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  await page.getByRole("button", { name: "Login", exact: true }).click();

  await expect(page).toHaveURL("/authenticated/deals");
  const deal = page
    .getByRole("table")
    .getByRole("row")
    .filter({
      has: page.getByText("Adept's Bag", { exact: true }),
    });
  await expect(deal).toBeVisible();
  await expect(
    deal.getByRole("cell", { name: "Bridgewatch Market", exact: true }),
  ).toBeVisible();
  await expect(
    deal.getByRole("cell", { name: "260", exact: true }),
  ).toBeVisible();
});
