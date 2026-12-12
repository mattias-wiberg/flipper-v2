const { createAddress } = require("./account.js");
const { cleanupAccounts } = require("./cleanup.js");

it("looks up the exact ID again and deletes only an expired owned account", async () => {
  const domain = "preview-mail.example.test";
  const key = Buffer.alloc(32, 4);
  const now = Date.now();
  const expiredAt = now - 61 * 60_000;
  const expired = {
    id: "supabase-user-id",
    email: createAddress(domain, key, expiredAt),
    created_at: new Date(expiredAt).toISOString(),
  };
  const active = {
    id: "active-id",
    email: createAddress(domain, key, now),
    created_at: new Date(now).toISOString(),
  };
  const changed = {
    ...expired,
    id: "changed-id",
    email: createAddress(domain, key, expiredAt),
  };
  const ordinary = {
    ...expired,
    id: "ordinary-id",
    email: "ordinary@example.test",
  };
  const admin = {
    listUsers: jest.fn().mockResolvedValue({
      data: { users: [expired, active, changed, ordinary] },
    }),
    getUserById: jest.fn(async (id) => ({
      data: {
        user:
          id === expired.id ? expired : { ...changed, email: ordinary.email },
      },
    })),
    deleteUser: jest.fn().mockResolvedValue({ error: null }),
  };

  await expect(cleanupAccounts({ admin, domain, key })).resolves.toBe(1);
  expect(admin.getUserById.mock.calls).toEqual([[expired.id], [changed.id]]);
  expect(admin.deleteUser.mock.calls).toEqual([[expired.id]]);
});
