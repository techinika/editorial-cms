"use server";

import { revalidatePath } from "next/cache";
import { checkAuthStatusServer, isAdminOnly } from "@/lib/auth-server";
import { getSupabaseAdminClient } from "@/supabase/supabase";
import {
  AuthorPermissionsOverride,
  normalizePermissionsOverride,
  ROLE_DEFAULT_PERMISSIONS,
} from "@/lib/permissions";
import type { Author } from "@/types/author";
import type { UserCompany } from "@/types/user-company";

const ALLOWED_ROLES = new Set(["author", "manager", "undecided", "reader"]);
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertValidId(value: string, label: string): void {
  if (!value || typeof value !== "string" || !UUID_RE.test(value.trim())) {
    throw new Error(`Invalid ${label}`);
  }
}

function isMissingPermissionsColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    Boolean(error.message && error.message.toLowerCase().includes("permissions"))
  );
}

export async function getAuthorsManagementDataAction(search?: string): Promise<{
  authors: Author[];
  companyRequests: UserCompany[];
  verifiedCompanies: UserCompany[];
  permissionsSchemaReady: boolean;
}> {
  const auth = await checkAuthStatusServer();
  if (!isAdminOnly(auth)) {
    throw new Error("Admin access required");
  }

  const admin = getSupabaseAdminClient();
  let permissionsSchemaReady = true;

  let authorQuery = admin
    .from("authors")
    .select(
      `
      *,
      imageAsset:assets!image_ref (id, url)
    `,
    )
    .order("name", { ascending: true });

  if (search && search.trim()) {
    const q = search.trim();
    authorQuery = authorQuery.or(`name.ilike.%${q}%,username.ilike.%${q}%`);
  }

  const [authorsRes, requestsRes, verifiedRes] = await Promise.all([
    authorQuery,
    admin
      .from("user_company")
      .select(
        `
        *,
        company:featured_startups (id, name, slug, image_ref, image:assets!image_ref(id, url)),
        addedByUser:authors!added_by (id, name)
      `,
      )
      .in("status", ["confirmation_pending", "pending"])
      .order("created_at", { ascending: false }),
    admin
      .from("user_company")
      .select(
        `
        *,
        company:featured_startups (id, name, slug, image_ref, image:assets!image_ref(id, url)),
        addedByUser:authors!added_by (id, name)
      `,
      )
      .eq("status", "accepted")
      .eq("verified", true)
      .order("created_at", { ascending: false }),
  ]);

  const rawAuthors = (authorsRes.data as unknown as Author[]) || [];
  if (rawAuthors.length > 0 && !Object.prototype.hasOwnProperty.call(rawAuthors[0], "permissions")) {
    permissionsSchemaReady = false;
  }

  return {
    authors: rawAuthors,
    companyRequests: (requestsRes.data as unknown as UserCompany[]) || [],
    verifiedCompanies: (verifiedRes.data as unknown as UserCompany[]) || [],
    permissionsSchemaReady,
  };
}

export async function createAuthorAction(input: {
  id: string;
  name: string;
  username?: string;
  title?: string;
  role: string;
  isAdmin?: boolean;
  active?: boolean;
}): Promise<{ ok: boolean; author?: Author; error?: string }> {
  const auth = await checkAuthStatusServer();
  if (!isAdminOnly(auth)) {
    throw new Error("Admin access required");
  }

  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid request" };
  }

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!UUID_RE.test(id)) {
    return { ok: false, error: "User ID must be a valid UUID from auth.techinika.com" };
  }

  const name = typeof input.name === "string" ? input.name.trim().slice(0, 120) : "";
  if (!name) {
    return { ok: false, error: "Name is required" };
  }

  const role = typeof input.role === "string" ? input.role.trim() : "";
  if (!ALLOWED_ROLES.has(role)) {
    return { ok: false, error: "Invalid role selected" };
  }

  const username =
    typeof input.username === "string" && input.username.trim()
      ? input.username.trim().slice(0, 80)
      : null;
  const title =
    typeof input.title === "string" && input.title.trim()
      ? input.title.trim().slice(0, 100)
      : null;

  const { data, error } = await getSupabaseAdminClient()
    .from("authors")
    .insert({
      id,
      name,
      username,
      title,
      role,
      lang: "en",
      is_admin: Boolean(input.isAdmin),
      active: input.active !== false,
    })
    .select(
      `
      *,
      imageAsset:assets!image_ref (id, url)
    `,
    )
    .single();

  if (error) {
    console.error("Error creating author:", error);
    return { ok: false, error: error.message || "Failed to create team member" };
  }

  revalidatePath("/authors");
  return { ok: true, author: data as unknown as Author };
}

