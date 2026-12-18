"use server";

import {
  getArticleContributors,
  getAllAuthors,
  getArticleById,
  getUnresolvedFeedbackCount,
  getArticleFeedback,
} from "@/supabase/CRUD/queries";
import { revalidatePath } from "next/cache";
import {
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isAuthorizedEditor,
  isChiefEditorOrAdmin,
} from "@/lib/auth-server";
import { getSupabaseAdminClient } from "@/supabase/supabase";
import { ArticleContributor } from "@/types/article";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUuid(value: string, label: string): void {
  if (!value || typeof value !== "string" || !UUID_RE.test(value.trim())) {
    throw new Error(`Invalid ${label}`);
  }
}

async function assertArticleReadAccess(
  articleId: string,
  userId: string,
  isPrivilegedReviewer: boolean,
): Promise<void> {
  if (isPrivilegedReviewer) return;
  const [article, contributors] = await Promise.all([
    getArticleById(articleId),
    getArticleContributors(articleId),
  ]);
  if (!article) {
    throw new Error("Article not found");
  }
  const isOwner = article.author?.id === userId;
  const isContributor = contributors.some((c) => c.author_id === userId);
  if (!isOwner && !isContributor) {
    throw new Error("Forbidden");
  }
}

export async function fetchContributors(articleId: string) {
  const auth = await checkAuthStatusServer();
  if (!isAuthorizedEditor(auth) || !auth.user?.id) {
    throw new Error("Forbidden");
  }
  assertUuid(articleId, "article ID");
  await assertArticleReadAccess(
    articleId,
    auth.user.id,
    isChiefEditorOrAdmin(auth) ||
      hasServerPermission(auth, "articles.edit_any") ||
      hasServerPermission(auth, "feedback.review"),
  );
  return await getArticleContributors(articleId);
}

export async function addArticleContributor(articleId: string, authorId: string) {
  const auth = await checkAuthStatusServer();
  if (!hasServerPermission(auth, "contributors.manage")) {
    throw new Error("Permission required to manage contributors");
  }
  assertUuid(articleId, "article ID");
  assertUuid(authorId, "author ID");

  const { data, error } = await getSupabaseAdminClient()
    .from("article_contributors")
    .insert({
      article_id: articleId,
      author_id: authorId,
    })
    .select(
      `
      *,
      author:authors!author_id (name, image_url)
    `,
    )
    .single();

  if (error) {
    console.error("Error adding contributor:", error);
    return null;
  }

  revalidatePath(`/edit/${articleId}`);
  return data as unknown as ArticleContributor;
}

export async function removeArticleContributor(
  contributorId: string,
  articleId: string,
) {
  const auth = await checkAuthStatusServer();
  if (!hasServerPermission(auth, "contributors.manage")) {
    throw new Error("Permission required to manage contributors");
  }
  assertUuid(contributorId, "contributor ID");
  assertUuid(articleId, "article ID");

  const { error } = await getSupabaseAdminClient()
    .from("article_contributors")
    .delete()
    .eq("id", contributorId)
    .eq("article_id", articleId);

  if (error) {
    console.error("Error removing contributor:", error);
    return false;
  }

  revalidatePath(`/edit/${articleId}`);
  return true;
}

export async function changeArticleOwner(articleId: string, newAuthorId: string) {
  const auth = await checkAuthStatusServer();
  if (!hasServerPermission(auth, "contributors.manage") && !isAdminOnly(auth)) {
    throw new Error("Permission required to reassign article owner");
  }
  assertUuid(articleId, "article ID");
  assertUuid(newAuthorId, "author ID");

  const { error } = await getSupabaseAdminClient()
    .from("articles")
    .update({ author_id: newAuthorId })
    .eq("id", articleId);

  if (error) {
    console.error("Error updating article owner:", error);
    return false;
  }

  revalidatePath(`/edit/${articleId}`);
  return true;
}

export async function fetchAllAuthors() {
  const auth = await checkAuthStatusServer();
  if (!hasServerPermission(auth, "contributors.manage") && !isAdminOnly(auth)) {
    throw new Error("Permission required");
  }
  return await getAllAuthors();
}

export async function refreshArticleData(articleId: string) {
  const auth = await checkAuthStatusServer();
  if (!isAuthorizedEditor(auth) || !auth.user?.id) {
    throw new Error("Forbidden");
  }
  assertUuid(articleId, "article ID");
  await assertArticleReadAccess(
    articleId,
    auth.user.id,
    isChiefEditorOrAdmin(auth) ||
      hasServerPermission(auth, "articles.edit_any") ||
      hasServerPermission(auth, "feedback.review"),
  );

  const [article, feedback, unresolvedCount, contributors] = await Promise.all([
    getArticleById(articleId),
    getArticleFeedback(articleId),
    getUnresolvedFeedbackCount(articleId),
    getArticleContributors(articleId),
  ]);
  return { article, feedback, unresolvedCount, contributors };
}
