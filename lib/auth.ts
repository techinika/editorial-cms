import {
  ALL_PERMISSIONS,
  isValidPermissionKey,
  PermissionKey,
  resolveEffectivePermissions,
} from "./permissions";

export type { PermissionKey };

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: string;
  name?: string;
  username?: string;
  active?: boolean;
  is_admin?: boolean;
  image_url?: string | null;
  user_metadata: {
    full_name?: string;
    avatar_url?: string;
    [key: string]: unknown;
  };
}

export interface AuthResult {
  authenticated: boolean;
  user: AuthenticatedUser | null;
  role: string | null;
  profilePicture: string | null;
  isAdmin: boolean;
  permissions?: PermissionKey[];
  error?: string;
}

const EDITORIAL_ROLES = new Set(["author", "manager", "admin"]);

export const getAuthUrl = (): string => {
  return (process.env.NEXT_PUBLIC_AUTH_URL || "").replace(/\/+$/, "");
};

export const getAuthClientId = (): string => {
  return process.env.NEXT_PUBLIC_TECHINIKA_CLIENT_ID || "";
};

export const getAuthSignInUrl = (redirectTo?: string): string => {
  const authUrl = getAuthUrl();
  if (!authUrl) return "/";
  const target =
    redirectTo ?? (typeof window !== "undefined" ? window.location.href : "");
  return target
    ? `${authUrl}/?redirect=${encodeURIComponent(target)}`
    : `${authUrl}/`;
};

export const getAuthAccountUrl = (): string => {
  const authUrl = getAuthUrl();
  return authUrl ? `${authUrl}/status` : "/";
};

export const getAuthSignOutUrl = (redirectOrigin?: string): string => {
  const authUrl = getAuthUrl();
  if (!authUrl) return "/";
  const origin =
    redirectOrigin ??
    (typeof window !== "undefined" ? window.location.origin : "");
  return origin
    ? `${authUrl}/signout?redirect=${encodeURIComponent(origin)}`
    : `${authUrl}/signout`;
};

export const isEditorRole = (authResult?: AuthResult | null): boolean => {
  if (!authResult?.authenticated || !authResult.user) return false;
  if (authResult.user.active === false) return false;
  const role = (authResult.role || "").toLowerCase();
  return EDITORIAL_ROLES.has(role) || !!authResult.isAdmin;
};

export const isChiefEditorOrAdminRole = (
  authResult?: AuthResult | null,
): boolean => {
  if (!authResult?.authenticated || !authResult.user) return false;
  if (authResult.user.active === false) return false;
  const role = (authResult.role || "").toLowerCase();
  return role === "manager" || role === "admin" || !!authResult.isAdmin;
};

export const isAdminRole = (authResult?: AuthResult | null): boolean => {
  if (!authResult?.authenticated || !authResult.user) return false;
  if (authResult.user.active === false) return false;
  const role = (authResult.role || "").toLowerCase();
  return !!authResult.isAdmin || role === "admin";
};

export const hasPermission = (
  authResult: AuthResult | null | undefined,
  permission: PermissionKey,
): boolean => {
  if (!authResult?.authenticated || !authResult.user) return false;
  if (authResult.user.active === false) return false;
  if (isAdminRole(authResult)) return true;
  if (Array.isArray(authResult.permissions)) {
    return authResult.permissions.includes(permission);
  }
  return resolveEffectivePermissions(authResult.role, authResult.isAdmin).includes(
    permission,
  );
};

/**
 * Normalizes responses from both auth.techinika.com's documented
 * `/api/apps/userinfo` endpoint and the legacy `/api/auth/status` shape.
 */
