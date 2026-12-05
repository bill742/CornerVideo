"use server";

import { captchaTokenFrom } from "@/lib/captcha";
import { createClient } from "@/lib/supabase/server";
import { CAPTCHA_FAILED_MESSAGE, isCaptchaError } from "@/types";

interface ChangePasswordState {
  error?: string;
  success?: boolean;
}

/**
 * Changes a signed-in member's password from the Membership page.
 *
 * The current password is checked by signing in with it, so a stolen session
 * on an unattended device can't lock the member out. The sign-in also starts
 * a fresh session for this browser, which keeps it signed in when the other
 * sessions are ended below.
 *
 * Only for accounts with an email identity: Google- and Apple-only members
 * have no password, and the page doesn't offer them this form.
 *
 * Returns its outcome rather than redirecting, for useActionState.
 */
async function changePassword(
  _previous: ChangePasswordState,
  formData: FormData
): Promise<ChangePasswordState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Sign in again to change your password." };

  const current = formData.get("current") as string;
  const password = formData.get("password") as string;
  const confirm = formData.get("confirm") as string;

  if (password !== confirm) return { error: "The new passwords don't match." };
  if (password === current) {
    return { error: "Choose a password you aren't already using." };
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email,
    options: { captchaToken: captchaTokenFrom(formData) },
    password: current,
  });
  if (signInError) {
    if (isCaptchaError(signInError)) return { error: CAPTCHA_FAILED_MESSAGE };
    return {
      error:
        signInError.status === 429
          ? "Too many attempts. Wait a few minutes and try again."
          : "Your current password is incorrect.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };

  // Anyone else using the old password is signed out. Best-effort: the
  // password has already changed, so a failure here mustn't read as one.
  const { error: signOutError } = await supabase.auth.signOut({
    scope: "others",
  });
  if (signOutError) {
    console.warn("Could not end other sessions:", signOutError.message);
  }

  return { success: true };
}

// Only the function is exported: in a "use server" file Next's compiler turns
// every export, `export type` included, into a runtime reference, and a type
// has no runtime value ("ChangePasswordState is not defined").
export { changePassword };
