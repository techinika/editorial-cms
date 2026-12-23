import { getSupabaseAdminClient } from "../supabase";
import type { Article, ArticleRevision, Block, TOCEntry } from "@/types/article";
import { extractTocFromBlocks, extractTocFromHtmlServer } from "@/lib/article-validation";

export interface RevisionActor {
  id: string;
  name?: string | null;
}

function isMissingTableError(message?: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("article_revisions") &&
    (lower.includes("does not exist") || lower.includes("could not find the table"))
  );
}

export async function listArticleRevisions(
  articleId: string,
  limit = 50,
): Promise<{ revisions: ArticleRevision[]; tableMissing?: boolean }> {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("article_revisions")
    .select("*")
    .eq("article_id", articleId)
    .order("revision_number", { ascending: false })
    .limit(limit);

  if (error) {
    if (isMissingTableError(error.message)) {
      return { revisions: [], tableMissing: true };
    }
    console.error("Error listing article revisions:", error);
    return { revisions: [] };
  }

  return { revisions: (data || []) as ArticleRevision[] };
}

export async function createArticleRevisionSnapshot(
  article: Partial<Article> & { id: string; title: string; content: string },
  actor: RevisionActor | null,
  opts?: { changeNote?: string; force?: boolean },
): Promise<ArticleRevision | null> {
  try {
    const admin = getSupabaseAdminClient();
    const { data: latestRows, error: latestError } = await admin
      .from("article_revisions")
      .select("id, revision_number, title, content, summary, tags, status, category_id, thumbnail_id")
      .eq("article_id", article.id)
      .order("revision_number", { ascending: false })
      .limit(1);

    if (latestError) {
      if (!isMissingTableError(latestError.message)) {
        console.error("Error reading latest revision:", latestError);
      }
      return null;
    }

    const latest = latestRows?.[0];
    if (!opts?.force && latest) {
      const unchanged =
        (latest.title || "") === (article.title || "") &&
        (latest.content || "") === (article.content || "") &&
        (latest.summary || "") === (article.summary || "") &&
        (latest.tags || "") === (article.tags || "") &&
        (latest.status || "draft") === (article.status || "draft") &&
        (latest.category_id || null) === (article.category_id || null) &&
        (latest.thumbnail_id || null) === (article.thumbnail_id || null);
      if (unchanged) {
        return null;
      }
    }

    const nextRevisionNumber = (latest?.revision_number || 0) + 1;

    const { data, error } = await admin
      .from("article_revisions")
      .insert({
        article_id: article.id,
        revision_number: nextRevisionNumber,
        title: article.title,
        content: article.content || "",
        blocks: article.blocks ?? null,
        summary: article.summary ?? null,
        tags: article.tags ?? null,
        status: article.status ?? "draft",
        category_id: article.category_id ?? null,
        thumbnail_id: article.thumbnail_id ?? null,
        image: article.image ?? null,
        read_time: article.read_time ?? null,
        change_note: opts?.changeNote || null,
        edited_by: actor?.id || null,
        edited_by_name: actor?.name || null,
      })
      .select("*")
      .single();

    if (error) {
      if (!isMissingTableError(error.message)) {
        console.error("Error inserting article revision:", error);
      }
      return null;
    }

    return data as ArticleRevision;
  } catch (err) {
    console.error("Unexpected error creating revision snapshot:", err);
    return null;
  }
}

export async function restoreArticleRevision(
  articleId: string,
  revisionId: string,
  actor: RevisionActor,
): Promise<{
  article: Article | null;
  revision: ArticleRevision | null;
  error?: string;
}> {
  const admin = getSupabaseAdminClient();

  const { data: targetRev, error: revError } = await admin
    .from("article_revisions")
    .select("*")
    .eq("id", revisionId)
    .eq("article_id", articleId)
    .maybeSingle();

  if (revError) {
    if (isMissingTableError(revError.message)) {
      return { article: null, revision: null, error: "Version history table is not initialized yet" };
    }
    console.error("Error fetching revision to restore:", revError);
    return { article: null, revision: null, error: "Failed to load revision" };
  }

  if (!targetRev) {
    return { article: null, revision: null, error: "Revision not found" };
  }

  const { data: currentArticle, error: currentError } = await admin
    .from("articles")
    .select("*")
    .eq("id", articleId)
    .maybeSingle();

  if (currentError || !currentArticle) {
    return { article: null, revision: null, error: "Article not found" };
  }

  // Capture a safety snapshot of the live state before rolling back
  await createArticleRevisionSnapshot(
    currentArticle as Article,
    actor,
    { changeNote: `Before rollback to #${targetRev.revision_number}` },
  );

  const blocks = (targetRev.blocks as Block[] | null) ?? null;
  const toc: TOCEntry[] =
    blocks && blocks.length > 0
      ? extractTocFromBlocks(blocks)
      : extractTocFromHtmlServer(targetRev.content || "");

  const { data: updated, error: updateError } = await admin
    .from("articles")
    .update({
      title: targetRev.title,
      content: targetRev.content || "",
      blocks,
      table_of_contents: toc.length > 0 ? toc : null,
      summary: targetRev.summary,
      tags: targetRev.tags,
      category_id: targetRev.category_id,
      thumbnail_id: targetRev.thumbnail_id,
      image: targetRev.image,
      read_time: targetRev.read_time,
      updated_at: new Date().toISOString(),
    })
    .eq("id", articleId)
    .select("*")
    .single();

  if (updateError || !updated) {
    console.error("Error restoring article revision:", updateError);
    return { article: null, revision: null, error: "Failed to restore revision" };
  }

  const createdSnap = await createArticleRevisionSnapshot(
    updated as Article,
    actor,
    {
      changeNote: `Restored from revision #${targetRev.revision_number}`,
      force: true,
    },
  );

  return {
    article: updated as Article,
    revision: createdSnap || (targetRev as ArticleRevision),
  };
}
