import { run } from "../process.js";
import { checks } from "./local.js";

jest.mock("../process.js", () => ({
  ...jest.requireActual("../process.js"),
  run: jest.fn(),
}));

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

  it.each([
    // Corepack and npm-installed pnpm expose a JavaScript entry point.
    ["a JavaScript entry point", require.resolve("./local.js"), true],
    // Standalone installers expose a native program (stand-in: node itself).
    ["a native program", process.execPath, false],
  ])("starts pnpm from %s", async (_, pnpmPath, viaNode) => {
    jest.mocked(run).mockResolvedValue({ code: 0, stdout: "", stderr: "" });
    process.env = {
      ...env,
      npm_execpath: pnpmPath,
      npm_config_user_agent: "pnpm/10.33.0 npm/? node/v22.0.0 linux x64",
    };

    await install.run();

    const args = ["install", "--frozen-lockfile"];
    expect(run).toHaveBeenCalledWith(
      viaNode ? process.execPath : pnpmPath,
      viaNode ? [pnpmPath, ...args] : args,
      expect.anything(),
    );
  });

  it("names pnpm in its skip note", () => {
    expect(install.skipNote).toContain("pnpm install --frozen-lockfile");
  });
});
