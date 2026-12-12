import {
  AUTHENTICATED_REDIRECT,
  PASSWORD_RESET_REDIRECT,
  forgotPasswordSchema,
  getRequestOrigin,
  getSafeRedirectUrl,
  getSafeRedirectPath,
  passwordUpdateSchema,
  signInSchema,
  signUpSchema,
} from "./auth";
import { CANONICAL_SITE_URL, LOCAL_SITE_URL } from "@/lib/site-url";

describe("auth boundaries", () => {
  const origin = "https://flipper.example";

  it("only allows same-origin absolute paths for auth redirects", () => {
    expect(getSafeRedirectPath("/authenticated/reset-password", origin)).toBe(
      "/authenticated/reset-password",
    );
    expect(getSafeRedirectPath("https://attacker.example/steal", origin)).toBe(
      AUTHENTICATED_REDIRECT,
    );
    expect(getSafeRedirectPath("//attacker.example/steal", origin)).toBe(
      AUTHENTICATED_REDIRECT,
    );
    expect(getSafeRedirectPath("authenticated/reset-password", origin)).toBe(
      AUTHENTICATED_REDIRECT,
    );
  });

  it("builds a same-origin callback URL and preserves safe query data", () => {
    expect(
      getSafeRedirectUrl(
        "/authenticated/reset-password?source=email#password",
        origin,
      ).toString(),
    ).toBe(
      "https://flipper.example/authenticated/reset-password?source=email#password",
    );
    expect(
      getSafeRedirectUrl("https://attacker.example/steal", origin).toString(),
    ).toBe("https://flipper.example/authenticated/deals");
  });

  it("uses the request origin before deployment fallbacks", () => {
    const headers = new Headers({
      origin: "https://flipper.example/some-page",
      host: "ignored.example",
    });

    expect(getRequestOrigin(headers)).toBe(origin);
  });

  it("uses the canonical origin in production instead of forwarded headers", () => {
    expect(
      getRequestOrigin(
        new Headers({
          origin: "https://attacker.example",
          host: "attacker.example",
          "x-forwarded-host": "attacker.example",
          "x-forwarded-proto": "http",
        }),
        {
          NODE_ENV: "production",
          NEXT_PUBLIC_SITE_URL: CANONICAL_SITE_URL,
        },
      ),
    ).toBe(CANONICAL_SITE_URL);
  });

  it("rejects invalid credentials at the server validation seam", () => {
    expect(
      signInSchema.safeParse({ email: "not-an-email", password: "secret" })
        .success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({
        email: "user@example.com",
        password: "secret",
        confirmPassword: "different",
      }).success,
    ).toBe(false);
    expect(
      forgotPasswordSchema.safeParse({ email: "not-an-email" }).success,
    ).toBe(false);
    expect(
      passwordUpdateSchema.safeParse({
        password: "secret",
        confirmPassword: "different",
      }).success,
    ).toBe(false);
  });
});

describe("password recovery redirect_to handling at the configured public origin", () => {
  const origin = CANONICAL_SITE_URL;

  it("keeps the recovery redirect_to on the configured public origin", () => {
    expect(getSafeRedirectPath(PASSWORD_RESET_REDIRECT, origin)).toBe(
      "/authenticated/reset-password",
    );
    expect(getSafeRedirectUrl(PASSWORD_RESET_REDIRECT, origin).toString()).toBe(
      "https://flipper.mattiaswiberg.com/authenticated/reset-password",
    );
  });

  it("falls back to deal discovery when redirect_to is missing or escapes", () => {
    for (const target of [
      undefined,
      null,
      "",
      "https://attacker.example/steal",
      "https://flipper.mattiaswiberg.com.evil.example/steal",
      "https://attacker.example/steal?next=https://flipper.mattiaswiberg.com",
      "http://flipper.mattiaswiberg.com/steal",
      "//attacker.example/steal",
      "/\\attacker.example/steal",
      "\\\\attacker.example/steal",
      "authenticated/reset-password",
      // Dot-segment and backslash inputs that URL normalization collapses
      // into protocol-relative `//host` paths.
      "/.//attacker.example",
      "/..//attacker.example",
      "/%2e//attacker.example",
      "/%2e%2e//attacker.example",
      "/.\\\\attacker.example",
      "/..\\\\attacker.example",
      "/x/..//attacker.example",
    ]) {
      expect(getSafeRedirectPath(target, origin)).toBe(AUTHENTICATED_REDIRECT);
      expect(getSafeRedirectUrl(target, origin).toString()).toBe(
        "https://flipper.mattiaswiberg.com/authenticated/deals",
      );
    }
  });

  it.each([
    ["/%2f%2fattacker.example/steal", "/%2f%2fattacker.example/steal"],
    ["/%2e%2e/%2e%2e/steal", "/steal"],
    ["/%5c%5cattacker.example", "/%5c%5cattacker.example"],
    ["/..%2f..%2fsteal", "/..%2f..%2fsteal"],
    ["/%2f%2f%2f%2fattacker.example", "/%2f%2f%2f%2fattacker.example"],
  ])(
    "preserves %s as the on-origin path %s instead of falling back",
    (target, expectedPath) => {
      // Pin the exact contained result so an over-rejection regression to the
      // fallback cannot pass silently.
      expect(getSafeRedirectPath(target, origin)).toBe(expectedPath);
      expect(getSafeRedirectPath(target, origin)).not.toBe(
        AUTHENTICATED_REDIRECT,
      );

      const url = getSafeRedirectUrl(target, origin);
      expect(url.origin).toBe(origin);
      expect(url.pathname).toBe(expectedPath);
    },
  );

  it("preserves single-backslash dot-segment inputs as on-origin paths instead of falling back", () => {
    // These normalize to `/attacker.example` (same origin), so they must NOT
    // collapse into the fallback — pin the exact contained result.
    expect(getSafeRedirectPath("/.\\attacker.example", origin)).toBe(
      "/attacker.example",
    );
    expect(getSafeRedirectPath("/..\\attacker.example", origin)).toBe(
      "/attacker.example",
    );
    expect(getSafeRedirectUrl("/.\\attacker.example", origin).toString()).toBe(
      "https://flipper.mattiaswiberg.com/attacker.example",
    );
    expect(getSafeRedirectPath("/.\\attacker.example", origin)).not.toBe(
      AUTHENTICATED_REDIRECT,
    );
  });

  it("preserves safe query data on allowed local targets", () => {
    expect(
      getSafeRedirectUrl(
        "/authenticated/reset-password?source=recovery#password",
        origin,
      ).toString(),
    ).toBe(
      "https://flipper.mattiaswiberg.com/authenticated/reset-password?source=recovery#password",
    );
  });
});

