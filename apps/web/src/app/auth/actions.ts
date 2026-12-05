"use server";

import { redirect } from "next/navigation";

import { readAttribution } from "@/lib/attribution";
import { syncPreferenceCookies } from "@/lib/browse-preferences";
import { startPagePath } from "@/lib/browse-preferences-cookies";
import { captchaTokenFrom } from "@/lib/captcha";
import { safeNextPath } from "@/lib/safe-next-path";
import { createClient } from "@/lib/supabase/server";
import { CAPTCHA_FAILED_MESSAGE, isCaptchaError, isHeardFrom } from "@/types";

export async function login(formData: FormData) {
  const supabase = await createClient();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  // Empty when sign-in wasn't started from a page that wants the member
  // back; they go to their start page instead.
  const requested = formData.get("next") as string | null;
  const next = requested ? safeNextPath(requested) : null;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    options: { captchaToken: captchaTokenFrom(formData) },
    password,
  });

  if (error) {
    const nextQuery = next ? `&next=${encodeURIComponent(next)}` : "";
    const message = isCaptchaError(error)
      ? CAPTCHA_FAILED_MESSAGE
      : error.message;
    redirect(`/login?error=${encodeURIComponent(message)}${nextQuery}`);
  }

  const preferences = await syncPreferenceCookies(supabase, data.user.id);

  // No `revalidatePath("/", "layout")` here. It existed so the header would
  // pick up the new session back when the layout read it and passed down an
  // email; the header resolves its own state now. It also reached further than
  // it looked — "layout" covers every route beneath the root layout, so each
  // sign-in asked to invalidate the whole ISR cache. That is inert while no tag
  // cache is configured on Cloudflare, which is what would make it easy to miss.
  redirect(next ?? startPagePath(preferences.start_page));
}

export async function signup(formData: FormData) {
  const supabase = await createClient();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const heardFrom = formData.get("heard_from");
  const next = formData.get("next");
  // Kept on the redirects back to /signup so the sign-in link still returns
  // the member to the title they came from.
  const nextQuery =
    typeof next === "string" && next
      ? `&next=${encodeURIComponent(safeNextPath(next))}`
      : "";

  const { error } = await supabase.auth.signUp({
    email,
    options: {
      captchaToken: captchaTokenFrom(formData),
      // handle_new_user (migration 005) copies these onto the new profile,
      // cleaning each one, so nothing here needs to be trusted.
      data: {
        ...(await readAttribution()),
        app_news_opt_in: formData.get("app_news_opt_in") === "on",
        heard_from: isHeardFrom(heardFrom) ? heardFrom : null,
      },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
    password,
  });

  if (error) {
    const message = isCaptchaError(error)
      ? CAPTCHA_FAILED_MESSAGE
      : error.message;
    redirect(`/signup?error=${encodeURIComponent(message)}${nextQuery}`);
  }

  // Supabase reports success without sending anything when the email is
  // already registered, so the message has to cover both cases.
  redirect(
    `/signup?message=${encodeURIComponent(
      "If this email is new to us, check your inbox for a link to confirm your account. Already have an account? Sign in, or reset your password."
    )}${nextQuery}`
  );
}

/**
 * Sends a password reset email. The page always shows the same confirmation,
 * whether or not the email has an account, so the form can't be used to find
 * out who is registered. Only rate limiting is reported, since that reveals
 * nothing about the address.
 *
 * The link itself comes from the Supabase "Reset password" email template,
 * which points at /reset-password with a token_hash (see apps/web/README.md →
 * "Password reset"). Mobile requests the same email, so both apps share that
 * page.
 */
export async function requestPasswordReset(formData: FormData) {
  const supabase = await createClient();
  const email = (formData.get("email") as string).trim();

  // No redirectTo: the email template builds the link from the Site URL.
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    captchaToken: captchaTokenFrom(formData),
  });

  // Like rate limiting, a rejected token says nothing about the address, and
  // reporting "sent" would leave the member waiting for an email that's not
  // coming.
  if (isCaptchaError(error)) {
    redirect(
      `/forgot-password?error=${encodeURIComponent(CAPTCHA_FAILED_MESSAGE)}`
    );
  }
  if (error?.status === 429) {
    redirect(
      `/forgot-password?error=${encodeURIComponent(
        "Too many reset requests. Wait a few minutes and try again."
      )}`
    );
  }
  if (error) console.error("resetPasswordForEmail failed:", error.message);

  redirect("/forgot-password?sent=1");
}

const EXPIRED_LINK =
  "That reset link has expired or was already used. Send a new one below.";

/**
 * Sets a new password from the reset page.
 *
 * The emailed token is only spent here, when the member submits the form —
 * never on page load — because some mail providers open links to scan them,
 * which would use the token up before the member ever clicked it.
 *
 * Without a token the member must already be signed in: that's the retry
 * after a rejected password, since the token was spent on the first try.
 */
export async function resetPassword(formData: FormData) {
  const supabase = await createClient();
  const tokenHash = formData.get("token_hash") as string | null;
  const password = formData.get("password") as string;
  const confirm = formData.get("confirm") as string;

  if (password !== confirm) {
    const params = new URLSearchParams({ error: "The passwords don't match." });
    if (tokenHash) params.set("token_hash", tokenHash);
    redirect(`/reset-password?${params}`);
  }

  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });
    if (error) {
      redirect(`/forgot-password?error=${encodeURIComponent(EXPIRED_LINK)}`);
    }
  } else {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      redirect(`/forgot-password?error=${encodeURIComponent(EXPIRED_LINK)}`);
    }
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    // The member is signed in now, so the retry needs no token.
    redirect(`/reset-password?error=${encodeURIComponent(error.message)}`);
  }

  // Sign out and make the member sign in with the new password. The page
  // never shows whose account a token belongs to, so a link built from
  // someone else's reset email would otherwise leave this member signed in to
  // that account without noticing (login CSRF). Signing in with their own
  // email proves it's theirs. signOut() is global, which also ends any other
  // sessions on the account after the password change.
  await supabase.auth.signOut();
  redirect(
    `/login?message=${encodeURIComponent(
      "Your password has been changed. Sign in with your new password."
    )}`
  );
}

// There is no `signout` action. It lived here, and the header called it, but a
// server-action redirect makes React re-render the root layout on the client —
// where next-themes keeps a <script> it will not execute, warning every time.
// UserMenu clears the session in the browser instead, which drops the same
// cookies and lets onAuthStateChange update the header immediately.
