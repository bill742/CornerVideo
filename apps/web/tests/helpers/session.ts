import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

/**
 * Signing in to the E2E account without the sign-in form.
 *
 * Once CAPTCHA protection is on in Supabase, a password sign-in needs a
 * Turnstile token that the project's secret accepts. The test key's tokens
 * aren't, and a real widget won't reliably pass a headless browser, so the
 * suite can't sign in through /login. Instead it asks the admin API for a
 * magic link (nothing is emailed) and spends the link's token with
 * verifyOtp, which CAPTCHA protection doesn't cover. The result is an
 * ordinary session for the E2E account, written as the same cookies the app's
 * own sign-in sets.
 *
 * Needs E2E_EMAIL and E2E_SUPABASE_SECRET_KEY: a Supabase secret key, kept
 * to tests so it can be revoked without touching anything else. Neither is
 * NEXT_PUBLIC_: that prefix inlines a value into the client bundle.
 */

type Cookie = {
  domain: string;
  expires: number;
  httpOnly: boolean;
  name: string;
  path: string;
  sameSite: "Lax" | "None" | "Strict";
  secure: boolean;
  value: string;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is not set. Add it to apps/web/.env, or to the repository secrets in CI.`
    );
  }
  return value;
}

/** Session cookies for the E2E account, ready for context.addCookies(). */
async function sessionCookies(baseURL: string): Promise<Cookie[]> {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const email = requireEnv("E2E_EMAIL");
  const secretKey = requireEnv("E2E_SUPABASE_SECRET_KEY");

  const admin = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  // The same client the app's server code uses, so the cookies match what a
  // real sign-in writes: name, chunking and encoding.
  const written = new Map<string, Cookie>();
  const { hostname } = new URL(baseURL);
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => [],
      setAll: (cookies) => {
        for (const { name, options, value } of cookies) {
          written.set(name, {
            domain: hostname,
            expires: options.maxAge
              ? Math.floor(Date.now() / 1000) + options.maxAge
              : -1,
            httpOnly: false,
            name,
            path: options.path ?? "/",
            sameSite: "Lax",
            secure: false,
            value,
          });
        }
      },
    },
  });

  // A user has one magic link at a time, so a link made by another worker in
  // the meantime cancels this one. Ask again when that happens.
  for (let attempt = 1; ; attempt++) {
    const { data: link, error: linkError } =
      await admin.auth.admin.generateLink({ email, type: "magiclink" });
    if (linkError) {
      throw new Error(`Couldn't create a sign-in link: ${linkError.message}`);
    }
    const { error } = await supabase.auth.verifyOtp({
      token_hash: link.properties.hashed_token,
      type: "email",
    });
    if (!error) break;
    if (attempt === 4 || error.code !== "otp_expired") {
      throw new Error(`Couldn't sign in with the link: ${error.message}`);
    }
    await new Promise((resolve) =>
      setTimeout(resolve, 250 + Math.random() * 750)
    );
  }

  const cookies = [...written.values()].filter(({ value }) => value !== "");
  if (cookies.length === 0) {
    throw new Error("Signed in, but no session cookie was written.");
  }
  return cookies;
}

let enforced: Promise<boolean> | undefined;

/**
 * Whether Supabase is refusing auth requests that carry no CAPTCHA token.
 * Asks once per worker with a sign-in for an address that can't exist:
 * Supabase checks the token before it looks at the credentials.
 */
function captchaEnforced(): Promise<boolean> {
  enforced ??= (async () => {
    const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
    const anonKey = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      body: JSON.stringify({
        email: "captcha-probe@example.invalid",
        password: "not-a-password",
      }),
      headers: { "Content-Type": "application/json", apikey: anonKey },
      method: "POST",
    });
    const body = (await response.json().catch(() => ({}))) as {
      error_code?: string;
    };
    return body.error_code === "captcha_failed";
  })();
  return enforced;
}

/**
 * Whether the app was built with one of Cloudflare's Turnstile test keys.
 * Their tokens always fail against a real secret, which makes the outcome of
 * a form submit predictable once CAPTCHA protection is on.
 */
function usesTestSiteKey(): boolean {
  return /^[123]x0+[A-F]{2}$/.test(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""
  );
}

export { captchaEnforced, sessionCookies, usesTestSiteKey };
