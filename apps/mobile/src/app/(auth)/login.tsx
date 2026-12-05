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
import { SafeAreaView } from "react-native-safe-area-context";

import { PasswordField } from "@/components/password-field";
import { useTurnstile } from "@/components/turnstile";
import { useAuth } from "@/lib/auth-context";
import { useBrand } from "@/lib/theme";

export default function LoginScreen() {
  const { colors } = useBrand();
  const { signIn } = useAuth();
  const captcha = useTurnstile("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password, captcha.consume());
      // Redirect is handled by the root navigator on session change.
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in");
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
        <Text className="mb-2 font-display text-4xl text-fg">Welcome back</Text>
        <Text className="mb-8 text-base text-muted">
          Sign in to your Corner Video account.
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
          autoComplete="password"
          onChangeText={setPassword}
          value={password}
        />

        <View className="mb-2 items-end">
          <Link asChild href="/forgot-password">
            <Text className="py-1 text-sm text-muted underline">
              Forgot password?
            </Text>
          </Link>
        </View>

        {captcha.element}

        {error ? (
          <Text className="mb-2 text-sm text-primary">{error}</Text>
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
              Sign in
            </Text>
          )}
        </Pressable>

        <View className="mt-6 flex-row justify-center">
          <Text className="text-muted">Create an account </Text>
          {/* Link drops NativeWind classes; style the Text it wraps. */}
          <Link asChild href="/signup">
            <Text className="font-semibold text-fg">Sign up</Text>
          </Link>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
