import { CAPTCHA_FIELD } from "@/types";

/**
 * The Turnstile token a form posted (see TurnstileField), for Supabase's
 * `captchaToken` option. Undefined when the widget isn't on the page, which
 * Supabase accepts until CAPTCHA protection is turned on.
 */
export function captchaTokenFrom(formData: FormData): string | undefined {
  const token = formData.get(CAPTCHA_FIELD);
  return typeof token === "string" && token ? token : undefined;
}
