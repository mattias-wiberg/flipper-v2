// Local release-gate evidence: install, typecheck, tests, and production build.
// npm ci is opt-in because it rewrites node_modules.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { REPO_ROOT, run, runNode } = require("../process.js");

function localBin(...segments) {
  const binary = path.join(REPO_ROOT, "node_modules", ...segments);
  if (!fs.existsSync(binary)) {
    throw new Error(
      `node_modules/${segments.join("/")} is missing; run npm ci first`,
    );
  }
  return binary;
}

async function runNodeScript(segments, args, options) {
  return runNode([localBin(...segments), ...args], options);
}

const install = {
  id: "local.install",
  phase: "local",
  core: true,
  optional: true,
  required: (config) => config.local.install,
  async run() {
    const npmCli = process.env.npm_execpath;
    if (!npmCli || !fs.existsSync(npmCli)) {
      throw new Error(
        "run the gate through `npm run gate:release` so `npm ci` can use the repository's npm",
      );
    }
    const result = await run(process.execPath, [npmCli, "ci"], {
      timeoutMs: 900_000,
    });
    if (result.code !== 0) {
      throw new Error("npm ci failed");
    }
    return "npm ci installed the committed lockfile without errors";
  },
  skipNote:
    "RELEASE_GATE_INSTALL is not set; run the gate on a disposable checkout with RELEASE_GATE_INSTALL=1 to record a clean install, because npm ci rewrites node_modules",
};

const typecheck = {
  id: "local.typecheck",
  phase: "local",
  core: true,
  async run() {
    const result = await runNodeScript(
      ["typescript-native", "bin", "tsc"],
      ["--noEmit"],
    );
    if (result.code !== 0) {
      throw new Error("TypeScript reported errors (npx tsc --noEmit)");
    }
    return "tsc --noEmit passed";
  },
};

function readBaseline() {
  const file = path.join(__dirname, "..", "jest-baseline.json");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

const tests = {
  id: "local.tests",
  phase: "local",
  core: true,
  async run() {
    const outputFile = path.join(
      os.tmpdir(),
      `flipper-gate-jest-${process.pid}.json`,
    );
    const result = await runNodeScript(
      ["jest", "bin", "jest.js"],
      ["--runInBand", "--json", `--outputFile=${outputFile}`],
      { timeoutMs: 900_000 },
    );

    let report;
    try {
      report = JSON.parse(fs.readFileSync(outputFile, "utf8"));
    } catch {
      throw new Error("Jest did not produce a readable result file");
    } finally {
      fs.rmSync(outputFile, { force: true });
    }

    const baseline = readBaseline();
    const known = new Set(baseline.knownFailures ?? []);
    const failing = report.testResults.flatMap((suite) =>
      suite.assertionResults
        .filter((test) => test.status === "failed")
        .map((test) => test.fullName),
    );

    const unexpected = failing.filter((name) => !known.has(name));
    if (unexpected.length > 0) {
      throw new Error(
        `Jest failed ${unexpected.length} test(s) outside the documented baseline: ${unexpected
          .slice(0, 5)
          .join("; ")}`,
      );
    }

    if (result.code !== 0 && unexpected.length === 0 && failing.length === 0) {
      throw new Error("Jest exited non-zero without a recorded failure");
    }

    const baselineNote =
      failing.length > 0
        ? `; ${failing.length} documented baseline failure(s) kept separate: ${failing.join("; ")}`
        : "";
    const staleNote = [...known].some((name) => !failing.includes(name))
      ? "; the documented baseline lists failures that now pass (update jest-baseline.json)"
      : "";

    return `${report.numPassedTests} tests passed in ${report.numTotalTestSuites} suites${baselineNote}${staleNote}`;
  },
};

const build = {
  id: "local.build",
  phase: "local",
  core: true,
  async run(config) {
    // The public Supabase values are read while prerendering the shared layout.
    // They are placeholders only when the operator's environment does not carry
    // the project values; the deployed checks, not the local build, prove the
    // real project. No secret is needed or added here.
    const result = await runNodeScript(
      ["next", "dist", "bin", "next"],
      ["build"],
      {
        timeoutMs: 1_500_000,
        env: {
          ...process.env,
          NEXT_PUBLIC_SITE_URL: config.expectedSiteUrl,
          NEXT_PUBLIC_SUPABASE_URL:
            process.env.NEXT_PUBLIC_SUPABASE_URL ||
            "https://build-placeholder.supabase.co",
          NEXT_PUBLIC_SUPABASE_ANON_KEY:
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "build-placeholder",
          NEXT_TELEMETRY_DISABLED: "1",
        },
      },
    );
    if (result.code !== 0) {
      throw new Error("next build failed");
    }
    return `production build passed with NEXT_PUBLIC_SITE_URL=${config.expectedSiteUrl}`;
  },
};

module.exports = { checks: [install, typecheck, tests, build] };
