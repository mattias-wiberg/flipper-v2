const { createAddress, isOwnedAccount } = require("./account.js");

const domain = "preview-mail.example.test";
const key = Buffer.alloc(32, 4);
const now = Date.parse("2026-12-12T12:00:00Z");
const minute = 60_000;
const email = createAddress(domain, key, now);
const user = { email, created_at: new Date(now + minute).toISOString() };

it("issues a different lowercase address for every signup attempt", () => {
  expect(createAddress(domain, key, now)).not.toBe(email);
  expect(email).toBe(email.toLowerCase());
  expect(email.split("@")[0].length).toBeLessThanOrEqual(64);
});

it("skips active accounts and recognizes expired accounts after an interruption", () => {
  expect(isOwnedAccount(user, { domain, key, now: now + 59 * minute })).toBe(
    false,
  );
  expect(isOwnedAccount(user, { domain, key, now: now + 60 * minute })).toBe(
    true,
  );
});

it("allows immediate cleanup of the exact address owned by the finished run", () => {
  expect(isOwnedAccount(user, { domain, key, email, now: now + minute })).toBe(
    true,
  );
  const otherEmail = createAddress(domain, key, now);
  expect(
    isOwnedAccount(user, { domain, key, email: otherEmail, now: now + minute }),
  ).toBe(false);
});

it.each([
  { ...user, email: "ordinary@example.test" },
  { ...user, email: `flipper-smoke-old@${domain}` },
  { ...user, email: email.replace(/-[a-f0-9]{24}@/, `-${"0".repeat(24)}@`) },
  { ...user, email: email.replace(domain, "other.example.test") },
  { ...user, created_at: new Date(now - 1).toISOString() },
  { ...user, created_at: new Date(now + 20 * minute).toISOString() },
])("skips unrelated or invalid accounts (%#)", (unrelated) => {
  expect(
    isOwnedAccount(unrelated, { domain, key, now: now + 60 * minute }),
  ).toBe(false);
});
