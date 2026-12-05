import { useState } from "react";
import { Link } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaView } from "react-native-safe-area-context";
import { FREE_WATCHLIST_LIMIT } from "@moviewatchlist/shared";

import { PasswordField } from "@/components/password-field";
import { useTurnstile } from "@/components/turnstile";
import { useAuth } from "@/lib/auth-context";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legal";
import { useBrand } from "@/lib/theme";

export default function SignupScreen() {
  const { colors } = useBrand();
  const { signUp } = useAuth();
  const captcha = useTurnstile("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      await signUp(email.trim(), password, captcha.consume());
      // If email confirmation is enabled there's no session yet; otherwise the
      // root navigator redirects on the new session.
      // Supabase reports success without sending anything when the email
      // is already registered, so the message covers both cases.
      setMessage(
        "If this email is new to us, check your inbox for a link to confirm your account. Already have an account? Sign in, or reset your password.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign up");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 justify-center px-6"
      >
        <Text className="mb-2 font-display text-4xl text-fg">
          Create account
        </Text>
        <Text className="mb-1 text-base text-muted">
          Keep every movie and show you want to see on one shelf.
        </Text>
        {/* State the cap up front, as the web sign-up page does. */}
        <Text className="mb-8 text-sm text-muted">
          Free: {FREE_WATCHLIST_LIMIT} titles on your shelf.
        </Text>

        <TextInput
          autoCapitalize="none"
          autoComplete="email"
          className="mb-4 rounded-md bg-surface px-4 py-3 text-fg"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={colors.muted}
          value={email}
        />
        <PasswordField
          autoComplete="new-password"
          onChangeText={setPassword}
          value={password}
        />

        {captcha.element}

        {error ? (
          <Text className="mb-2 text-sm text-primary">{error}</Text>
        ) : null}
        {message ? (
          <Text className="mb-2 text-sm text-accent">{message}</Text>
        ) : null}

        <Pressable
          className="mt-4 items-center rounded-md bg-primary py-3 active:opacity-80"
          disabled={submitting}
          onPress={onSubmit}
        >
          {submitting ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text className="text-base font-semibold text-on-primary">
              Sign up
            </Text>
          )}
        </Pressable>

        <Text className="mt-4 text-center text-xs text-muted">
          By creating an account, you agree to the{" "}
          <Text
            accessibilityRole="link"
            className="font-semibold text-fg underline"
            onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}
          >
            Terms of Service
          </Text>{" "}
          and{" "}
          <Text
            accessibilityRole="link"
            className="font-semibold text-fg underline"
            onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}
          >
            Privacy Policy
          </Text>
          .
        </Text>

        <View className="mt-6 flex-row justify-center">
          <Text className="text-muted">Have an account? </Text>
          {/* Link drops NativeWind classes; style the Text it wraps. */}
          <Link asChild href="/login">
            <Text className="font-semibold text-fg">Sign in</Text>
          </Link>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
