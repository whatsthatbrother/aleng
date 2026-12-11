import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./config";

export async function updateSession(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-aleng-pathname", request.nextUrl.pathname);

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const env = getSupabaseEnv();
  if (!env) {
    return supabaseResponse;
  }

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request: { headers: requestHeaders },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  const pathname = request.nextUrl.pathname;
  const skipAuthCheck =
    pathname === "/" ||
    pathname.startsWith("/auth/callback") ||
    pathname === "/manifest.webmanifest" ||
    pathname.startsWith("/verify/") ||
    pathname.startsWith("/api/");

  if (skipAuthCheck) {
    return supabaseResponse;
  }

  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const isPublicPath =
    pathname === "/login" ||
    pathname === "/library" ||
    pathname.startsWith("/library/");

  if (!user && !isPublicPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    const nextDest = `${pathname}${request.nextUrl.search}`;
    loginUrl.search = nextDest && nextDest !== "/" ? `?next=${encodeURIComponent(nextDest)}` : "";
    return NextResponse.redirect(loginUrl);
  }

  if (user && pathname === "/login") {
    const learnUrl = request.nextUrl.clone();
    learnUrl.pathname = "/learn";
    learnUrl.search = "";
    return NextResponse.redirect(learnUrl);
  }

  return supabaseResponse;
}
