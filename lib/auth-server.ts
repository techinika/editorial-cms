import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  AuthResult,
  getAuthClientId,
  getAuthUrl,
  hasPermission,
  isAdminRole,
  isChiefEditorOrAdminRole,
  isEditorRole,
  normalizeAuthResponse,
} from "./auth";
import {
  ALL_PERMISSIONS,
  PermissionKey,
  resolveEffectivePermissions,
} from "./permissions";
import { getSupabaseAdminClient } from "@/supabase/supabase";

export { getAuthUrl };

export const getBaseUrl = (): string => {
  return (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");
};

async function resolveCurrentOrigin(): Promise<string> {
  const configured = getBaseUrl();
  if (configured) return configured;

  try {
    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
    if (host) {
      const proto =
        hdrs.get("x-forwarded-proto") ||
        (host.startsWith("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // headers() unavailable outside a request context
  }

  return "https://edit.techinika.com";
}

async function isProductionOrTechinikaHost(): Promise<boolean> {
  if (process.env.NODE_ENV === "production") return true;
  try {
    const hdrs = await headers();
    const host = (hdrs.get("x-forwarded-host") || hdrs.get("host") || "").toLowerCase();
    if (host.includes("techinika.com")) return true;
  } catch {
    // Ignore outside request context
  }
  return false;
}

function buildSignInRedirect(authUrl: string, origin: string, destination: string): string {
  const cleanDest = destination.startsWith("/") ? destination : `/${destination}`;
  const fullReturn = `${origin}${cleanDest}`;
  return authUrl
    ? `${authUrl}/?redirect=${encodeURIComponent(fullReturn)}`
    : "/unauthorized";
}

// Check if user is an authorized editorial member (writer/author, chief editor/manager, or admin)
export const isAuthorizedEditor = (authResult: AuthResult): boolean => {
  return isEditorRole(authResult);
};

// Chief editor (manager) or admin guard
export const isChiefEditorOrAdmin = (authResult: AuthResult): boolean => {
  return isChiefEditorOrAdminRole(authResult);
};

// Admin-only guard for the back-office (authors, roles/permissions, bulk email)
export const isAdminOnly = (authResult: AuthResult): boolean => {
  return isAdminRole(authResult);
};

// Granular permission check on the server
export const hasServerPermission = (
  authResult: AuthResult,
  permission: PermissionKey,
): boolean => {
  return hasPermission(authResult, permission);
};

// Redirect variant for editorial pages (writers, chief editors, admins)
export const requireEditor = async (
  authResult: AuthResult,
  redirectPath?: string,
): Promise<void> => {
  if (!authResult.authenticated) {
    const authUrl = getAuthUrl();
    const origin = await resolveCurrentOrigin();
    redirect(buildSignInRedirect(authUrl, origin, redirectPath || "/"));
  }
  if (!isAuthorizedEditor(authResult)) {
    redirect("/unauthorized");
  }
};

// Backward-compatible alias for editorial routes (now admits writers, chief editors, and admins)
export const requireAuthor = requireEditor;

// Redirect variant of isChiefEditorOrAdmin
export const requireChiefEditorOrAdmin = async (
  authResult: AuthResult,
  redirectPath?: string,
): Promise<void> => {
  if (!authResult.authenticated) {
    const authUrl = getAuthUrl();
    const origin = await resolveCurrentOrigin();
    redirect(buildSignInRedirect(authUrl, origin, redirectPath || "/"));
  }
  if (!isChiefEditorOrAdmin(authResult)) {
    redirect("/unauthorized");
  }
};

// Redirect variant of isAdminOnly, for server components.
export const requireAdmin = async (
  authResult: AuthResult,
  redirectPath?: string,
): Promise<void> => {
  if (!authResult.authenticated) {
    const authUrl = getAuthUrl();
    const origin = await resolveCurrentOrigin();
    redirect(buildSignInRedirect(authUrl, origin, redirectPath || "/"));
  }
  if (!isAdminOnly(authResult)) {
    redirect("/unauthorized");
  }
};

// Redirect variant requiring a specific granular permission (or admin)
export const requirePermission = async (
  authResult: AuthResult,
  permission: PermissionKey,
  redirectPath?: string,
): Promise<void> => {
  if (!authResult.authenticated) {
    const authUrl = getAuthUrl();
    const origin = await resolveCurrentOrigin();
    redirect(buildSignInRedirect(authUrl, origin, redirectPath || "/"));
  }
  if (!isAuthorizedEditor(authResult) || !hasPermission(authResult, permission)) {
    redirect("/unauthorized");
  }
};

/**
 * Verifies same-origin for cookie-authenticated mutating API routes (CSRF guard).
 * Allows requests whose Origin (or Referer fallback) matches the server Host /
 * X-Forwarded-Host or configured NEXT_PUBLIC_BASE_URL.
 */
export function assertSameOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const rawSource = originHeader || refererHeader;

  // Non-browser server-to-server calls without Origin/Referer and without cookies
  // are still gated by checkAuthStatusServer(); if cookies exist in a browser,
  // Origin or Referer is always present on cross-site requests.
  if (!rawSource) {
    const secFetchSite = request.headers.get("sec-fetch-site");
    if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
      return false;
    }
    return true;
  }

  let sourceOrigin: string;
  try {
    sourceOrigin = new URL(rawSource).origin.toLowerCase();
  } catch {
    return false;
  }

  const allowedOrigins = new Set<string>();
  const baseUrl = getBaseUrl();
  if (baseUrl) {
    try {
      allowedOrigins.add(new URL(baseUrl).origin.toLowerCase());
    } catch {
      // ignore invalid NEXT_PUBLIC_BASE_URL
    }
  }

  const host = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  ).toLowerCase();
  if (host) {
    const proto = (
      request.headers.get("x-forwarded-proto") ||
      (host.startsWith("localhost") || host.startsWith("127.0.0.1")
        ? "http"
        : "https")
    ).toLowerCase();
    allowedOrigins.add(`${proto}://${host}`);
    allowedOrigins.add(`https://${host}`);
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      allowedOrigins.add(`http://${host}`);
    }
  }

  return allowedOrigins.has(sourceOrigin);
}

