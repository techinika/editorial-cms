import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { UUID_RE, validateCategoryInput } from "@/lib/article-validation";
import { getSupabaseAdminClient } from "@/supabase/supabase";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (
      !isAuthorizedEditor(authResult) ||
      !hasServerPermission(authResult, "categories.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = validateCategoryInput(body, true);
    if (!parsed.valid) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Invalid category" },
        { status: 400 },
      );
    }

    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("categories")
      .update({
        ...(parsed.value.name !== undefined ? { name: parsed.value.name } : {}),
        ...(parsed.value.description !== undefined
          ? { description: parsed.value.description }
          : {}),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      console.error("PATCH /api/categories/[id] error:", error);
      return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
    }

    return NextResponse.json({ category: data });
  } catch (error) {
    console.error("PATCH /api/categories/[id] unexpected error:", error);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (
      !isAuthorizedEditor(authResult) ||
      !hasServerPermission(authResult, "categories.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const admin = getSupabaseAdminClient();
    const { error } = await admin.from("categories").delete().eq("id", id);

    if (error) {
      console.error("DELETE /api/categories/[id] error:", error);
      return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/categories/[id] unexpected error:", error);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
