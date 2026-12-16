import { checks } from "./local.js";

const install = checks.find(
  (check) => check.id === "local.install",
) as unknown as {
  run(): Promise<string>;
  skipNote: string;
};

describe("local.install", () => {
  const env = process.env;

  afterEach(() => {
    process.env = env;
  });

  it("refuses to install when the gate was not started through pnpm", async () => {
    process.env = {
      ...env,
      npm_execpath: __filename,
      npm_config_user_agent: "npm/11.0.0 node/v22.0.0 linux x64",
    };

    await expect(install.run()).rejects.toThrow(
      "run the gate through `pnpm run gate:release`",
    );
  });

  it("names pnpm in its skip note", () => {
    expect(install.skipNote).toContain("pnpm install --frozen-lockfile");
  });
});
