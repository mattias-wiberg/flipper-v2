const { createClient } = require("@supabase/supabase-js");
const { isOwnedAccount } = require("./account.js");

const supabaseOrigin = "https://tetsknwxsintaitiufgx.supabase.co";

function accountConfig(environment = process.env) {
  const domain = environment.PREVIEW_AUTH_EMAIL_DOMAIN;
  const signingKey = environment.PREVIEW_AUTH_SIGNING_KEY;
  const serviceKey = environment.PREVIEW_AUTH_SUPABASE_KEY;
  if (
    !domain ||
    !/^[a-z0-9-]+(?:\.[a-z0-9-]+){2,}$/.test(domain) ||
    !signingKey ||
    !/^[a-f0-9]{64}$/.test(signingKey) ||
    !serviceKey
  ) {
    throw new Error("Missing or invalid Preview Auth account configuration");
  }
  const { auth } = createClient(supabaseOrigin, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: (url, options) =>
        fetch(url, {
          ...options,
          redirect: "error",
          signal: AbortSignal.timeout(15_000),
        }),
    },
  });
  return { domain, key: Buffer.from(signingKey, "hex"), admin: auth.admin };
}

async function cleanupAccounts({ admin, domain, key, email }) {
  const ownership = { domain, key, email };
  const candidates = new Map();
  const perPage = 100;
  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage });
    if (error) throw new Error("Could not look up Preview Auth users");
    for (const user of data.users) {
      if (isOwnedAccount(user, ownership)) candidates.set(user.id, user.email);
    }
    if ((email && candidates.size > 0) || data.users.length < perPage) break;
  }

  let removed = 0;
  let failed = false;
  for (const [id, address] of candidates) {
    const { data, error } = await admin.getUserById(id);
    if (error?.status === 404) continue;
    if (error) {
      failed = true;
      continue;
    }
    if (data.user?.email !== address || !isOwnedAccount(data.user, ownership)) {
      continue;
    }
    const { error: deleteError } = await admin.deleteUser(id);
    if (!deleteError) removed++;
    else if (deleteError.status !== 404) failed = true;
  }
  if (failed)
    throw new Error("Could not clean up every eligible Preview Auth account");
  return removed;
}

if (require.main === module) {
  Promise.resolve()
    .then(() => cleanupAccounts(accountConfig()))
    .then((count) =>
      console.log(`Expired Preview Auth accounts removed: ${count}`),
    )
    .catch(() => {
      console.error("Scheduled Preview Auth cleanup failed");
      process.exitCode = 1;
    });
}

module.exports = { accountConfig, cleanupAccounts, supabaseOrigin };
