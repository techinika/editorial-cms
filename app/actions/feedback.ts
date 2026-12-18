"use server";

import {
  getArticleById,
  getArticleContributors,
} from "@/supabase/CRUD/queries";
import { revalidatePath } from "next/cache";
import {
  checkAuthStatusServer,
  hasServerPermission,
  isAuthorizedEditor,
  isChiefEditorOrAdmin,
} from "@/lib/auth-server";
import { getSupabaseAdminClient } from "@/supabase/supabase";
import { ArticleFeedback } from "@/types/article";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUuid(value: string, label: string): void {
  if (!value || typeof value !== "string" || !UUID_RE.test(value.trim())) {
    throw new Error(`Invalid ${label}`);
  }
}

export async function addFeedback(
  articleId: string,
  _ignoredAuthorId: string,
  content: string,
  _ignoredAiGenerated: boolean = false,
): Promise<ArticleFeedback | null> {
  const auth = await checkAuthStatusServer();
  if (!isAuthorizedEditor(auth) || !auth.user?.id) {
    throw new Error("Forbidden");
  }
  assertUuid(articleId, "article ID");

  if (typeof content !== "string" || !content.trim() || content.length > 5000) {
    throw new Error("Invalid feedback content");
  }

  const [article, contributors] = await Promise.all([
    getArticleById(articleId),
    getArticleContributors(articleId),
  ]);
  if (!article) {
    throw new Error("Article not found");
  }

  const isOwner = article.author?.id === auth.user.id;
  const isContributor = contributors.some((c) => c.author_id === auth.user!.id);
  const canReview =
    isChiefEditorOrAdmin(auth) || hasServerPermission(auth, "feedback.review");
  if (!isOwner && !isContributor && !canReview) {
    throw new Error("Forbidden");
  }

  const { data, error } = await getSupabaseAdminClient()
    .from("article_feedback")
    .insert({
      article_id: articleId,
      author_id: auth.user.id,
      feedback_content: content.trim(),
      resolved: false,
      ai_generated: false,
    })
    .select(
      `
      *,
      author:authors!author_id (name, image_url)
    `,
    )
    .single();

  if (error) {
    console.error("Error creating feedback:", error);
    return null;
  }

  revalidatePath(`/edit/${articleId}`);
  return data as unknown as ArticleFeedback;
}

export async function addAIFeedback(
  articleId: string,
  _ignoredAuthorId: string,
  content: string,
): Promise<ArticleFeedback | null> {
  const auth = await checkAuthStatusServer();
  if (!isAuthorizedEditor(auth) || !auth.user?.id) {
    throw new Error("Forbidden");
  }
  assertUuid(articleId, "article ID");

  if (typeof content !== "string" || !content.trim() || content.length > 5000) {
    throw new Error("Invalid feedback content");
  }

  const article = await getArticleById(articleId);
  if (!article) {
    throw new Error("Article not found");
  }

  const isOwner = article.author?.id === auth.user.id;
  const canReview =
    isChiefEditorOrAdmin(auth) || hasServerPermission(auth, "feedback.review");
  if (!isOwner && !canReview) {
    throw new Error("Forbidden");
  }

  const { data, error } = await getSupabaseAdminClient()
    .from("article_feedback")
    .insert({
      article_id: articleId,
      author_id: auth.user.id,
      feedback_content: content.trim(),
      resolved: false,
      ai_generated: true,
    })
    .select(
      `
      *,
      author:authors!author_id (name, image_url)
    `,
    )
    .single();

  if (error) {
    console.error("Error creating AI feedback:", error);
    return null;
  }

  revalidatePath(`/edit/${articleId}`);
  return data as unknown as ArticleFeedback;
}

export async function markFeedbackResolved(
  feedbackId: string,
  articleId: string,
): Promise<boolean> {
  const auth = await checkAuthStatusServer();
  if (!isAuthorizedEditor(auth) || !auth.user?.id) {
    throw new Error("Forbidden");
  }
  assertUuid(feedbackId, "feedback ID");
  assertUuid(articleId, "article ID");

  const article = await getArticleById(articleId);
  if (!article) {
    throw new Error("Article not found");
  }

  const isOwner = article.author?.id === auth.user.id;
  const canReview =
    isChiefEditorOrAdmin(auth) || hasServerPermission(auth, "feedback.review");
  if (!isOwner && !canReview) {
    throw new Error("Forbidden");
  }

  const { error } = await getSupabaseAdminClient()
    .from("article_feedback")
    .update({
      resolved: true,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", feedbackId)
    .eq("article_id", articleId);

  if (error) {
    console.error("Error resolving feedback:", error);
    return false;
  }

  revalidatePath(`/edit/${articleId}`);
  return true;
}
