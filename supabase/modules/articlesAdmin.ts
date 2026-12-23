import { getSupabaseAdminClient } from "../supabase";
import {
  generateSlug,
} from "@/lib/content-parser";
import {
  extractTocFromBlocks,
  extractTocFromHtmlServer,
} from "@/lib/article-validation";
import type {
  Article,
  ArticleFormData,
  ArticlePendingActivity,
  Block,
  JoinedArticle,
  TOCEntry,
} from "@/types/article";
import { createArticleRevisionSnapshot, type RevisionActor } from "./revisions";

export type ArticleSortOption = "newest" | "oldest" | "views" | "updated";

export interface ArticleQueryParams {
  search?: string;
  status?: "all" | "draft" | "scheduled" | "published" | "cancelled";
  category_id?: string;
  author_id?: string;
  sort?: ArticleSortOption;
  page?: number;
  limit?: number;
}

const ARTICLE_SELECT = `
  *,
  author:authors!author_id (id, name, image_url, created_at, lang, bio, external_link, username),
  category:categories (id, name),
  thumbnailAsset:assets!thumbnail_id (id, created_at, updated_at, name, url, type, views, author_id, alt_text)
`;

function isScheduledColumnMissing(message?: string): boolean {
  return Boolean(message && message.toLowerCase().includes("scheduled_at"));
}

async function fetchPendingActivityMap(
  articleIds: string[],
): Promise<Record<string, ArticlePendingActivity>> {
  if (articleIds.length === 0) return {};
  const admin = getSupabaseAdminClient();

  const [feedbackRes, commentsRes] = await Promise.all([
    admin
      .from("article_feedback")
      .select("article_id")
      .eq("resolved", false)
      .in("article_id", articleIds),
    admin
      .from("comments")
      .select("article_id")
      .eq("read", false)
      .in("article_id", articleIds),
  ]);

  const map: Record<string, ArticlePendingActivity> = {};
  for (const row of feedbackRes.data || []) {
    const id = row.article_id;
    if (!map[id]) {
      map[id] = { articleId: id, unresolvedFeedback: 0, unreadComments: 0 };
    }
    map[id].unresolvedFeedback += 1;
  }
  for (const row of commentsRes.data || []) {
    const id = row.article_id;
    if (!map[id]) {
      map[id] = { articleId: id, unresolvedFeedback: 0, unreadComments: 0 };
    }
    map[id].unreadComments += 1;
  }
  return map;
}

