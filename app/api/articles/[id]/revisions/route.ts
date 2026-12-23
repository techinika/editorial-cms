import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isAuthorizedEditor,
  isChiefEditorOrAdmin,
} from "@/lib/auth-server";
import { UUID_RE } from "@/lib/article-validation";
import {
  createArticleRevisionSnapshot,
  listArticleRevisions,
  restoreArticleRevision,
} from "@/supabase/modules/revisions";
import { getSupabaseAdminClient } from "@/supabase/supabase";
import type { Article } from "@/types/article";

async function checkArticleAccess(articleId: string, userId: string) {
  const admin = getSupabaseAdminClient();
  const [{ data: article }, { data: contributor }] = await Promise.all([
    admin.from("articles").select("*").eq("id", articleId).maybeSingle(),
    admin
      .from("article_contributors")
      .select("id")
      .eq("article_id", articleId)
      .eq("author_id", userId)
      .maybeSingle(),
  ]);
  return {
    article: (article as Article | null) ?? null,
    isContributor: Boolean(contributor),
  };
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

    const { article, isContributor } = await checkArticleAccess(id, authResult.user.id);
    if (!article) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const isOwner = article.author_id === authResult.user.id;
    if (
      !isOwner &&
      !isContributor &&
      !isChiefEditorOrAdmin(authResult) &&
      !hasServerPermission(authResult, "articles.edit_any") &&
      !hasServerPermission(authResult, "feedback.review")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const result = await listArticleRevisions(id);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/articles/[id]/revisions error:", error);
    return NextResponse.json({ error: "Failed to load revisions" }, { status: 500 });
  }
}

export async function POST(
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

    const { article } = await checkArticleAccess(id, authResult.user.id);
    if (!article) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const isOwner = article.author_id === authResult.user.id;
    const canEdit =
      isOwner ||
      isAdminOnly(authResult) ||
      hasServerPermission(authResult, "articles.edit_any");

    if (!canEdit) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const actor = {
      id: authResult.user.id,
      name:
        authResult.user.name ||
        authResult.user.user_metadata?.full_name ||
        authResult.user.email ||
        "Editor",
    };

    const body = await request.json().catch(() => null);
    const action = body?.action;

    if (action === "restore") {
      const revisionId = body?.revisionId;
      if (typeof revisionId !== "string" || !UUID_RE.test(revisionId)) {
        return NextResponse.json({ error: "Invalid revision ID" }, { status: 400 });
      }
      const restored = await restoreArticleRevision(id, revisionId, actor);
      if (restored.error || !restored.article) {
        return NextResponse.json(
          { error: restored.error || "Failed to restore revision" },
          { status: 400 },
        );
      }
      return NextResponse.json(restored);
    }

    if (action === "checkpoint") {
      const changeNote =
        typeof body?.changeNote === "string" && body.changeNote.trim()
          ? body.changeNote.trim().slice(0, 140)
          : "Manual checkpoint";
      const revision = await createArticleRevisionSnapshot(article, actor, {
        changeNote,
        force: true,
      });
      if (!revision) {
        return NextResponse.json(
          { error: "Unable to create checkpoint (ensure version history migration is applied)" },
          { status: 500 },
        );
      }
      return NextResponse.json({ revision }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/articles/[id]/revisions error:", error);
    return NextResponse.json({ error: "Failed to process revision action" }, { status: 500 });
  }
}
