async function fetchJson(url, token) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Deployment metadata lookup failed");
  return response.json();
}

async function approvedPreview(environment = process.env) {
  const {
    GITHUB_REPOSITORY: repository,
    GITHUB_REPOSITORY_ID: repositoryId,
    GITHUB_REF: ref,
    GH_TOKEN: githubToken,
    PR_NUMBER: number,
    PR_HEAD_SHA: sha,
    VERCEL_DEPLOYMENT_ID: deploymentId,
    VERCEL_PROJECT_ID: projectId,
    VERCEL_TEAM_ID: teamId,
    VERCEL_TOKEN: vercelToken,
    PREVIEW_AUTH_APPROVED_CALLBACK: approvedCallback,
  } = environment;
  if (
    ref !== "refs/heads/main" ||
    repository !== "mattias-wiberg/flipper-v2" ||
    !repositoryId ||
    !githubToken ||
    !/^[1-9][0-9]*$/.test(number || "") ||
    !/^[a-f0-9]{40}$/.test(sha || "") ||
    !/^dpl_[a-zA-Z0-9]+$/.test(deploymentId || "") ||
    !projectId ||
    !teamId ||
    !vercelToken ||
    !approvedCallback
  ) {
    throw new Error(
      "The workflow requires the exact maintainer-approved PR and deployment",
    );
  }
  const endpoint = new URL(
    `https://api.vercel.com/v13/deployments/${deploymentId}`,
  );
  endpoint.search = new URLSearchParams({ teamId, withGitRepoInfo: "true" });
  const [pr, deployment] = await Promise.all([
    fetchJson(
      `https://api.github.com/repos/${repository}/pulls/${number}`,
      githubToken,
    ),
    fetchJson(endpoint, vercelToken),
  ]);
  if (
    pr.state !== "open" ||
    pr.base?.ref !== "main" ||
    pr.head?.sha !== sha ||
    String(pr.head.repo?.id) !== repositoryId ||
    deployment.id !== deploymentId ||
    deployment.projectId !== projectId ||
    deployment.readyState !== "READY" ||
    deployment.target !== null ||
    deployment.gitSource?.type !== "github" ||
    String(deployment.gitSource.repoId) !== repositoryId ||
    deployment.gitSource.sha !== sha ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(
      deployment.url || "",
    )
  ) {
    throw new Error(
      "The open PR head and ready Preview do not match the approval",
    );
  }

  const origin = `https://${deployment.url}`;
  const callback = `${origin}/auth/callback`;
  if (approvedCallback !== callback) {
    throw new Error(
      "The verified Preview callback differs from the approved callback",
    );
  }
  return { origin, callback };
}

module.exports = { approvedPreview };
