"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getBasePath } from "@/lib/base-path";

export interface AuthActionState {
  error?: string;
  success?: string;
}

const passwordAuthSchema = z.object({
  email: z.string().trim().email("Shkruaj një email të vlefshëm."),
  password: z
    .string()
    .min(6, "Fjalëkalimi duhet të ketë të paktën 6 karaktere."),
});

const magicLinkSchema = z.object({
  email: z.string().trim().email("Shkruaj një email të vlefshëm."),
});

const onboardingSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Emri duhet të ketë të paktën 2 shkronja.")
    .max(40, "Emri është shumë i gjatë."),
  nativeDialect: z.enum(["geg", "tosk"]),
  goal: z.enum(["work", "travel", "study", "diaspora"]),
  accentPref: z.enum(["US", "UK"]),
  dailyGoalXp: z.coerce.number().int().min(10).max(200),
});

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email-i ose fjalëkalimi nuk është i saktë.";
  }
  if (lower.includes("user already registered")) {
    return "Ky email është i regjistruar tashmë. Provo të hysh.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email-i nuk është konfirmuar ende. Kontrollo kutinë tënde postare.";
  }
  if (lower.includes("rate limit")) {
    return "Shumë tentativa të shpejta. Prit pak dhe provo sërish.";
  }
  return message;
}

async function getAppBaseUrl(): Promise<string> {
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const basePath = getBasePath();
  return `${proto}://${host}${basePath}`;
}

export async function signInWithPasswordAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = passwordAuthSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Të dhëna të pasakta." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase nuk është konfiguruar ende në mjedis." };
  }

  const { error, data } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: translateAuthError(error.message) };
  }

  const userId = data.user?.id;
  if (userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    if (!profile) {
      redirect("/onboarding");
    }
  }

  redirect("/learn");
}

export async function signUpWithPasswordAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = passwordAuthSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Të dhëna të pasakta." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase nuk është konfiguruar ende në mjedis." };
  }

  const baseUrl = await getAppBaseUrl();
  const { error, data } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${baseUrl}/auth/callback?next=/onboarding`,
    },
  });

  if (error) {
    return { error: translateAuthError(error.message) };
  }

  if (data.session) {
    redirect("/onboarding");
  }

  return {
    success:
      "Llogaria u krijua! Kontrollo email-in tënd për ta konfirmuar dhe pastaj hyr.",
  };
}

export async function signInWithMagicLinkAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = magicLinkSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Email i pasaktë." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase nuk është konfiguruar ende në mjedis." };
  }

  const baseUrl = await getAppBaseUrl();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${baseUrl}/auth/callback?next=/learn`,
    },
  });

  if (error) {
    return { error: translateAuthError(error.message) };
  }

  return {
    success: "Linku i hyrjes u dërgua në email! Klikoje për të vazhduar.",
  };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function saveOnboardingAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = onboardingSchema.safeParse({
    displayName: formData.get("displayName"),
    nativeDialect: formData.get("nativeDialect"),
    goal: formData.get("goal"),
    accentPref: formData.get("accentPref"),
    dailyGoalXp: formData.get("dailyGoalXp"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Të dhëna të pasakta." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase nuk është konfiguruar ende." };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/login");
  }

  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      user_id: userId,
      display_name: parsed.data.displayName,
      native_dialect: parsed.data.nativeDialect,
      goal: parsed.data.goal,
      accent_pref: parsed.data.accentPref,
      daily_goal_xp: parsed.data.dailyGoalXp,
    },
    { onConflict: "user_id" }
  );

  if (profileError) {
    return { error: `Gabim gjatë ruajtjes së profilit: ${profileError.message}` };
  }

  await supabase.from("streaks").upsert(
    {
      user_id: userId,
      current: 0,
      longest: 0,
      freezes: 0,
    },
    { onConflict: "user_id", ignoreDuplicates: true }
  );

  await supabase.from("user_unit_progress").upsert(
    {
      user_id: userId,
      unit_id: "a1-u01-hello",
      status: "active",
      crowns: 0,
    },
    { onConflict: "user_id,unit_id", ignoreDuplicates: true }
  );

  redirect("/learn");
}

const updatePrefsSchema = z.object({
  nativeDialect: z.enum(["geg", "tosk"]),
  goal: z.enum(["work", "travel", "study", "diaspora"]),
  accentPref: z.enum(["US", "UK"]),
  dailyGoalXp: z.number().int().min(10).max(200),
});

export async function updateProfilePrefsAction(
  raw: z.infer<typeof updatePrefsSchema>
): Promise<AuthActionState> {
  const parsed = updatePrefsSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Preferenca të pavlefshme." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase nuk është konfiguruar ende." };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return { error: "Duhet të jesh i kyçur për të ndryshuar preferencat." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      native_dialect: parsed.data.nativeDialect,
      goal: parsed.data.goal,
      accent_pref: parsed.data.accentPref,
      daily_goal_xp: parsed.data.dailyGoalXp,
    })
    .eq("user_id", userId);

  if (error) {
    return { error: `Nuk u ruajt: ${error.message}` };
  }

  revalidatePath("/profile");
  revalidatePath("/learn");
  revalidatePath("/", "layout");

  return { success: "Preferencat u ruajtën." };
}
