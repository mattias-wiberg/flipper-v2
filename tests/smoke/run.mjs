import { spawn } from "node:child_process";
import { once } from "node:events";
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
let playwrightChild;
let interruptionCode;

function onSignal(signal) {
  interruptionCode ??= signal === "SIGINT" ? 130 : 143;
  // Windows delivers Ctrl+C to both processes in the console. Forwarding it
  // with child.kill() there would terminate Playwright before its own cleanup.
  if (
    process.platform !== "win32" &&
    playwrightChild &&
    !playwrightChild.killed
  ) {
    playwrightChild.kill("SIGINT");
  }
}

async function supabaseCommand(args, stdio = "inherit") {
  const child = spawn(
    process.execPath,
    [supabase, ...args, "--workdir", workdir],
    {
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" },
      stdio,
    },
  );
  let stdout = "";
  child.stdout?.setEncoding("utf8").on("data", (chunk) => {
    stdout += chunk;
  });
  const [code, signal] = await once(child, "close");
  if (code !== 0) {
    throw new Error(`Supabase ${args[0]} exited with ${signal ?? code}`);
  }
  return stdout;
}

async function run() {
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
  if (interruptionCode) return;

  console.log("Starting disposable Supabase and applying migrations...");
  await supabaseCommand(
    [
      "start",
      "--exclude",
      "realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor",
    ],
    ["ignore", "ignore", "inherit"],
  );
  if (interruptionCode) return;

  const status = JSON.parse(
    await supabaseCommand(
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

  if (!golden && !interruptionCode) await seedDeal(apiUrl, serviceRoleKey);
  if (interruptionCode) return;

  playwrightChild = spawn(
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
  const [code] = await once(playwrightChild, "close");
  playwrightChild = undefined;
  process.exitCode = code ?? 1;
}

process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);
try {
  await run();
} catch (error) {
  if (!interruptionCode) throw error;
} finally {
  try {
    await supabaseCommand(["stop", "--no-backup", "--project-id", projectId]);
  } finally {
    try {
      await rm(workdir, { recursive: true, force: true });
    } finally {
      process.off("SIGINT", onSignal);
      process.off("SIGTERM", onSignal);
      if (interruptionCode) process.exitCode = interruptionCode;
    }
  }
}
