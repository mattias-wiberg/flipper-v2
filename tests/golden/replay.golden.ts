import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "playwright/test";
import { summarizeGoldenDeals } from "./deals";
import expectedDeals from "./deals.expected.json";

const execute = promisify(execFile);

test("golden ingestion and deal calculation", async ({ baseURL }) => {
  const {
    FLIPPER_GOLDEN_WORKDIR: workdir,
    NEXT_PUBLIC_SUPABASE_URL: url,
    SUPABASE_SERVICE_ROLE_KEY: key,
  } = process.env;
  if (
    !workdir ||
    !url ||
    !["http://127.0.0.1:55321", "http://localhost:55321"].includes(url) ||
    !key ||
    !baseURL
  ) {
    throw new Error("Start this check with pnpm run test:golden.");
  }
  const token = randomUUID();
  const orderExport = join(workdir, "orders.actual.json");
  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  await test.step("Replay the capture through the ingestion endpoint", async () => {
    const { data: auth, error: authError } =
      await supabase.auth.admin.createUser({
        email: `${token}@example.test`,
        email_confirm: true,
      });
    if (authError || !auth.user) {
      throw new Error("Could not create the disposable golden replay user", {
        cause: authError,
      });
    }
    const { error } = await supabase
      .from("tokens")
      .insert({ token, user_id: auth.user.id });
    if (error) {
      throw new Error("Could not seed the golden ingestion token", {
        cause: error,
      });
    }
    const { stdout } = await execute(
      process.execPath,
      [resolve("mocker/sendOrders.js"), "--app-url", baseURL, "--token", token],
      { cwd: workdir },
    );
    console.log(stdout.trimEnd().split("\n").at(-1));
  });

  await test.step("Compare persisted market orders", async () => {
    const { stdout } = await execute(
      process.execPath,
      [
        resolve("mocker/getOrders.js"),
        "--compare",
        "--token",
        token,
        "--output",
        orderExport,
      ],
      { cwd: workdir },
    );
    console.log(stdout.trimEnd());
  });

  await test.step("Compare the deal result schema and values", async () => {
    const orders = JSON.parse(await readFile(orderExport, "utf8"));
    // Compare the JSON contract, including every serialized field and deal.
    const actual = JSON.parse(JSON.stringify(summarizeGoldenDeals(orders)));
    expect(actual).toEqual(expectedDeals);
  });
});
