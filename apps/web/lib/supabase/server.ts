import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./config";

export const createServerSupabaseClient = cache(async () => {
  const env = getSupabaseEnv();
  if (!env) return null;

  const cookieStore = await cookies();

  return createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Components cannot mutate cookies; Proxy handles refresh.
        }
      },
    },
  });
});

export const getServerAuthClaims = cache(async () => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, claims: null, userId: null };
  }
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims ?? null;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;
  return { supabase, claims, userId };
});
