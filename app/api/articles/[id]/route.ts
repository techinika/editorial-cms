import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isAuthorizedEditor,
  isChiefEditorOrAdmin,
} from "@/lib/auth-server";
import { UUID_RE, validateArticleInput } from "@/lib/article-validation";
import {
  deleteArticleAdmin,
  getArticleAdminById,
  updateArticleAdmin,
} from "@/supabase/modules/articlesAdmin";
import { getSupabaseAdminClient } from "@/supabase/supabase";

async function isArticleContributor(articleId: string, userId: string): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  const { data } = await admin
    .from("article_contributors")
    .select("id")
    .eq("article_id", articleId)
    .eq("author_id", userId)
    .maybeSingle();
  return Boolean(data);
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid article ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const article = await getArticleAdminById(id);
    if (!article) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const isOwner = article.author?.id === authResult.user.id;
    const isContributor = !isOwner && (await isArticleContributor(id, authResult.user.id));
    if (
      !isOwner &&
      !isContributor &&
      !isChiefEditorOrAdmin(authResult) &&
      !hasServerPermission(authResult, "articles.edit_any") &&
      !hasServerPermission(authResult, "feedback.review")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({ article });
  } catch (error) {
    console.error("GET /api/articles/[id] error:", error);
    return NextResponse.json({ error: "Failed to fetch article" }, { status: 500 });
  }
}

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
      return NextResponse.json({ error: "Invalid article ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const existing = await getArticleAdminById(id);
    if (!existing) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const isOwner = existing.author?.id === authResult.user.id;
    const canEdit =
      isOwner ||
      isAdminOnly(authResult) ||
      hasServerPermission(authResult, "articles.edit_any");

    if (!canEdit) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = validateArticleInput(body, { partial: true });
    if (!parsed.valid) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Validation failed", errors: parsed.errors },
        { status: 400 },
      );
    }

    const value = parsed.value;
    const isPublishingOrScheduling =
      (value.status === "published" && existing.status !== "published") ||
      (existing.status === "published" && value.status && value.status !== "published") ||
      (value.scheduled_at !== undefined && value.scheduled_at !== null && value.scheduled_at !== existing.scheduled_at);

    if (
      isPublishingOrScheduling &&
      !hasServerPermission(authResult, "articles.publish")
    ) {
      return NextResponse.json(
        { error: "You do not have permission to publish, unpublish, or schedule articles" },
        { status: 403 },
      );
    }

    const actor = {
      id: authResult.user.id,
      name:
        authResult.user.name ||
        authResult.user.user_metadata?.full_name ||
        authResult.user.email ||
        "Editor",
    };

    const updated = await updateArticleAdmin(id, value, actor, {
      autosave: parsed.autosave,
      changeNote: parsed.changeNote,
    });

    if (!updated) {
      return NextResponse.json({ error: "Failed to update article" }, { status: 500 });
    }

    return NextResponse.json({ article: updated });
  } catch (error) {
    console.error("PATCH /api/articles/[id] error:", error);
    return NextResponse.json({ error: "Failed to update article" }, { status: 500 });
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
      return NextResponse.json({ error: "Invalid article ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const existing = await getArticleAdminById(id);
    if (!existing) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const isOwner = existing.author?.id === authResult.user.id;
    const canDelete =
      isOwner ||
      isAdminOnly(authResult) ||
      hasServerPermission(authResult, "articles.delete");

    if (!canDelete) {
      return NextResponse.json(
        { error: "You do not have permission to delete this article" },
        { status: 403 },
      );
    }

    const ok = await deleteArticleAdmin(id);
    if (!ok) {
      return NextResponse.json({ error: "Failed to delete article" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/articles/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete article" }, { status: 500 });
  }
}
