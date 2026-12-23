import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { UUID_RE, validateAssetInput } from "@/lib/article-validation";
import {
  deleteAssetAdmin,
  getAssetAdminById,
  updateAssetAdmin,
} from "@/supabase/modules/assetsAdmin";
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
      return NextResponse.json({ error: "Invalid asset ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const existing = await getAssetAdminById(id);
    if (!existing) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    const assignType = body?.assignType as "article" | "author" | undefined;
    const targetId = body?.targetId as string | undefined;

    if (assignType) {
      if (!targetId || !UUID_RE.test(targetId)) {
        return NextResponse.json({ error: "Valid targetId is required" }, { status: 400 });
      }
      const admin = getSupabaseAdminClient();
      const canManageAll =
        isAdminOnly(authResult) ||
        hasServerPermission(authResult, "assets.manage_all");

      if (assignType === "article") {
        const { data: art } = await admin
          .from("articles")
          .select("id, author_id")
          .eq("id", targetId)
          .maybeSingle();
        if (!art) {
          return NextResponse.json({ error: "Article not found" }, { status: 404 });
        }
        const canEditTarget =
          art.author_id === authResult.user.id ||
          canManageAll ||
          hasServerPermission(authResult, "articles.edit_any");
        if (!canEditTarget) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        const { error } = await admin
          .from("articles")
          .update({ thumbnail_id: id, image: null })
          .eq("id", targetId);
        if (error) {
          return NextResponse.json({ error: "Failed to assign thumbnail" }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      if (assignType === "author") {
        const canEditAuthor =
          targetId === authResult.user.id ||
          isAdminOnly(authResult) ||
          hasServerPermission(authResult, "contributors.manage");
        if (!canEditAuthor) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        const { error } = await admin
          .from("authors")
          .update({ image_ref: id })
          .eq("id", targetId);
        if (error) {
          return NextResponse.json({ error: "Failed to assign author avatar" }, { status: 500 });
        }
        return NextResponse.json({ success: true });
      }

      return NextResponse.json({ error: "Invalid assignment type" }, { status: 400 });
    }

    const canModify =
      existing.author_id === authResult.user.id ||
      isAdminOnly(authResult) ||
      hasServerPermission(authResult, "assets.manage_all");

    if (!canModify) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const parsed = validateAssetInput(body, { partial: true });
    if (!parsed.valid) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Invalid asset details" },
        { status: 400 },
      );
    }

    const updated = await updateAssetAdmin(id, parsed.value);
    if (!updated) {
      return NextResponse.json({ error: "Failed to update asset" }, { status: 500 });
    }

    return NextResponse.json({ asset: updated });
  } catch (error) {
    console.error("PATCH /api/assets/[id] error:", error);
    return NextResponse.json({ error: "Failed to update asset" }, { status: 500 });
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
      return NextResponse.json({ error: "Invalid asset ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const existing = await getAssetAdminById(id);
    if (!existing) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const canDelete =
      existing.author_id === authResult.user.id ||
      isAdminOnly(authResult) ||
      hasServerPermission(authResult, "assets.manage_all");

    if (!canDelete) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const ok = await deleteAssetAdmin(id);
    if (!ok) {
      return NextResponse.json({ error: "Failed to delete asset" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/assets/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete asset" }, { status: 500 });
  }
}