export async function listArticlesAdmin(params: ArticleQueryParams): Promise<{
  articles: JoinedArticle[];
  total: number;
  hasMore: boolean;
  pendingActivity: Record<string, ArticlePendingActivity>;
}> {
  const admin = getSupabaseAdminClient();
  const page = Math.max(0, params.page ?? 0);
  const limit = Math.min(50, Math.max(1, params.limit ?? 15));
  const from = page * limit;
  const to = from + limit - 1;

  const applyFilters = (includeScheduledFilter: boolean) => {
    let query = admin
      .from("articles")
      .select(ARTICLE_SELECT, { count: "exact" });

    if (params.status === "scheduled" && includeScheduledFilter) {
      query = query.eq("status", "draft").not("scheduled_at", "is", null);
    } else if (
      params.status &&
      params.status !== "all" &&
      params.status !== "scheduled"
    ) {
      query = query.eq("status", params.status);
    }

    if (params.category_id) {
      query = query.eq("category_id", params.category_id);
    }
    if (params.author_id) {
      query = query.eq("author_id", params.author_id);
    }
    if (params.search?.trim()) {
      const q = params.search.trim().replace(/[,%()]/g, " ");
      query = query.or(
        `title.ilike.%${q}%,summary.ilike.%${q}%,tags.ilike.%${q}%`,
      );
    }

    switch (params.sort) {
      case "oldest":
        query = query.order("created_at", { ascending: true });
        break;
      case "views":
        query = query
          .order("views", { ascending: false })
          .order("created_at", { ascending: false });
        break;
      case "updated":
        query = query
          .order("updated_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false });
        break;
      default:
        query = query.order("created_at", { ascending: false });
        break;
    }

    return query.range(from, to);
  };

  let { data, count, error } = await applyFilters(true);
  if (error && isScheduledColumnMissing(error.message)) {
    if (params.status === "scheduled") {
      return { articles: [], total: 0, hasMore: false, pendingActivity: {} };
    }
    ({ data, count, error } = await applyFilters(false));
  }

  if (error) {
    console.error("Error listing articles:", error);
    return { articles: [], total: 0, hasMore: false, pendingActivity: {} };
  }

  const articles = (data || []) as unknown as JoinedArticle[];
  const total = count ?? articles.length;
  const pendingActivity = await fetchPendingActivityMap(articles.map((a) => a.id));

  return {
    articles,
    total,
    hasMore: from + articles.length < total,
    pendingActivity,
  };
}

export async function getArticleAdminById(id: string): Promise<JoinedArticle | null> {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("articles")
    .select(ARTICLE_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    if (error) console.error("Error fetching article by id:", error);
    return null;
  }

  return data as unknown as JoinedArticle;
}

export async function createArticleAdmin(
  data: ArticleFormData,
  actor: RevisionActor,
): Promise<Article | null> {
  const admin = getSupabaseAdminClient();
  const now = new Date().toISOString();
  const baseSlug = data.slug || generateSlug(data.title);
  const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

  const blocks = Array.isArray(data.blocks) ? data.blocks : null;
  const toc: TOCEntry[] =
    blocks && blocks.length > 0
      ? extractTocFromBlocks(blocks)
      : extractTocFromHtmlServer(data.content || "");

  const isPublished = data.status === "published";
  const insertData: Record<string, unknown> = {
    title: data.title,
    slug,
    content: data.content || "",
    image: data.image || null,
    thumbnail_id: data.thumbnail_id || null,
    category_id: data.category_id || null,
    tags: data.tags || null,
    summary: data.summary || null,
    read_time: data.read_time || null,
    lang: data.lang || "english",
    status: data.status || "draft",
    author_id: data.author_id || actor.id,
    author_name: data.author_name || actor.name || null,
    drafted_at: data.status !== "published" ? now : null,
    published_at: isPublished ? now : null,
    published_by: isPublished ? actor.id : null,
    sponsored: Boolean(data.sponsored),
    content_type: data.content_type || "editorial",
    partner_id: data.partner_id || null,
    updated_at: now,
  };

  if (blocks && blocks.length > 0) {
    insertData.blocks = blocks;
  }
  if (toc.length > 0) {
    insertData.table_of_contents = toc;
  }
  if (!isPublished && data.scheduled_at) {
    insertData.scheduled_at = data.scheduled_at;
  }

  let { data: created, error } = await admin
    .from("articles")
    .insert(insertData)
    .select("*")
    .single();

  if (error && isScheduledColumnMissing(error.message)) {
    delete insertData.scheduled_at;
    ({ data: created, error } = await admin
      .from("articles")
      .insert(insertData)
      .select("*")
      .single());
  }

  if (error || !created) {
    console.error("Error creating article:", error);
    return null;
  }

  const article = created as Article;
  await createArticleRevisionSnapshot(article, actor, {
    changeNote: isPublished ? "Initial publication" : "Initial draft",
    force: true,
  });

  return article;
}

export async function updateArticleAdmin(
  id: string,
  data: Partial<ArticleFormData>,
  actor: RevisionActor,
  opts?: { autosave?: boolean; changeNote?: string },
): Promise<Article | null> {
  const admin = getSupabaseAdminClient();
  const { data: existing, error: existingErr } = await admin
    .from("articles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (existingErr || !existing) {
    return null;
  }

  const now = new Date().toISOString();
  const updateData: Record<string, unknown> = { ...data, updated_at: now };
  delete updateData.slug;
  delete updateData.author_id;

  if (data.status === "draft" && !existing.drafted_at) {
    updateData.drafted_at = now;
  }
  if (data.status === "published") {
    if (!existing.published_at) {
      updateData.published_at = now;
      updateData.published_by = actor.id;
    }
    updateData.scheduled_at = null;
  }

  if (data.blocks !== undefined) {
    updateData.blocks = data.blocks;
    if (data.blocks && data.blocks.length > 0) {
      updateData.table_of_contents = extractTocFromBlocks(data.blocks);
    } else if (typeof data.content === "string") {
      const toc = extractTocFromHtmlServer(data.content);
      updateData.table_of_contents = toc.length > 0 ? toc : null;
    } else {
      updateData.table_of_contents = null;
    }
  } else if (typeof data.content === "string") {
    const toc = extractTocFromHtmlServer(data.content);
    updateData.table_of_contents = toc.length > 0 ? toc : null;
  }

  Object.keys(updateData).forEach((key) => {
    if (updateData[key] === undefined) {
      delete updateData[key];
    }
  });

  let { data: updated, error } = await admin
    .from("articles")
    .update(updateData)
    .eq("id", id)
    .select("*")
    .single();

  if (error && isScheduledColumnMissing(error.message)) {
    delete updateData.scheduled_at;
    ({ data: updated, error } = await admin
      .from("articles")
      .update(updateData)
      .eq("id", id)
      .select("*")
      .single());
  }

  if (error || !updated) {
    console.error("Error updating article:", error);
    return null;
  }

  const article = updated as Article;
  if (!opts?.autosave) {
    let defaultNote = "Updated draft";
    if (existing.status !== "published" && article.status === "published") {
      defaultNote = "Published article";
    } else if (existing.status === "published" && article.status === "draft") {
      defaultNote = "Moved back to draft";
    } else if (article.scheduled_at && article.status === "draft") {
      defaultNote = `Scheduled for ${new Date(article.scheduled_at).toLocaleString()}`;
    } else if (article.status === "published") {
      defaultNote = "Updated published article";
    }

    await createArticleRevisionSnapshot(article, actor, {
      changeNote: opts?.changeNote || defaultNote,
    });
  }

  return article;
}

export async function deleteArticleAdmin(id: string): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  const { error } = await admin.from("articles").delete().eq("id", id);
  if (error) {
    console.error("Error deleting article:", error);
    return false;
  }
  return true;
}

