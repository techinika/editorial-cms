import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { UUID_RE, validateArticleInput } from "@/lib/article-validation";
import {
  createArticleAdmin,
  listArticlesAdmin,
  type ArticleQueryParams,
  type ArticleSortOption,
} from "@/supabase/modules/articlesAdmin";
import { getSupabaseAdminClient } from "@/supabase/supabase";

const VALID_STATUSES = new Set(["all", "draft", "scheduled", "published", "cancelled"]);
const VALID_SORTS = new Set(["newest", "oldest", "views", "updated"]);

export async function GET(request: NextRequest) {
  try {
    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = request.nextUrl;
    const rawStatus = searchParams.get("status") || "all";
    const status = (VALID_STATUSES.has(rawStatus)
      ? rawStatus
      : "all") as ArticleQueryParams["status"];

    const rawSort = searchParams.get("sort") || "newest";
    const sort = (VALID_SORTS.has(rawSort) ? rawSort : "newest") as ArticleSortOption;

    const categoryId = searchParams.get("category_id")?.trim() || undefined;
    if (categoryId && !UUID_RE.test(categoryId)) {
      return NextResponse.json({ error: "Invalid category_id" }, { status: 400 });
    }

    const authorId = searchParams.get("author_id")?.trim() || undefined;
    if (authorId && !UUID_RE.test(authorId)) {
      return NextResponse.json({ error: "Invalid author_id" }, { status: 400 });
    }

    const page = Number(searchParams.get("page") || "0");
    const limit = Number(searchParams.get("limit") || "15");

    const result = await listArticlesAdmin({
      search: searchParams.get("search") || undefined,
      status,
      category_id: categoryId,
      author_id: authorId,
      sort,
      page: Number.isFinite(page) ? page : 0,
      limit: Number.isFinite(limit) ? limit : 15,
    });

    let authors: Array<{ id: string; name: string }> | undefined;
    if (searchParams.get("includeAuthors") === "1") {
      const admin = getSupabaseAdminClient();
      const { data: authorRows } = await admin
        .from("authors")
        .select("id, name")
        .in("role", ["author", "manager"])
        .eq("active", true)
        .order("name", { ascending: true });
      authors = (authorRows || []) as Array<{ id: string; name: string }>;
    }

    return NextResponse.json({
      ...result,
      ...(authors ? { authors } : {}),
    });
  } catch (error) {
    console.error("GET /api/articles error:", error);
    return NextResponse.json(
      { error: "Failed to load articles" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const authResult = await checkAuthStatusServer();
    if (
      !isAuthorizedEditor(authResult) ||
      !authResult.user?.id ||
      !hasServerPermission(authResult, "articles.create")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = validateArticleInput(body, { partial: false });
    if (!parsed.valid) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Validation failed", errors: parsed.errors },
        { status: 400 },
      );
    }

    const value = { ...parsed.value };
    if (
      (value.status === "published" || Boolean(value.scheduled_at)) &&
      !hasServerPermission(authResult, "articles.publish")
    ) {
      return NextResponse.json(
        { error: "You do not have permission to publish or schedule articles" },
        { status: 403 },
      );
    }

    const canAssignAnyAuthor =
      isAdminOnly(authResult) || hasServerPermission(authResult, "articles.edit_any");
    if (!canAssignAnyAuthor || !value.author_id) {
      value.author_id = authResult.user.id;
      value.author_name =
        authResult.user.name ||
        authResult.user.user_metadata?.full_name ||
        value.author_name ||
        null;
    }

    const actor = {
      id: authResult.user.id,
      name:
        authResult.user.name ||
        authResult.user.user_metadata?.full_name ||
        authResult.user.email ||
        "Editor",
    };

    const article = await createArticleAdmin(value, actor);
    if (!article) {
      return NextResponse.json(
        { error: "Failed to create article" },
        { status: 500 },
      );
    }

    return NextResponse.json({ article }, { status: 201 });
  } catch (error) {
    console.error("POST /api/articles error:", error);
    return NextResponse.json(
      { error: "Failed to create article" },
      { status: 500 },
    );
  }
}