export async function updateAuthorRoleAction(
  authorId: string,
  role: string,
): Promise<boolean> {
  const auth = await checkAuthStatusServer();
  if (!isAdminOnly(auth)) {
    throw new Error("Admin access required");
  }
  assertValidId(authorId, "author ID");
  if (typeof role !== "string" || !ALLOWED_ROLES.has(role)) {
    throw new Error("Invalid role");
  }

  const { error } = await getSupabaseAdminClient()
    .from("authors")
    .update({ role })
    .eq("id", authorId);

  if (error) {
    console.error("Error updating author role:", error);
    return false;
  }

  revalidatePath("/authors");
  return true;
}

export async function updateAuthorPermissionsAction(
  authorId: string,
  override: AuthorPermissionsOverride | null,
): Promise<{
  ok: boolean;
  migrationRequired?: boolean;
  error?: string;
}> {
  const auth = await checkAuthStatusServer();
  if (!isAdminOnly(auth)) {
    throw new Error("Admin access required");
  }
  assertValidId(authorId, "author ID");

  const admin = getSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from("authors")
    .select("role, is_admin")
    .eq("id", authorId)
    .single();

  if (fetchErr || !existing) {
    return { ok: false, error: "Team member not found" };
  }

  let payload: AuthorPermissionsOverride | null = null;
  if (override !== null) {
    const normalized = normalizePermissionsOverride(override);
    const defaults = new Set(
      ROLE_DEFAULT_PERMISSIONS[(existing.role || "").toLowerCase()] || [],
    );
    const granted = normalized.granted.filter((k) => !defaults.has(k));
    const revoked = normalized.revoked.filter((k) => defaults.has(k));
    payload = granted.length > 0 || revoked.length > 0 ? { granted, revoked } : null;
  }

  const { error } = await admin
    .from("authors")
    .update({ permissions: payload })
    .eq("id", authorId);

  if (error) {
    if (isMissingPermissionsColumn(error)) {
      return {
        ok: false,
        migrationRequired: true,
        error: "Database migration required to store per-user permission overrides.",
      };
    }
    console.error("Error updating author permissions:", error);
    return { ok: false, error: "Failed to save permissions" };
  }

  revalidatePath("/authors");
  return { ok: true };
}

export async function toggleAuthorAdminAction(
  authorId: string,
  isAdmin: boolean,
): Promise<boolean> {
  const auth = await checkAuthStatusServer();
  if (!isAdminOnly(auth)) {
    throw new Error("Admin access required");
  }
  assertValidId(authorId, "author ID");
  if (typeof isAdmin !== "boolean") {
    throw new Error("Invalid admin flag");
  }
  if (auth.user?.id === authorId && !isAdmin) {
    throw new Error("Cannot remove your own admin access");
  }

  const { error } = await getSupabaseAdminClient()
    .from("authors")
    .update({ is_admin: isAdmin })
    .eq("id", authorId);

  if (error) {
    console.error("Error toggling admin:", error);
    return false;
  }

  revalidatePath("/authors");
  return true;
}

export async function toggleAuthorActiveAction(
  authorId: string,
  active: boolean,
): Promise<boolean> {
  const auth = await checkAuthStatusServer();
  if (!isAdminOnly(auth)) {
    throw new Error("Admin access required");
  }
  assertValidId(authorId, "author ID");
  if (typeof active !== "boolean") {
    throw new Error("Invalid active flag");
  }
  if (auth.user?.id === authorId && !active) {
    throw new Error("Cannot deactivate your own account");
  }

  const { error } = await getSupabaseAdminClient()
    .from("authors")
    .update({ active })
    .eq("id", authorId);

  if (error) {
    console.error("Error toggling active:", error);
    return false;
  }

  revalidatePath("/authors");
  return true;
}

export async function approveUserCompanyAction(
  userCompanyId: string,
): Promise<boolean> {
  const auth = await checkAuthStatusServer();
  if (!isAdminOnly(auth)) {
    throw new Error("Admin access required");
  }
  assertValidId(userCompanyId, "company request ID");

  const { error } = await getSupabaseAdminClient()
    .from("user_company")
    .update({
      status: "accepted",
      verified: true,
    })
    .eq("id", userCompanyId);

  if (error) {
    console.error("Error approving user company:", error);
    return false;
  }

  revalidatePath("/authors");
  return true;
}

export async function rejectUserCompanyAction(
  userCompanyId: string,
): Promise<boolean> {
  const auth = await checkAuthStatusServer();
  if (!isAdminOnly(auth)) {
    throw new Error("Admin access required");
  }
  assertValidId(userCompanyId, "company request ID");

  const { error } = await getSupabaseAdminClient()
    .from("user_company")
    .update({
      status: "rejected",
    })
    .eq("id", userCompanyId);

  if (error) {
    console.error("Error rejecting user company:", error);
    return false;
  }

  revalidatePath("/authors");
  return true;
}
