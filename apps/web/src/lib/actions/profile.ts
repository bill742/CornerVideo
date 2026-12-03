"use server";

import { revalidatePath } from "next/cache";

import { writePreferenceCookies } from "@/lib/browse-preferences";
import { createClient } from "@/lib/supabase/server";
import { type Theme, browsePreferencesFrom } from "@/types";

export async function updateProfile(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const region = formData.get("region") as string;
  const theme = formData.get("theme") as Theme;
  // Cleaned the same way reads are: an unknown value falls back to the
  // default, and a start page on a hidden kind moves to the other kind
  // (the database refuses that combination).
  const preferences = browsePreferencesFrom({
    hidden_media: formData.get("hidden_media") || null,
    show_specials: formData.get("show_specials") === "on",
    start_page: formData.get("start_page"),
  });

  const { error } = await supabase
    .from("profiles")
    .update({
      hidden_media: preferences.hidden_media,
      region,
      show_specials: preferences.show_specials,
      start_page: preferences.start_page,
      theme,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) throw new Error(error.message);
  await writePreferenceCookies(preferences);
  revalidatePath("/membership");
  revalidatePath("/my-shelf");
}

export async function getProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return data;
}
