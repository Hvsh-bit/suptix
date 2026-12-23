import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database.types";

const PUBLIC_PATHS = [
  "/login",
  "/recuperar-clave",
  "/auth/confirm",
  "/auth/error",
  "/api/health",
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (publicPath) =>
      pathname === publicPath || pathname.startsWith(`${publicPath}/`)
  );
}

function redirectWithCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, {
              ...options,
              sameSite: "lax",
              secure: process.env.NODE_ENV === "production",
            })
          );
          if (headers) {
            Object.entries(headers).forEach(([key, value]) =>
              supabaseResponse.headers.set(key, value)
            );
          }
        },
      },
    }
  );

  // IMPORTANT: Do not place logic between createServerClient and getClaims()
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims ?? null;
  const pathname = request.nextUrl.pathname;

  // If Supabase redirected to Site URL root with ?code=... or ?token_hash=...,
  // forward seamlessly to /auth/confirm so email confirmation / recovery works out of the box.
  if (
    pathname === "/" &&
    (request.nextUrl.searchParams.has("code") ||
      request.nextUrl.searchParams.has("token_hash"))
  ) {
    const confirmUrl = request.nextUrl.clone();
    confirmUrl.pathname = "/auth/confirm";
    return redirectWithCookies(confirmUrl, supabaseResponse);
  }

  const isApiRoute = pathname.startsWith("/api/");

  if (pathname === "/api/health") {
    return supabaseResponse;
  }

  if (!claims?.sub) {
    if (isApiRoute) {
      return NextResponse.json(
        { error: "No autenticado." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (!isPublicPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      if (pathname !== "/") {
        loginUrl.searchParams.set("next", pathname);
      }
      return redirectWithCookies(loginUrl, supabaseResponse);
    }
    return supabaseResponse;
  }

  // Enforce MFA challenge when user has enrolled a verified TOTP factor
  const currentAal = (claims.aal as string | undefined) ?? "aal1";
  const isMfaRoute = pathname.startsWith("/auth/mfa-verify");
  const isSignOutRoute = pathname.startsWith("/auth/signout");
  const isConfirmRoute = pathname.startsWith("/auth/confirm");
  const isPasswordUpdateRoute = pathname.startsWith("/actualizar-clave");

  if (
    currentAal !== "aal2" &&
    !isMfaRoute &&
    !isSignOutRoute &&
    !isConfirmRoute &&
    !isPasswordUpdateRoute
  ) {
    const { data: aalData } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (aalData?.nextLevel === "aal2" && aalData.currentLevel !== "aal2") {
      if (isApiRoute) {
        return NextResponse.json(
          { error: "Verificación en dos pasos requerida." },
          { status: 403, headers: { "Cache-Control": "no-store" } }
        );
      }
      const mfaUrl = request.nextUrl.clone();
      mfaUrl.pathname = "/auth/mfa-verify";
      if (pathname !== "/" && pathname !== "/login") {
        mfaUrl.searchParams.set("next", pathname);
      }
      return redirectWithCookies(mfaUrl, supabaseResponse);
    }
  }

  // Authenticated users visiting /login or /recuperar-clave go to home dispatcher
  if (pathname === "/login" || pathname === "/recuperar-clave") {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    homeUrl.search = "";
    return redirectWithCookies(homeUrl, supabaseResponse);
  }

  return supabaseResponse;
}
