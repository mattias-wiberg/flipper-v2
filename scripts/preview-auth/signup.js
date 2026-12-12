const { randomBytes } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { chromium } = require("playwright");
const { createAddress } = require("./account.js");
const {
  accountConfig,
  cleanupAccounts,
  supabaseOrigin,
} = require("./cleanup.js");
const {
  validateCallbackRedirect,
  validateVerificationLink,
} = require("./confirmation.js");
const { approvedPreview } = require("./deployment.js");

async function fetchMail(path, apiKey) {
  const response = await fetch(
    `https://api.resend.com/emails/receiving${path}`,
    {
      headers: { Authorization: `Bearer ${apiKey}` },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (response.status === 429 || response.status >= 500) return null;
  if (!response.ok) throw new Error("Resend Receiving request failed");
  return response.json();
}

async function findConfirmation({
  email,
  sentAfter,
  sender,
  apiKey,
  callback,
}) {
  const search = new URLSearchParams({ to: email, start_date: sentAfter });
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const inbox = await fetchMail(`?${search}`, apiKey);
    const match = inbox?.data.find(
      (message) => message.to.includes(email) && message.from === sender,
    );
    if (match) {
      const message = await fetchMail(
        `/${encodeURIComponent(match.id)}`,
        apiKey,
      );
      if (message) {
        const hrefs = (message.html || "").matchAll(
          /\bhref=["']([^"']+)["']/gi,
        );
        for (const [, href] of hrefs) {
          try {
            return validateVerificationLink(
              href.replace(/&(?:amp|#38|#x26);/gi, "&"),
              supabaseOrigin,
              callback,
            );
          } catch {
            // The email also contains links unrelated to signup.
          }
        }
        throw new Error("No confirmation link matched the approved Preview");
      }
    }
    await delay(5_000);
  }
  throw new Error("Timed out waiting for the run's signup email");
}

async function main() {
  let step = "verify the approved deployment";
  try {
    const { origin, callback } = await approvedPreview();
    step = "load the trusted signup configuration";
    const accounts = accountConfig();
    const apiKey = process.env.PREVIEW_AUTH_RESEND_KEY;
    const sender = process.env.PREVIEW_AUTH_EMAIL_FROM;
    const protectionToken = process.env.PREVIEW_AUTH_VERCEL_BYPASS;
    if (!apiKey || !sender) throw new Error("Missing Resend configuration");

    const email = createAddress(accounts.domain, accounts.key);
    const nickname = `Preview signup ${randomBytes(4).toString("hex")}`;
    const password = randomBytes(32).toString("base64url");
    const browserEnvironment = Object.fromEntries(
      ["HOME", "PATH", "TMPDIR", "LANG", "PLAYWRIGHT_BROWSERS_PATH"]
        .filter((name) => process.env[name] !== undefined)
        .map((name) => [name, process.env[name]]),
    );
    step = "start Chromium";
    const browser = await chromium.launch({ env: browserEnvironment });
    let submitted = false;
    try {
      const context = await browser.newContext({ baseURL: origin });
      context.setDefaultTimeout(30_000);
      if (protectionToken) {
        step = "open the protected Preview";
        const response = await context.request.get("/api/health", {
          maxRedirects: 0,
          headers: {
            "x-vercel-protection-bypass": protectionToken,
            "x-vercel-set-bypass-cookie": "true",
          },
        });
        if (
          !response.ok() &&
          ![302, 303, 307, 308].includes(response.status())
        ) {
          throw new Error("Could not establish Preview access");
        }
      }

      step = "submit the signup form";
      const page = await context.newPage();
      await page.goto("/sign-up", { waitUntil: "domcontentloaded" });
      if (page.url() !== `${origin}/sign-up`)
        throw new Error("Signup left the approved Preview");
      await page.getByLabel("Nickname", { exact: true }).fill(nickname);
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page
        .getByLabel("Confirm your password", { exact: true })
        .fill(password);
      const sentAfter = new Date(Date.now() - 60_000).toISOString();
      submitted = true;
      await page.getByRole("button", { name: "Sign up", exact: true }).click();
      await page
        .getByText("Thanks for signing up!", { exact: false })
        .waitFor();

      step = "find and validate the matching confirmation email";
      const link = await findConfirmation({
        email,
        sentAfter,
        sender,
        apiKey,
        callback,
      });
      step = "follow the link through the approved callback";
      const verification = await context.request.get(link, { maxRedirects: 0 });
      if (![302, 303, 307].includes(verification.status())) {
        throw new Error("Supabase did not redirect the confirmation request");
      }
      const redirect = validateCallbackRedirect(
        verification.headers().location,
        callback,
      );
      const callbackResponse = await context.request.get(redirect, {
        maxRedirects: 0,
      });
      const deals = `${origin}/authenticated/deals`;
      if (
        ![302, 303, 307].includes(callbackResponse.status()) ||
        callbackResponse.headers().location !== deals
      ) {
        throw new Error(
          "The callback did not redirect to the Preview deals page",
        );
      }

      step = "verify the signed-in deals page";
      await page.goto(deals, { waitUntil: "domcontentloaded" });
      if (page.url() !== deals)
        throw new Error("The signed-in browser left the deals page");
      await page
        .getByRole("heading", { name: `Welcome back, ${nickname}` })
        .waitFor();
    } finally {
      await browser.close();
      if (submitted) {
        const removed = await cleanupAccounts({ ...accounts, email }).catch(
          () => null,
        );
        if (removed !== 1) {
          console.error(
            "Immediate Preview account cleanup could not be confirmed",
          );
          process.exitCode = 1;
        }
      }
    }
    console.log(
      "Signup and email confirmation reached the approved Preview deals page",
    );
  } catch {
    // Playwright and HTTP errors can carry test passwords, verification URLs, or cookies.
    console.error(`Preview Auth could not ${step}`);
    process.exitCode = 1;
  }
}

void main();
