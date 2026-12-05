"use client";

import { useEffect, useRef } from "react";

import { useTheme } from "next-themes";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";

import { CAPTCHA_FIELD } from "@/types";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

interface Props {
  /** Shown in Turnstile analytics, e.g. "login". Letters, digits, _ and -. */
  action: string;
}

/**
 * Cloudflare Turnstile for an auth form. Put it inside the <form>: Turnstile
 * adds a hidden `cf-turnstile-response` input that the server action passes
 * to Supabase as `captchaToken`.
 *
 * It stays invisible unless Cloudflare needs the visitor to tick a box
 * ("interaction-only"). Without NEXT_PUBLIC_TURNSTILE_SITE_KEY it renders
 * nothing, so forms work before Turnstile is set up; Supabase only rejects
 * a missing token once CAPTCHA protection is on.
 */
function TurnstileField({ action }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<TurnstileInstance | null>(null);
  const { resolvedTheme } = useTheme();

  // A token works once. React reads the form's fields while it handles the
  // submit event, so resetting just after it gets a fresh token ready for a
  // retry if the attempt fails, without taking the one being sent.
  useEffect(() => {
    const form = container.current?.closest("form");
    if (!form) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => widget.current?.reset(), 0);
    };
    form.addEventListener("submit", reset);
    return () => {
      form.removeEventListener("submit", reset);
      clearTimeout(timer);
    };
  }, []);

  if (!SITE_KEY) return null;

  const theme =
    resolvedTheme === "dark" || resolvedTheme === "light"
      ? resolvedTheme
      : "auto";

  return (
    <div ref={container}>
      <Turnstile
        // Turnstile can't change theme in place; a new widget picks it up.
        key={theme}
        options={{
          action,
          appearance: "interaction-only",
          responseFieldName: CAPTCHA_FIELD,
          size: "flexible",
          theme,
        }}
        ref={widget}
        siteKey={SITE_KEY}
      />
    </div>
  );
}
TurnstileField.displayName = "TurnstileField";

export { TurnstileField };
