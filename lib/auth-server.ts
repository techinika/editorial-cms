import { cookies } from "next/headers";
import { AuthResult } from "./auth";
import { redirect } from "next/navigation";

export const getAuthUrl = (): string => {
  return process.env.NEXT_PUBLIC_AUTH_URL || "";
};

export const getBaseUrl = (): string => {
  return process.env.NEXT_PUBLIC_BASE_URL || "";
};

// Check if user is authenticated as author, redirect if not
export const requireAuthor = (
  authResult: AuthResult,
  redirectPath?: string,
): void => {
  if (!authResult.authenticated || authResult.role !== "author") {
    const authUrl = getAuthUrl();
    const baseUrl = getBaseUrl() || "http://localhost:3001";
    const destination = redirectPath || "/";
    const loginUrl = `${authUrl}/status?redirect=${encodeURIComponent(baseUrl)}${destination}`;
    redirect(loginUrl);
  }
};

// API-route guard: authenticated AND an author (or platform admin).
// Route handlers must reject (403) when this returns false.
export const isAuthorizedEditor = (authResult: AuthResult): boolean => {
  return !!authResult.authenticated && (authResult.role === "author" || !!authResult.isAdmin);
};

// Admin-only guard for the editorial back-office (ideas, partners).
// Separate from isAuthorizedEditor on purpose: an author can write articles but
// must not be able to reassign other people's pitches or edit the partner list.
export const isAdminOnly = (authResult: AuthResult): boolean => {
  return !!authResult.authenticated && !!authResult.isAdmin;
};

// Redirect variant of isAdminOnly, for server components.
export const requireAdmin = (
  authResult: AuthResult,
  redirectPath?: string,
): void => {
  if (!isAdminOnly(authResult)) {
    const authUrl = getAuthUrl();
    const baseUrl = getBaseUrl() || "http://localhost:3001";
    const destination = redirectPath || "/";
    const loginUrl = `${authUrl}/status?redirect=${encodeURIComponent(baseUrl)}${destination}`;
    redirect(loginUrl);
  }
};

// Redirect variant of isAuthorizedEditor, for pages that both authors and admins
// need. Unlike requireAuthor this admits a platform admin whose role isn't
// literally "author", which is what an editor-level page wants.
export const requireEditor = (
  authResult: AuthResult,
  redirectPath?: string,
): void => {
  if (!isAuthorizedEditor(authResult)) {
    const authUrl = getAuthUrl();
    const baseUrl = getBaseUrl() || "http://localhost:3001";
    const destination = redirectPath || "/";
    const loginUrl = `${authUrl}/status?redirect=${encodeURIComponent(baseUrl)}${destination}`;
    redirect(loginUrl);
  }
};

// Server-side auth check (for server components)
export const checkAuthStatusServer = async (): Promise<AuthResult> => {
  const authUrl = getAuthUrl();
  
  if (!authUrl) {
    console.warn("[checkAuthStatusServer] NEXT_PUBLIC_AUTH_URL not configured — using local preview session");
    return {
      authenticated: true,
      user: {
        id: "00000000-0000-0000-0000-000000000001",
        email: "editor@techinika.com",
        role: "author",
        user_metadata: {
          full_name: "Editorial Preview",
        },
      },
      role: "author",
      profilePicture: null,
      isAdmin: true,
    };
  }

  try {
    // Get cookies from the current request
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();

    // Call the auth app directly with cookies
    const response = await fetch(`${authUrl}/api/auth/status`, {
      method: "GET",
      headers: {
        "cookie": cookieHeader,
        "Authorization": `Bearer ${cookieStore.get("sb-access-token")?.value || ""}`,
        "Accept": "application/json",
      },
      credentials: "include",
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Auth check failed: ${response.statusText}`);
    }

    const data = await response.json();
    
    return {
      authenticated: data.authenticated || false,
      user: data.user || null,
      role: data.role || null,
      profilePicture: data.profilePicture || null,
      isAdmin: data.isAdmin || false,
    };
  } catch (error) {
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
