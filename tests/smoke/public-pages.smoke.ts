import { expect, test } from "playwright/test";
import { canonicalSiteUrl } from "../../site-url.config.json";

test("the landing page loads", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Dominate the Albion Black Market",
    }),
  ).toBeVisible();
});

test("the sign-in form renders", async ({ page }) => {
  const response = await page.goto("/log-in");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL("/log-in");
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Login" })).toBeVisible();
});

test("signed-out visitors to deals are redirected to sign-in", async ({
  page,
}) => {
  const signInURL = new URL("/log-in", canonicalSiteUrl).href;
  let redirectLocation: string | undefined;

  await page.route("**/authenticated/deals", async (route) => {
    // Capture the real production redirect before the browser follows it.
    const response = await route.fetch({ maxRedirects: 0 });
    const headers = response.headers();
    redirectLocation = headers.location;

    if (redirectLocation !== signInURL) {
      await route.fulfill({ status: 502 });
      return;
    }

    // Keep the redirect on the local server after checking the canonical target.
    await route.fulfill({
      response,
      headers: { ...headers, location: "/log-in" },
    });
  });

  const response = await page.goto("/authenticated/deals");

  expect(redirectLocation).toBe(signInURL);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL("/log-in");
  await expect(page.getByRole("button", { name: "Login" })).toBeVisible();
});