export function normalizeAuthResponse(raw: unknown): AuthResult {
  const empty: AuthResult = {
    authenticated: false,
    user: null,
    role: null,
    profilePicture: null,
    isAdmin: false,
    permissions: [],
  };

  if (!raw || typeof raw !== "object") return empty;
  const data = raw as Record<string, unknown>;
  if (!data.authenticated) {
    return {
      ...empty,
      error: typeof data.error === "string" ? data.error : undefined,
    };
  }

  const rawUser =
    data.user && typeof data.user === "object"
      ? (data.user as Record<string, unknown>)
      : null;

  if (!rawUser || typeof rawUser.id !== "string" || !rawUser.id) {
    return { ...empty, error: "Invalid user session payload" };
  }

  if (rawUser.active === false || data.isActive === false) {
    return { ...empty, error: "Account is deactivated" };
  }

  const existingMeta =
    rawUser.user_metadata && typeof rawUser.user_metadata === "object"
      ? (rawUser.user_metadata as Record<string, unknown>)
      : {};

  const topName = typeof data.name === "string" ? data.name : undefined;
  const topUsername = typeof data.username === "string" ? data.username : undefined;
  const topEmail = typeof data.email === "string" ? data.email : undefined;

  const fullName =
    (typeof existingMeta.full_name === "string" && existingMeta.full_name) ||
    (typeof rawUser.name === "string" && rawUser.name) ||
    topName ||
    (typeof rawUser.username === "string" && rawUser.username) ||
    topUsername ||
    undefined;

  const profilePicture =
    (typeof data.profilePicture === "string" && data.profilePicture) ||
    (typeof rawUser.image_url === "string" && rawUser.image_url) ||
    (typeof existingMeta.avatar_url === "string" && existingMeta.avatar_url) ||
    null;

  const role =
    (typeof data.role === "string" && data.role) ||
    (typeof rawUser.role === "string" && rawUser.role) ||
    null;

  const isAdmin = Boolean(
    data.isAdmin ?? rawUser.is_admin ?? (role && role.toLowerCase() === "admin"),
  );

  const permissions = Array.isArray(data.permissions)
    ? data.permissions.filter(isValidPermissionKey)
    : resolveEffectivePermissions(role, isAdmin, rawUser.permissions);

  const isActive =
    typeof rawUser.active === "boolean"
      ? rawUser.active
      : typeof data.isActive === "boolean"
        ? data.isActive
        : true;

  const emailConfirmedAt =
    typeof rawUser.email_confirmed_at === "string"
      ? rawUser.email_confirmed_at
      : typeof existingMeta.email_confirmed_at === "string"
        ? existingMeta.email_confirmed_at
        : undefined;

  const user: AuthenticatedUser = {
    id: rawUser.id,
    email: typeof rawUser.email === "string" ? rawUser.email : topEmail || "",
    role: role || "",
    name: typeof rawUser.name === "string" ? rawUser.name : fullName,
    username:
      typeof rawUser.username === "string" ? rawUser.username : topUsername,
    active: isActive,
    is_admin: isAdmin,
    image_url: profilePicture,
    user_metadata: {
      ...existingMeta,
      full_name: fullName,
      avatar_url: profilePicture || undefined,
      ...(emailConfirmedAt ? { email_confirmed_at: emailConfirmedAt } : {}),
      ...(rawUser.email_verified === true ? { email_verified: true } : {}),
    },
  };

  return {
    authenticated: true,
    user,
    role,
    profilePicture,
    isAdmin,
    permissions,
  };
}

export async function fetchAuthSession(options: {
  authUrl: string;
  clientId?: string;
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
  timeoutMs?: number;
}): Promise<{
  result: AuthResult;
  lastStatus: number | null;
  lastEndpoint: string | null;
}> {
  const { authUrl, clientId, headers, credentials, timeoutMs = 5000 } = options;
  const userinfoUrl = new URL(`${authUrl}/api/apps/userinfo`);
  if (clientId) userinfoUrl.searchParams.set("client_id", clientId);

  const endpoints = [
    { name: "/api/auth/status", url: `${authUrl}/api/auth/status` },
    { name: "/api/apps/userinfo", url: userinfoUrl.toString() },
  ];

  let lastStatus: number | null = null;
  let lastEndpoint: string | null = null;
  let lastError: string | undefined;

  for (const endpoint of endpoints) {
    lastEndpoint = endpoint.name;
    try {
      const response = await fetch(endpoint.url, {
        method: "GET",
        headers,
        credentials,
        cache: "no-store",
        signal:
          typeof AbortSignal !== "undefined" &&
          typeof AbortSignal.timeout === "function"
            ? AbortSignal.timeout(timeoutMs)
            : undefined,
      });
      lastStatus = response.status;

      if (!response.ok) {
        lastError = `${endpoint.name} returned ${response.status} ${response.statusText}`.trim();
        continue;
      }

      const data = await response.json();
      const normalized = normalizeAuthResponse(data);
      if (
        normalized.authenticated ||
        normalized.error === "Account is deactivated"
      ) {
        return { result: normalized, lastStatus, lastEndpoint };
      }
      lastError = normalized.error || "Not authenticated";
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Unknown error";
    }
  }

  return {
    result: {
      authenticated: false,
      user: null,
      role: null,
      profilePicture: null,
      isAdmin: false,
      permissions: [],
      error: lastError,
    },
    lastStatus,
    lastEndpoint,
  };
}

// Client-side auth check (for client components)
export const checkAuthStatus = async (): Promise<AuthResult> => {
  const authUrl = getAuthUrl();

  if (!authUrl) {
    const isLocalDev =
      process.env.NODE_ENV === "development" &&
      typeof window !== "undefined" &&
      !window.location.hostname.endsWith("techinika.com");

    if (isLocalDev) {
      console.warn("Auth URL not configured — using local development preview session");
      return {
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
      };
    }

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
    const { result } = await fetchAuthSession({
      authUrl,
      clientId: getAuthClientId(),
      headers: { Accept: "application/json" },
      credentials: "include",
    });
    return result;
  } catch (error) {
    console.error("Error checking auth status:", error);
    return {
      authenticated: false,
      user: null,
      role: null,
      profilePicture: null,
      isAdmin: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
};

export const logout = async (): Promise<void> => {
  const authUrl = getAuthUrl();

  if (!authUrl) return;

  try {
    await fetch(`${authUrl}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch (error) {
    console.error("Error logging out:", error);
  }
};
