/**
 * Bot protection on sign-up, sign-in and password reset: Cloudflare Turnstile
 * through Supabase Auth's CAPTCHA protection. Once it's on in Supabase, every
 * signUp, signInWithPassword (including the current-password check when
 * changing a password) and resetPasswordForEmail call needs a fresh token.
 * OAuth, ID-token (Sign in with Apple) and token-hash verification don't.
 */

/** The hidden field Turnstile adds to a web form, read by the server actions. */
export const CAPTCHA_FIELD = "cf-turnstile-response";

/** Shown when Supabase rejects the token. Plain: it's an auth error. */
export const CAPTCHA_FAILED_MESSAGE =
  "We couldn't confirm you're a person. Wait a moment and try again.";

/** Supabase's error code for a missing, spent or rejected token. */
export function isCaptchaError(
  error: { code?: string } | null | undefined,
): boolean {
  return error?.code === "captcha_failed";
}
