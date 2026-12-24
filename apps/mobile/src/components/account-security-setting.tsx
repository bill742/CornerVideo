import { useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";

import { PasswordField } from "@/components/password-field";
import { useTurnstile } from "@/components/turnstile";
import { WrongPasswordError, useAuth } from "@/lib/auth-context";
import { purchasesAvailable } from "@/lib/purchases";
import { useBrand } from "@/lib/theme";

const MIN_PASSWORD_LENGTH = 8;

/**
 * The Sign-in and security section of the Membership tab: change password
 * (for accounts that have one) and sign out on all devices. Mirrors the web
 * Membership page. Plain copy: the brand guide keeps settings text joke-free.
 */
function AccountSecuritySetting() {
  const { session } = useAuth();
  // Google- and Apple-only accounts have no password to change.
  const hasPassword =
    session?.user.identities?.some(
      (identity) => identity.provider === "email",
    ) ?? false;

  return (
    <View>
      <Text className="mt-8 text-xs uppercase tracking-wide text-muted">
        Sign-in and security
      </Text>
      {hasPassword ? <ChangePassword /> : null}
      <SignOutEverywhere />
    </View>
  );
}
AccountSecuritySetting.displayName = "AccountSecuritySetting";

function ChangePassword() {
  const { colors } = useBrand();
  const { changePassword } = useAuth();
  // Only mounted while the form is open, so a closed form loads nothing.
  const captcha = useTurnstile("change_password");
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    setError(null);
    setDone(false);
    if (!current || !next) {
      setError("Enter your current password and a new one.");
      return;
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (next !== confirm) {
      setError("The new passwords don't match.");
      return;
    }
    if (next === current) {
      setError("Choose a password you aren't already using.");
      return;
    }

    setSaving(true);
    try {
      await changePassword(current, next, captcha.consume());
      setCurrent("");
      setNext("");
      setConfirm("");
      setOpen(false);
      setDone(true);
    } catch (err) {
      setError(
        err instanceof WrongPasswordError
          ? err.message
          : err instanceof Error && "status" in err && err.status === 429
            ? "Too many attempts. Wait a few minutes and try again."
            : err instanceof Error
              ? err.message
              : "Could not change your password. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <View className="mt-3">
        <Pressable
          accessibilityRole="button"
          className="items-center rounded-md border border-line px-4 py-3 active:opacity-80"
          onPress={() => {
            setDone(false);
            setOpen(true);
          }}
        >
          <Text className="text-base font-semibold text-fg">
            Change password
          </Text>
        </Pressable>
        {done ? (
          <Text
            accessibilityLiveRegion="polite"
            className="mt-2 text-sm text-fg"
          >
            Your password has been changed. Your other devices have been signed
            out.
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View className="mt-3">
      <PasswordField
        autoComplete="password"
        onChangeText={setCurrent}
        placeholder="Current password"
        value={current}
      />
      <PasswordField
        autoComplete="new-password"
        onChangeText={setNext}
        placeholder="New password"
        value={next}
      />
      <PasswordField
        autoComplete="new-password"
        onChangeText={setConfirm}
        placeholder="Confirm new password"
        value={confirm}
      />
      {captcha.element}
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="mt-1 text-sm text-primary"
        >
          {error}
        </Text>
      ) : null}
      <View className="mt-3 flex-row gap-3">
        <Pressable
          accessibilityRole="button"
          className="flex-1 items-center rounded-md border border-line px-4 py-3 active:opacity-80"
          disabled={saving}
          onPress={() => {
            setOpen(false);
            setError(null);
            setCurrent("");
            setNext("");
            setConfirm("");
          }}
        >
          <Text className="text-base font-semibold text-fg">Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          className="flex-1 items-center rounded-md bg-primary px-4 py-3 active:opacity-80"
          disabled={saving}
          onPress={submit}
        >
          {saving ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text className="text-base font-semibold text-on-primary">
              Change password
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
ChangePassword.displayName = "ChangePassword";

function SignOutEverywhere() {
  const { signOutEverywhere } = useAuth();
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setWorking(true);
    setError(null);
    try {
      await signOutEverywhere();
      // Leaves a guest, as plain Sign out does; send them back to Browse.
      router.navigate("/");
      Alert.alert(
        "You've been signed out on all your devices.",
        "Other devices may take up to an hour to notice.",
      );
    } catch (err) {
      console.warn("Global sign-out failed:", err);
      setError("We couldn't sign you out everywhere. Try again.");
      setWorking(false);
    }
  }

  function confirmSignOut() {
    Alert.alert(
      "Sign out on all devices?",
      "You'll be signed out here and on every other phone and browser. Other devices may stay signed in for up to an hour." +
        (purchasesAvailable()
          ? " New release alerts already set on another phone stay on until you sign out there."
          : ""),
      [
        { style: "cancel", text: "Cancel" },
        { onPress: run, style: "destructive", text: "Sign out everywhere" },
      ],
    );
  }

  return (
    <View className="mt-3">
      <Pressable
        accessibilityRole="button"
        className="items-center rounded-md border border-line px-4 py-3 active:opacity-80"
        disabled={working}
        onPress={confirmSignOut}
      >
        <Text className="text-base font-semibold text-fg">
          {working ? "Signing out…" : "Sign out on all devices"}
        </Text>
      </Pressable>
      {error ? (
        <Text className="mt-2 text-sm text-primary">{error}</Text>
      ) : null}
    </View>
  );
}
SignOutEverywhere.displayName = "SignOutEverywhere";

export { AccountSecuritySetting };
