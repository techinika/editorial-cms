import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { UUID_RE } from "@/lib/article-validation";
import {
  deleteArticleAdmin,
  updateArticleAdmin,
} from "@/supabase/modules/articlesAdmin";
import { getSupabaseAdminClient } from "@/supabase/supabase";

type BulkAction = "publish" | "unpublish" | "delete";

export async function POST(request: NextRequest) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const action = body?.action as BulkAction | undefined;
    const rawIds = Array.isArray(body?.ids) ? body.ids : [];

    if (action !== "publish" && action !== "unpublish" && action !== "delete") {
      return NextResponse.json({ error: "Invalid bulk action" }, { status: 400 });
    }

    const ids: string[] = Array.from(
      new Set<string>(
        rawIds.filter((v: unknown): v is string => typeof v === "string" && UUID_RE.test(v)),
      ),
    ).slice(0, 50);

    if (ids.length === 0) {
      return NextResponse.json({ error: "Select at least one valid article" }, { status: 400 });
    }

    if (
      (action === "publish" || action === "unpublish") &&
      !hasServerPermission(authResult, "articles.publish")
    ) {
      return NextResponse.json(
        { error: "You do not have permission to publish or unpublish articles" },
        { status: 403 },
      );
    }

    const admin = getSupabaseAdminClient();
    const { data: rows, error } = await admin
      .from("articles")
      .select("id, author_id, status")
      .in("id", ids);

    if (error || !rows) {
      return NextResponse.json({ error: "Failed to verify articles" }, { status: 500 });
    }

    const isAdmin = isAdminOnly(authResult);
    const canEditAny = hasServerPermission(authResult, "articles.edit_any");
    const canDeleteAny = hasServerPermission(authResult, "articles.delete");
    const actor = {
      id: authResult.user.id,
      name:
        authResult.user.name ||
        authResult.user.user_metadata?.full_name ||
        authResult.user.email ||
        "Editor",
    };

    let updatedCount = 0;
    let skippedCount = 0;

    for (const row of rows) {
      const isOwner = row.author_id === authResult.user.id;
      const allowed =
        action === "delete"
          ? isOwner || isAdmin || canDeleteAny
          : isOwner || isAdmin || canEditAny;

      if (!allowed) {
        skippedCount += 1;
        continue;
      }

      if (action === "delete") {
        const ok = await deleteArticleAdmin(row.id);
        if (ok) updatedCount += 1;
        else skippedCount += 1;
      } else if (action === "publish") {
        const res = await updateArticleAdmin(
          row.id,
          { status: "published", scheduled_at: null },
          actor,
          { changeNote: "Bulk published" },
        );
        if (res) updatedCount += 1;
        else skippedCount += 1;
      } else {
        const res = await updateArticleAdmin(
          row.id,
          { status: "draft" },
          actor,
          { changeNote: "Bulk moved to draft" },
        );
        if (res) updatedCount += 1;
        else skippedCount += 1;
      }
    }

    if (updatedCount === 0 && skippedCount > 0) {
      return NextResponse.json(
        { error: "You do not have permission to modify the selected articles" },
        { status: 403 },
      );
    }

    return NextResponse.json({ updatedCount, skippedCount });
  } catch (error) {
    console.error("POST /api/articles/bulk error:", error);
    return NextResponse.json(
      { error: "Failed to run bulk action" },
      { status: 500 },
    );
  }
}
