import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { AuthError, Session } from "@supabase/supabase-js";
import { CAPTCHA_FAILED_MESSAGE, isCaptchaError } from "@moviewatchlist/shared";

import { clearRegionCache } from "./profile";
import { identifyPurchaser } from "./purchases";
import {
  cancelReminders,
  clearReminderHistory,
  resetRemindersPreference,
} from "./reminders";
import { supabase } from "./supabase";

interface AuthContextValue {
  /** Current Supabase session, or null when signed out. */
  session: Session | null;
  /** True until the initial session check resolves. */
  initializing: boolean;
  /**
   * Emails a password reset link. Resolves the same way whether or not the
   * email has an account; throws only for errors such as rate limiting.
   */
  requestPasswordReset: (email: string, captchaToken?: string) => Promise<void>;
  /** captchaToken: from useTurnstile, needed once CAPTCHA protection is on. */
  signIn: (
    email: string,
    password: string,
    captchaToken?: string,
  ) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    captchaToken?: string,
  ) => Promise<void>;
  /** Signs out on this device only. */
  signOut: () => Promise<void>;
  /**
   * Ends every session on the account, this device's included. Other devices
   * keep their access token until it expires (about an hour).
   */
  signOutEverywhere: () => Promise<void>;
  /**
   * Changes the password after checking the current one, then signs out the
   * account's other sessions. Throws WrongPasswordError for a bad current
   * password, or Supabase's error (e.g. a too-weak new password).
   */
  changePassword: (
    current: string,
    next: string,
    captchaToken?: string,
  ) => Promise<void>;
  /**
   * Permanently deletes the member's account through the delete-account Edge
   * Function, then signs out on this device. Throws if the server refuses.
   */
  deleteAccount: () => Promise<void>;
}

/** The current password given to changePassword was wrong. */
class WrongPasswordError extends Error {
  constructor() {
    super("Your current password is incorrect.");
    this.name = "WrongPasswordError";
  }
}

/** Swaps Supabase's CAPTCHA rejection for words a member can act on. */
function withCaptchaMessage(error: AuthError): Error {
  return isCaptchaError(error) ? new Error(CAPTCHA_FAILED_MESSAGE) : error;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  // RevenueCat's App User ID is the Supabase user id; the purchase webhooks
  // rely on it to find the member. Follows sign-in, sign-out and launch.
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (initializing) return;
    identifyPurchaser(userId).catch((err) =>
      console.warn("Could not identify the member with RevenueCat:", err),
    );
  }, [initializing, userId]);

  async function requestPasswordReset(email: string, captchaToken?: string) {
    // The link opens the web app's /reset-password page (set by the Supabase
    // "Reset password" email template), so mobile needs no deep link; the
    // member sets the new password there and signs in here with it.
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      captchaToken,
    });
    // Says nothing about the address, and "sent" would be untrue.
    if (error && isCaptchaError(error)) throw withCaptchaMessage(error);
    if (error?.status === 429) {
      throw new Error(
        "Too many reset requests. Wait a few minutes and try again.",
      );
    }
    if (error) console.warn("resetPasswordForEmail failed:", error.message);
  }

  async function signIn(
    email: string,
    password: string,
    captchaToken?: string,
  ) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      options: { captchaToken },
      password,
    });
    if (error) throw withCaptchaMessage(error);
  }

  async function signUp(
    email: string,
    password: string,
    captchaToken?: string,
  ) {
    const { error } = await supabase.auth.signUp({
      email,
      options: { captchaToken },
      password,
    });
    if (error) throw withCaptchaMessage(error);
  }

  /** Otherwise the next account to sign in on this device inherits these. */
  async function clearDeviceState() {
    clearRegionCache();
    await Promise.all([
      cancelReminders(),
      clearReminderHistory(),
      resetRemindersPreference(),
    ]).catch((err) =>
      console.warn("Could not clear reminders on sign-out:", err),
    );
  }

  // Local, as on web: signing out one phone shouldn't sign out the rest.
  async function signOut() {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw error;
    await clearDeviceState();
  }

  async function signOutEverywhere() {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) throw error;
    await clearDeviceState();
  }

  async function changePassword(
    current: string,
    next: string,
    captchaToken?: string,
  ) {
    const email = session?.user.email;
    if (!email) throw new WrongPasswordError();

    // Signing in with the current password proves it, so a borrowed unlocked
    // phone can't lock the member out. It also gives this device a fresh
    // session, which survives the sign-out of the others below.
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      options: { captchaToken },
      password: current,
    });
    if (signInError) {
      if (isCaptchaError(signInError)) throw withCaptchaMessage(signInError);
      if (signInError.status === 429) throw signInError;
      throw new WrongPasswordError();
    }

    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) throw error;

    // Best-effort: the password has already changed.
    const { error: othersError } = await supabase.auth.signOut({
      scope: "others",
    });
    if (othersError) {
      console.warn("Could not end other sessions:", othersError.message);
    }
  }

  async function deleteAccount() {
    const { error } = await supabase.functions.invoke("delete-account", {
      method: "POST",
    });
    if (error) throw error;
    // The user no longer exists, so a global sign-out would fail; clearing
    // the local session is all that's left. It also fires SIGNED_OUT, which
    // leaves the app in its guest state.
    await supabase.auth.signOut({ scope: "local" });
    await clearDeviceState();
  }

  return (
    <AuthContext.Provider
      value={{
        changePassword,
        deleteAccount,
        initializing,
        requestPasswordReset,
        session,
        signIn,
        signOut,
        signOutEverywhere,
        signUp,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
AuthProvider.displayName = "AuthProvider";

function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}

export { AuthProvider, WrongPasswordError, useAuth };
