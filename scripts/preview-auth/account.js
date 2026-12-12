const { createHmac, randomBytes, timingSafeEqual } = require("node:crypto");

const minute = 60_000;
const signupMinutes = 20;
const lifetimeMinutes = 60;
const addressPattern =
  /^(flipper-smoke-([a-z0-9]{1,6})-[a-f0-9]{16})-([a-f0-9]{24})$/;

function sign(localPart, domain, issuedMinute, key) {
  return createHmac("sha256", key)
    .update(`${localPart}@${domain}:${issuedMinute + lifetimeMinutes}`)
    .digest("hex")
    .slice(0, 24);
}

function createAddress(domain, key, now = Date.now()) {
  const issuedMinute = Math.floor(now / minute);
  const run = randomBytes(8).toString("hex");
  const localPart = `flipper-smoke-${issuedMinute.toString(36)}-${run}`;
  return `${localPart}-${sign(localPart, domain, issuedMinute, key)}@${domain}`;
}

function isOwnedAccount(user, { domain, key, email, now = Date.now() }) {
  if (!user.email || (email && email !== user.email)) return false;
  const [localPart, recipientDomain, extra] = user.email.split("@");
  if (recipientDomain !== domain || extra !== undefined) return false;
  const match = addressPattern.exec(localPart);
  if (!match) return false;

  const [, run, encodedIssuedMinute, signature] = match;
  const issuedMinute = Number.parseInt(encodedIssuedMinute, 36);
  const expected = sign(run, domain, issuedMinute, key);
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected)))
    return false;

  const createdAt = Date.parse(user.created_at);
  if (
    !Number.isFinite(createdAt) ||
    createdAt > now ||
    createdAt < issuedMinute * minute ||
    createdAt >= (issuedMinute + signupMinutes) * minute
  ) {
    return false;
  }
  // The trusted runner supplies its exact address only after closing Chromium.
  return Boolean(email) || now >= (issuedMinute + lifetimeMinutes) * minute;
}

module.exports = { createAddress, isOwnedAccount };
