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

export async function signInWithGoogleAction(
  _prev: AuthActionState
): Promise<AuthActionState> {
  void _prev;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase nuk është konfiguruar ende në mjedis." };
  }

  const baseUrl = await getAppBaseUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${baseUrl}/auth/callback?next=/learn`,
    },
  });

  if (error || !data.url) {
    return {
      error: translateAuthError(
        error?.message ?? "Nuk u arrit lidhja me Google."
      ),
    };
  }

  redirect(data.url);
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

  const { error: onboardingError } = await supabase.rpc("init_user_onboarding", {
    p_display_name: parsed.data.displayName,
    p_native_dialect: parsed.data.nativeDialect,
    p_goal: parsed.data.goal,
    p_accent_pref: parsed.data.accentPref,
    p_daily_goal_xp: parsed.data.dailyGoalXp,
  });

  if (onboardingError) {
    console.error("saveOnboardingAction failed:", onboardingError);
    return { error: "Gabim gjatë ruajtjes së profilit. Provo sërish." };
  }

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
    console.error("updateProfilePrefsAction failed:", error);
    return { error: "Nuk u arrit të ruheshin preferencat. Provo sërish." };
  }

  revalidatePath("/profile");
  revalidatePath("/learn");
  revalidatePath("/", "layout");

  return { success: "Preferencat u ruajtën." };
}

const migrateGuestSchema = z.object({
  completedLessons: z
    .array(
      z.object({
        lessonId: z.string().min(1),
        bestScore: z.number().min(0).max(1),
      })
    )
    .max(30),
  srsItems: z
    .array(
      z.object({
        itemType: z.enum(["vocab", "phrase"]),
        itemId: z.string().min(1),
      })
    )
    .max(50),
});

export async function migrateGuestProgressAction(
  raw: z.infer<typeof migrateGuestSchema>
): Promise<{ migratedLessons: number; migratedSrs: number; xpEarned: number }> {
  const parsed = migrateGuestSchema.safeParse(raw);
  if (!parsed.success) {
    return { migratedLessons: 0, migratedSrs: 0, xpEarned: 0 };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { migratedLessons: 0, migratedSrs: 0, xpEarned: 0 };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return { migratedLessons: 0, migratedSrs: 0, xpEarned: 0 };
  }

  const email =
    typeof claimsData.claims.email === "string"
      ? claimsData.claims.email
      : "nxenes";
  const fallbackName = email.split("@")[0] || "Nxënës";

  const { data, error } = await supabase.rpc("migrate_guest_progress", {
    p_completed_lessons: parsed.data.completedLessons,
    p_srs_items: parsed.data.srsItems,
    p_fallback_name: fallbackName,
  });

  if (error || !data) {
    console.error("migrateGuestProgressAction failed:", error);
    return { migratedLessons: 0, migratedSrs: 0, xpEarned: 0 };
  }

  const payload = data as {
    migrated_lessons?: number;
    migrated_srs?: number;
    xp_earned?: number;
  };

  revalidatePath("/learn");
  revalidatePath("/review");
  revalidatePath("/profile");

  return {
    migratedLessons: payload.migrated_lessons ?? 0,
    migratedSrs: payload.migrated_srs ?? 0,
    xpEarned: payload.xp_earned ?? 0,
  };
}
