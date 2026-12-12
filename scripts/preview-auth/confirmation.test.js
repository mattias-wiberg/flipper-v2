const {
  validateCallbackRedirect,
  validateVerificationLink,
} = require("./confirmation.js");

const project = "https://local-test.supabase.co";
const callback = "https://flipper-example.vercel.app/auth/callback";
function verificationLink(redirect = callback) {
  return `${project}/auth/v1/verify?${new URLSearchParams({
    type: "signup",
    token: "fake-token",
    redirect_to: redirect,
  })}`;
}

it("allows the exact project, signup action, and opted-in Preview callback", () => {
  expect(validateVerificationLink(verificationLink(), project, callback)).toBe(
    verificationLink(),
  );
  expect(validateCallbackRedirect(`${callback}?code=fake-code`, callback)).toBe(
    `${callback}?code=fake-code`,
  );
});

it.each([
  verificationLink("https://flipper.mattiaswiberg.com/auth/callback"),
  verificationLink(`${callback}?redirect_to=/authenticated/deals`),
  verificationLink().replace("local-test.supabase.co", "other.supabase.co"),
  verificationLink().replace("type=signup", "type=recovery"),
  `${verificationLink()}&redirect_to=${encodeURIComponent(callback)}`,
])("rejects a mismatched or ambiguous verification link (%#)", (href) => {
  expect(() => validateVerificationLink(href, project, callback)).toThrow();
});

it("rejects a live redirect that differs from the accepted email callback", () => {
  expect(() =>
    validateCallbackRedirect(
      "https://flipper.mattiaswiberg.com/auth/callback?code=fake-code",
      callback,
    ),
  ).toThrow();
});
