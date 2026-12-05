"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { PasswordInput } from "@/components/auth/password-input";
import { TurnstileField } from "@/components/auth/turnstile-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import { changePassword } from "@/lib/actions/account";
import { createClient } from "@/lib/supabase/client";

const SIGNED_OUT_MESSAGE =
  "You've been signed out on all your devices. Other devices may take up to an hour to notice.";

/** What changePassword returns (its file can't export types; see there). */
interface ChangePasswordState {
  error?: string;
  success?: boolean;
}

interface Props {
  /** False for Google- and Apple-only accounts, which have no password. */
  hasPassword: boolean;
}

/**
 * Account security on the Membership page: change password and sign out on
 * all devices. Plain copy: the brand guide keeps settings text joke-free.
 */
function AccountSecurity({ hasPassword }: Props) {
  return (
    <section aria-labelledby="security-heading" className="space-y-6">
      <h2 className="text-xl font-semibold" id="security-heading">
        Sign-in and security
      </h2>
      {hasPassword && <ChangePasswordForm />}
      <SignOutEverywhere />
    </section>
  );
}
AccountSecurity.displayName = "AccountSecurity";

function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState<
    ChangePasswordState,
    FormData
  >(changePassword, {});
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the fields once the change has gone through.
  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <form action={formAction} className="max-w-sm space-y-3" ref={formRef}>
      <h3 className="font-semibold">Change password</h3>
      <div className="space-y-2">
        <Label htmlFor="current-password">Current password</Label>
        <PasswordInput
          autoComplete="current-password"
          id="current-password"
          name="current"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-password">New password</Label>
        <PasswordInput
          autoComplete="new-password"
          id="new-password"
          minLength={8}
          name="password"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">Confirm new password</Label>
        <PasswordInput
          autoComplete="new-password"
          id="confirm-password"
          minLength={8}
          name="confirm"
          required
        />
      </div>
      <TurnstileField action="change_password" />
      <Button disabled={pending} type="submit">
        {pending ? "Changing password…" : "Change password"}
      </Button>
      {state.error && (
        <p className="text-destructive text-sm" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="text-sm" role="status">
          Your password has been changed. Your other devices have been signed
          out.
        </p>
      )}
    </form>
  );
}
ChangePasswordForm.displayName = "ChangePasswordForm";

/**
 * Ends every session on the account, this one included, from the browser (as
 * UserMenu's sign-out does). Other devices keep their access token until it
 * expires, about an hour, so the copy doesn't promise an instant sign-out.
 */
function SignOutEverywhere() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function signOutEverywhere() {
    setPending(true);
    setError(null);
    const { error: signOutError } = await createClient().auth.signOut({
      scope: "global",
    });
    if (signOutError) {
      setError("We couldn't sign you out everywhere. Try again.");
      setPending(false);
      return;
    }
    // A full load, so every client component starts signed out.
    window.location.assign(
      `/login?message=${encodeURIComponent(SIGNED_OUT_MESSAGE)}`
    );
  }

  return (
    <div className="max-w-prose space-y-3">
      <h3 className="font-semibold">Sign out on all devices</h3>
      <p className="text-muted-foreground text-sm">
        Signs you out here and on every other browser and phone. Other devices
        may stay signed in for up to an hour. New release alerts already set on
        a phone stay on until you sign out there.
      </p>
      <Button
        disabled={pending}
        onClick={signOutEverywhere}
        type="button"
        variant="outline"
      >
        {pending ? "Signing out…" : "Sign out on all devices"}
      </Button>
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
SignOutEverywhere.displayName = "SignOutEverywhere";

export { AccountSecurity };