async function enrichAuthWithAuthorRecord(
  authResult: AuthResult,
): Promise<AuthResult> {
  if (!authResult.authenticated || !authResult.user?.id) {
    return { ...authResult, permissions: [] };
  }

  try {
    const admin = getSupabaseAdminClient();
    let authorRow: {
      role?: string | null;
      is_admin?: boolean | null;
      active?: boolean | null;
      permissions?: unknown;
    } | null = null;

    const withPermissions = await admin
      .from("authors")
      .select("role, is_admin, active, permissions")
      .eq("id", authResult.user.id)
      .maybeSingle();

    if (
      withPermissions.error &&
      withPermissions.error.message?.toLowerCase().includes("permissions")
    ) {
      const legacyQuery = await admin
        .from("authors")
        .select("role, is_admin, active")
        .eq("id", authResult.user.id)
        .maybeSingle();
      authorRow = legacyQuery.data;
    } else if (!withPermissions.error) {
      authorRow = withPermissions.data;
    }

    if (!authorRow) {
      return {
        ...authResult,
        permissions:
          authResult.permissions && authResult.permissions.length > 0
            ? authResult.permissions
            : resolveEffectivePermissions(authResult.role, authResult.isAdmin),
      };
    }

    if (authorRow.active === false) {
      return {
        authenticated: false,
        user: null,
        role: null,
        profilePicture: null,
        isAdmin: false,
        permissions: [],
        error: "Account is deactivated",
      };
    }

    const mergedRole = authorRow.role || authResult.role;
    const mergedIsAdmin = Boolean(authorRow.is_admin ?? authResult.isAdmin);
    const mergedPermissions = resolveEffectivePermissions(
      mergedRole,
      mergedIsAdmin,
      authorRow.permissions,
    );

    return {
      ...authResult,
      role: mergedRole,
      isAdmin: mergedIsAdmin,
      permissions: mergedPermissions,
      user: {
        ...authResult.user,
        role: mergedRole || authResult.user.role,
        is_admin: mergedIsAdmin,
        active: true,
      },
    };
  } catch {
    return {
      ...authResult,
      permissions:
        authResult.permissions && authResult.permissions.length > 0
          ? authResult.permissions
          : resolveEffectivePermissions(authResult.role, authResult.isAdmin),
    };
  }
}

