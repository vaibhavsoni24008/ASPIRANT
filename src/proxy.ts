import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getPublicEnv, hasSupabaseConfig, isMockMode } from "@/lib/env";

const PROTECTED_PREFIXES = [
  "/onboarding",
  "/library",
  "/playlists",
  "/watch",
  "/mistakes",
  "/calendar",
  "/settings",
];

const AUTH_PAGES = ["/login", "/signup"];
const MOCK_SESSION_COOKIE = "aspirant_mock_session";

/**
 * Next.js 16 proxy (replaces middleware.ts).
 * - Refreshes Supabase auth tokens via getClaims() (never getSession()).
 * - Performs optimistic redirects only; every route/action still calls requireUser().
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );
  const isAuthPage = AUTH_PAGES.some((page) => pathname.startsWith(page));

  // Mock mode uses a local httpOnly cookie (only valid when MOCK_MODE=true)
  if (isMockMode()) {
    const hasMockSession = Boolean(request.cookies.get(MOCK_SESSION_COOKIE)?.value);
    if (isProtected && !hasMockSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (isAuthPage && hasMockSession) {
      return NextResponse.redirect(new URL("/library", request.url));
    }
    return NextResponse.next();
  }

  // Real Supabase mode: refresh tokens and validate JWT claims
  if (!hasSupabaseConfig()) {
    if (isProtected) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } =
    getPublicEnv();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    NEXT_PUBLIC_SUPABASE_URL!,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Apply cache-control headers provided by @supabase/ssr >= 0.12
          Object.entries(headers).forEach(([key, value]) => {
            response.headers.set(key, value);
          });
        },
      },
    },
  );

  // IMPORTANT: getClaims() validates the JWT signature and refreshes tokens safely.
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub);

  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && isAuthenticated) {
    return NextResponse.redirect(new URL("/library", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|mock/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
