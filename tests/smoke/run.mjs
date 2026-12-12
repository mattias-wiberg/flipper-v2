import { execFileSync, spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { seedDeal } from "./deal-fixture.mjs";

const require = createRequire(import.meta.url);
const supabase = join(
  dirname(require.resolve("supabase/package.json")),
  "dist",
  "supabase.js",
);
const playwright = join(
  dirname(require.resolve("playwright/package.json")),
  "cli.js",
);
const workdir = await mkdtemp(join(tmpdir(), "flipper-smoke-"));
const projectId = basename(workdir).toLowerCase();
const configDir = join(workdir, "supabase");
const args = process.argv.slice(2);
const golden = args[0] === "--golden";

function supabaseCommand(args, stdio = "inherit") {
  return execFileSync(
    process.execPath,
    [supabase, ...args, "--workdir", workdir],
    {
      encoding: "utf8",
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" },
      stdio,
    },
  );
}

try {
  await mkdir(configDir);
  const config = await readFile(
    new URL("./supabase.toml", import.meta.url),
    "utf8",
  );
  await writeFile(
    join(configDir, "config.toml"),
    `project_id = "${projectId}"\n\n${config}`,
  );
  await cp("supabase/migrations", join(configDir, "migrations"), {
    recursive: true,
  });

  console.log("Starting disposable Supabase and applying migrations...");
  supabaseCommand(
    [
      "start",
      "--exclude",
      "realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor",
    ],
    ["ignore", "ignore", "inherit"],
  );
  const status = JSON.parse(
    supabaseCommand(
      ["status", "--output", "json"],
      ["ignore", "pipe", "inherit"],
    ),
  );
  const {
    API_URL: apiUrl,
    ANON_KEY: anonKey,
    SERVICE_ROLE_KEY: serviceRoleKey,
  } = status;
  if (
    !["http://127.0.0.1:55321", "http://localhost:55321"].includes(apiUrl) ||
    !anonKey ||
    !serviceRoleKey
  ) {
    throw new Error(
      "Supabase did not report the expected local API and test keys.",
    );
  }

  if (!golden) await seedDeal(apiUrl, serviceRoleKey);
  const result = spawnSync(
    process.execPath,
    [
      playwright,
      "test",
      ...(golden
        ? ["--config", "playwright.golden.config.ts", ...args.slice(1)]
        : args),
    ],
    {
      env: {
        ...process.env,
        FLIPPER_SMOKE_SUPABASE_URL: apiUrl,
        FLIPPER_SMOKE_SUPABASE_ANON_KEY: anonKey,
        ...(golden && {
          FLIPPER_GOLDEN_WORKDIR: workdir,
          NEXT_PUBLIC_SUPABASE_URL: apiUrl,
          NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
          SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
        }),
      },
      stdio: "inherit",
    },
  );
  if (result.error) {
    throw result.error;
  }
  process.exitCode = result.status ?? 1;
} finally {
  try {
    supabaseCommand(["stop", "--no-backup", "--project-id", projectId]);
  } finally {
    await rm(workdir, { recursive: true, force: true });
  }
}