// Server-side auth check (for server components, server actions, and API routes)
export const checkAuthStatusServer = async (): Promise<AuthResult> => {
  const authUrl = getAuthUrl();

  if (!authUrl) {
    const isProdOrLive = await isProductionOrTechinikaHost();
    if (!isProdOrLive && process.env.ALLOW_PREVIEW_AUTH !== "false") {
      console.warn(
        "[checkAuthStatusServer] NEXT_PUBLIC_AUTH_URL not configured — using local development preview session",
      );
      return enrichAuthWithAuthorRecord({
        authenticated: true,
        user: {
          id: "00000000-0000-0000-0000-000000000001",
          email: "editor@techinika.com",
          role: "author",
          name: "Editorial Preview",
          active: true,
          is_admin: true,
          user_metadata: {
            full_name: "Editorial Preview",
          },
        },
        role: "author",
        profilePicture: null,
        isAdmin: true,
        permissions: [...ALL_PERMISSIONS],
      });
    }

    console.error("[checkAuthStatusServer] Auth URL not configured in production");
    return {
      authenticated: false,
      user: null,
      role: null,
      profilePicture: null,
      isAdmin: false,
      permissions: [],
      error: "Auth URL not configured",
    };
  }

  try {
    const parsedAuth = new URL(authUrl);
    if (
      process.env.NODE_ENV === "production" &&
      parsedAuth.protocol !== "https:"
    ) {
      console.error("[checkAuthStatusServer] Auth URL must use HTTPS in production");
      return {
        authenticated: false,
        user: null,
        role: null,
        profilePicture: null,
        isAdmin: false,
        error: "Invalid auth configuration",
      };
    }

    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();
    const accessToken = cookieStore.get("sb-access-token")?.value;

    const reqHeaders: Record<string, string> = {
      Accept: "application/json",
    };
    if (cookieHeader) {
      reqHeaders.Cookie = cookieHeader;
    }
    if (accessToken) {
      reqHeaders.Authorization = `Bearer ${accessToken}`;
    }

    const clientId =
      process.env.TECHINIKA_CLIENT_ID || getAuthClientId() || "";
    const userinfoUrl = new URL(`${authUrl}/api/apps/userinfo`);
    if (clientId) userinfoUrl.searchParams.set("client_id", clientId);

    let response = await fetch(userinfoUrl.toString(), {
      method: "GET",
      headers: reqHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (response.status === 404) {
      response = await fetch(`${authUrl}/api/auth/status`, {
        method: "GET",
        headers: reqHeaders,
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
    }

    // If an app client credential pair is configured and an access token cookie
    // is present, fall back to server-to-server /api/apps/token verification.
    if (
      !response.ok &&
      accessToken &&
      process.env.TECHINIKA_CLIENT_ID &&
      process.env.TECHINIKA_CLIENT_SECRET
    ) {
      response = await fetch(`${authUrl}/api/apps/token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Client-Id": process.env.TECHINIKA_CLIENT_ID,
          "X-Client-Secret": process.env.TECHINIKA_CLIENT_SECRET,
        },
        body: JSON.stringify({ access_token: accessToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
    }

    if (!response.ok) {
      throw new Error(`Auth check failed: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return enrichAuthWithAuthorRecord(normalizeAuthResponse(data));
  } catch (error) {
    return {
      authenticated: false,
      user: null,
      role: null,
      profilePicture: null,
      isAdmin: false,
      permissions: [],
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
};
