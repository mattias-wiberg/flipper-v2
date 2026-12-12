const { approvedPreview } = require("./deployment.js");

const sha = "a".repeat(40);
const environment = {
  GITHUB_REPOSITORY: "mattias-wiberg/flipper-v2",
  GITHUB_REPOSITORY_ID: "123",
  GITHUB_REF: "refs/heads/main",
  GH_TOKEN: "fake",
  PR_NUMBER: "116",
  PR_HEAD_SHA: sha,
  VERCEL_DEPLOYMENT_ID: "dpl_example",
  VERCEL_PROJECT_ID: "prj_example",
  VERCEL_TEAM_ID: "team_example",
  VERCEL_TOKEN: "fake",
  PREVIEW_AUTH_APPROVED_CALLBACK:
    "https://flipper-example.vercel.app/auth/callback",
};
const pr = {
  state: "open",
  base: { ref: "main" },
  head: { sha, repo: { id: 123 } },
};
const deployment = {
  id: "dpl_example",
  projectId: "prj_example",
  readyState: "READY",
  target: null,
  gitSource: { type: "github", repoId: 123, sha },
  url: "flipper-example.vercel.app",
};

function mockMetadata(prBody, deploymentBody) {
  jest
    .spyOn(global, "fetch")
    .mockImplementation(async (url) =>
      Response.json(
        String(url).startsWith("https://api.github.com/")
          ? prBody
          : deploymentBody,
      ),
    );
}

afterEach(() => jest.restoreAllMocks());

it("selects only the ready deployment matching the approved PR commit", async () => {
  mockMetadata(pr, deployment);
  await expect(approvedPreview(environment)).resolves.toEqual({
    origin: "https://flipper-example.vercel.app",
    callback: environment.PREVIEW_AUTH_APPROVED_CALLBACK,
  });
});

it("rejects a PR that advanced after approval", async () => {
  mockMetadata(
    { ...pr, head: { ...pr.head, sha: "b".repeat(40) } },
    deployment,
  );
  await expect(approvedPreview(environment)).rejects.toThrow("do not match");
});

it.each([
  { projectId: "prj_other" },
  { target: "production" },
  { readyState: "BUILDING" },
  { gitSource: { ...deployment.gitSource, sha: "b".repeat(40) } },
])("rejects a deployment outside the approval (%j)", async (changes) => {
  mockMetadata(pr, { ...deployment, ...changes });
  await expect(approvedPreview(environment)).rejects.toThrow("do not match");
});