export async function publishDueScheduledArticlesAdmin(
  actor: RevisionActor,
): Promise<{ publishedCount: number; articles: Article[] }> {
  const admin = getSupabaseAdminClient();
  const now = new Date().toISOString();

  const { data: dueRows, error } = await admin
    .from("articles")
    .select("*")
    .eq("status", "draft")
    .not("scheduled_at", "is", null)
    .lte("scheduled_at", now)
    .limit(50);

  if (error) {
    if (!isScheduledColumnMissing(error.message)) {
      console.error("Error checking due scheduled articles:", error);
    }
    return { publishedCount: 0, articles: [] };
  }

  if (!dueRows || dueRows.length === 0) {
    return { publishedCount: 0, articles: [] };
  }

  const publishedArticles: Article[] = [];
  for (const row of dueRows as Article[]) {
    const { data: updated, error: updateErr } = await admin
      .from("articles")
      .update({
        status: "published",
        published_at: row.published_at || now,
        published_by: row.published_by || actor.id,
        scheduled_at: null,
        updated_at: now,
      })
      .eq("id", row.id)
      .eq("status", "draft")
      .select("*")
      .maybeSingle();

    if (!updateErr && updated) {
      const art = updated as Article;
      publishedArticles.push(art);
      await createArticleRevisionSnapshot(art, actor, {
        changeNote: "Auto-published on schedule",
        force: true,
      });
    }
  }

  return {
    publishedCount: publishedArticles.length,
    articles: publishedArticles,
  };
}
