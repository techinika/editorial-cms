import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { fetchAuthSession } from "@/lib/auth";

const authUrl = (process.env.NEXT_PUBLIC_AUTH_URL || "").replace(/\/+$/, "");
const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

const publicPaths = ["/api/", "/_next/", "/favicon", "/unauthorized"];

function resolveReturnUrl(request: NextRequest): string {
  const pathWithQuery = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (baseUrl) {
    return `${baseUrl}${pathWithQuery}`;
  }
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (host) {
    const proto =
      request.headers.get("x-forwarded-proto") ||
      (host.startsWith("localhost") || host.startsWith("127.0.0.1")
        ? "http"
        : "https");
    return `${proto}://${host}${pathWithQuery}`;
  }
  return request.nextUrl.toString();
}

const LOOP_COOKIE = "editorial_auth_attempted";

function redirectToSignInOrBreakLoop(
  request: NextRequest,
  signInUrl: string,
  reason: string,
): NextResponse {
  console.error(`[proxy] Redirecting auth check (${reason}) for ${request.nextUrl.pathname}`);

  if (request.cookies.get(LOOP_COOKIE)?.value === "1") {
    const fallback = NextResponse.redirect(
      new URL("/unauthorized?reason=session", request.url),
    );
    fallback.cookies.delete(LOOP_COOKIE);
    return fallback;
  }

  const res = NextResponse.redirect(signInUrl);
  const proto =
    request.headers.get("x-forwarded-proto") ||
    request.nextUrl.protocol.replace(":", "");
  res.cookies.set(LOOP_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: proto === "https",
    path: "/",
    maxAge: 30,
  });
  return res;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (publicPaths.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // When authUrl is not configured: fail closed in production or on techinika.com,
  // allow local development preview on localhost/sandbox hosts.
  if (!authUrl) {
    const host = (
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      ""
    ).toLowerCase();
    if (process.env.NODE_ENV === "production" || host.includes("techinika.com")) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
    return NextResponse.next();
  }

  const returnTo = resolveReturnUrl(request);
  const signInUrl = `${authUrl}/?redirect=${encodeURIComponent(returnTo)}`;

  const rawCookieHeader = request.headers.get("cookie") || "";
  const cookieHeader = rawCookieHeader
    .split(";")
    .map((c) => c.trim())
    .filter((c) => c && !c.startsWith(`${LOOP_COOKIE}=`))
    .join("; ");
  if (!cookieHeader) {
    return redirectToSignInOrBreakLoop(request, signInUrl, "no_cookie");
  }

  try {
    const clientId =
      process.env.TECHINIKA_CLIENT_ID ||
      process.env.NEXT_PUBLIC_TECHINIKA_CLIENT_ID ||
      "";
    const accessToken = request.cookies.get("sb-access-token")?.value;
    const reqHeaders: Record<string, string> = {
      Accept: "application/json",
      Cookie: cookieHeader,
    };
    if (accessToken) {
      reqHeaders.Authorization = `Bearer ${accessToken}`;
    }

    const { result: authResult, lastStatus } = await fetchAuthSession({
      authUrl,
      clientId,
      headers: reqHeaders,
    });

    if (authResult.error === "Account is deactivated") {
      const denied = NextResponse.redirect(new URL("/unauthorized", request.url));
      if (request.cookies.get(LOOP_COOKIE)) {
        denied.cookies.delete(LOOP_COOKIE);
      }
      return denied;
    }

    if (!authResult.authenticated) {
      return redirectToSignInOrBreakLoop(
        request,
        signInUrl,
        authResult.error || `auth_status_${lastStatus ?? "unknown"}`,
      );
    }

    // Authenticated — clear any loop-breaker cookie and let server components
    // perform final role/permission enforcement after checking public.authors.
    const nextRes = NextResponse.next();
    if (request.cookies.get(LOOP_COOKIE)) {
      nextRes.cookies.delete(LOOP_COOKIE);
    }
    return nextRes;
  } catch (error) {
    console.error("[proxy] Auth check exception:", error);
    return redirectToSignInOrBreakLoop(request, signInUrl, "fetch_error");
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
