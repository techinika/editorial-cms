import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isEditorRole, normalizeAuthResponse } from "@/lib/auth";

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

  const cookieHeader = request.headers.get("cookie") || "";
  if (!cookieHeader) {
    return NextResponse.redirect(signInUrl);
  }

  try {
    const clientId =
      process.env.TECHINIKA_CLIENT_ID ||
      process.env.NEXT_PUBLIC_TECHINIKA_CLIENT_ID ||
      "";
    const userinfoUrl = new URL(`${authUrl}/api/apps/userinfo`);
    if (clientId) userinfoUrl.searchParams.set("client_id", clientId);

    const accessToken = request.cookies.get("sb-access-token")?.value;
    const reqHeaders: Record<string, string> = {
      Accept: "application/json",
      Cookie: cookieHeader,
    };
    if (accessToken) {
      reqHeaders.Authorization = `Bearer ${accessToken}`;
    }

    let res = await fetch(userinfoUrl.toString(), {
      method: "GET",
      headers: reqHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (res.status === 404) {
      res = await fetch(`${authUrl}/api/auth/status`, {
        method: "GET",
        headers: reqHeaders,
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
    }

    if (!res.ok) {
      return NextResponse.redirect(signInUrl);
    }

    const data = await res.json();
    const authResult = normalizeAuthResponse(data);

    if (!authResult.authenticated) {
      return NextResponse.redirect(signInUrl);
    }

    if (!isEditorRole(authResult)) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }

    return NextResponse.next();
  } catch {
    return NextResponse.redirect(signInUrl);
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