describe("origin selection behind the proxy", () => {
  const previewEnvironment = {
    NODE_ENV: "production",
    NEXT_PUBLIC_SITE_URL: CANONICAL_SITE_URL,
    VERCEL_ENV: "preview",
    VERCEL_TARGET_ENV: "preview",
    VERCEL_URL: "flipper-exact-deployment.vercel.app",
    FLIPPER_PREVIEW_AUTH: "1",
  };

  it("uses the opted-in Preview deployment regardless of request headers", () => {
    const headers = new Headers({
      origin: "https://different-preview.vercel.app",
      "x-forwarded-host": "different-preview.vercel.app",
    });
    expect(getRequestOrigin(headers, previewEnvironment)).toBe(
      "https://flipper-exact-deployment.vercel.app",
    );
  });

  it.each([
    { FLIPPER_PREVIEW_AUTH: undefined },
    { VERCEL_ENV: "production", VERCEL_TARGET_ENV: "production" },
    { VERCEL_TARGET_ENV: "staging" },
  ])(
    "keeps the canonical origin outside an opted-in Preview (%j)",
    (overrides) => {
      expect(
        getRequestOrigin(new Headers(), {
          ...previewEnvironment,
          ...overrides,
        }),
      ).toBe(CANONICAL_SITE_URL);
    },
  );

  it.each([
    undefined,
    "https://flipper.vercel.app",
    "flipper.vercel.app:443",
    "flipper.vercel.app.example.com",
    "flipper.vercel.app/path",
  ])("rejects an invalid Preview deployment hostname (%s)", (VERCEL_URL) => {
    expect(() =>
      getRequestOrigin(new Headers(), { ...previewEnvironment, VERCEL_URL }),
    ).toThrow("Invalid Vercel deployment hostname for Preview Auth");
  });

  it("returns the configured public origin in production regardless of forwarded headers", () => {
    expect(
      getRequestOrigin(
        new Headers({
          origin: "https://attacker.example",
          host: "attacker.example",
          "x-forwarded-host": "attacker.example",
          "x-forwarded-proto": "http",
        }),
        {
          NODE_ENV: "production",
          NEXT_PUBLIC_SITE_URL: CANONICAL_SITE_URL,
        },
      ),
    ).toBe("https://flipper.mattiaswiberg.com");
  });

  it("rejects a non-canonical configured origin in production", () => {
    expect(() =>
      getRequestOrigin(new Headers({}), {
        NODE_ENV: "production",
        NEXT_PUBLIC_SITE_URL: "https://attacker.example",
      }),
    ).toThrow("Invalid environment variable: NEXT_PUBLIC_SITE_URL");
  });

  it("derives the local origin for local development requests", () => {
    expect(
      getRequestOrigin(new Headers({ host: "localhost:3000" }), {
        NODE_ENV: "development",
      }),
    ).toBe("http://localhost:3000");
    expect(
      getRequestOrigin(
        new Headers({
          "x-forwarded-host": "127.0.0.1:3000",
          "x-forwarded-proto": "http",
        }),
        { NODE_ENV: "development" },
      ),
    ).toBe("http://127.0.0.1:3000");
    expect(
      getRequestOrigin(new Headers({}), {
        NODE_ENV: "development",
      }),
    ).toBe(LOCAL_SITE_URL);
    expect(
      getRequestOrigin(new Headers({}), {
        NODE_ENV: "development",
        NEXT_PUBLIC_SITE_URL: CANONICAL_SITE_URL,
      }),
    ).toBe("https://flipper.mattiaswiberg.com");
  });
});
