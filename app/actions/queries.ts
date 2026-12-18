"use server";

import { revalidatePath } from "next/cache";
import { checkAuthStatusServer, hasServerPermission } from "@/lib/auth-server";
import { getSupabaseAdminClient } from "@/supabase/supabase";

const ALLOWED_QUERY_STATUS = new Set(["pending", "replied"]);

export async function updateQueryFeedbackAction(
  id: number,
  feedback: string,
): Promise<boolean> {
  const auth = await checkAuthStatusServer();
  if (!hasServerPermission(auth, "queries.manage")) {
    throw new Error("Forbidden");
  }

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Invalid query ID");
  }
  if (!ALLOWED_QUERY_STATUS.has(feedback)) {
    throw new Error("Invalid query status");
  }

  const { error } = await getSupabaseAdminClient()
    .from("querries")
    .update({ feedback })
    .eq("id", id);

  if (error) {
    console.error("Error updating query status:", error);
    return false;
  }

  revalidatePath("/queries");
  return true;
}

export async function deleteQueryAction(id: number): Promise<boolean> {
  const auth = await checkAuthStatusServer();
  if (!hasServerPermission(auth, "queries.manage")) {
    throw new Error("Forbidden");
  }

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Invalid query ID");
  }

  const { error } = await getSupabaseAdminClient()
    .from("querries")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error deleting query:", error);
    return false;
  }

  revalidatePath("/queries");
  return true;
}
