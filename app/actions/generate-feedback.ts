"use server";

import { getArticleById } from "@/supabase/CRUD/queries";
import { revalidatePath } from "next/cache";
import { blocksToHtml } from "@/lib/content-parser";
import { ArticleFeedback, Block } from "@/types/article";
import {
  checkAuthStatusServer,
  hasServerPermission,
  isAuthorizedEditor,
  isChiefEditorOrAdmin,
} from "@/lib/auth-server";
import { getSupabaseAdminClient } from "@/supabase/supabase";

const AI_WORKER_URL = (
  process.env.NEXT_PUBLIC_AI_WORKER_URL || "http://localhost:8788"
).replace(/\/+$/, "");

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateAIFeedback(
  articleId: string,
  _ignoredAuthorId?: string,
) {
  const auth = await checkAuthStatusServer();
  if (!isAuthorizedEditor(auth) || !auth.user?.id) {
    throw new Error("Forbidden");
  }

  if (!articleId || typeof articleId !== "string" || !UUID_RE.test(articleId)) {
    throw new Error("Invalid article ID");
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

  // Use blocks with asset URLs if available, otherwise fall back to content
  let articleContent = "";
  if (article.blocks && Array.isArray(article.blocks) && article.blocks.length > 0) {
    const assetUrlMap = (article as { assetUrlMap?: Record<string, string> }).assetUrlMap || {};
    articleContent = blocksToHtml(article.blocks as Block[], assetUrlMap);
  } else {
    articleContent = article.content || "";
  }

  try {
    const res = await fetch(`${AI_WORKER_URL}/api/ai/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.WORKER_API_KEY || "",
      },
      body: JSON.stringify({
        title: article.title,
        content: articleContent.substring(0, 5000),
      }),
      signal: AbortSignal.timeout(25000),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !Array.isArray(data.feedback)) {
      throw new Error(data.error || "Invalid response from AI");
    }

    const feedbackPoints = data.feedback.slice(0, 5);
    const admin = getSupabaseAdminClient();
    const results: ArticleFeedback[] = [];

    for (const feedback of feedbackPoints as string[]) {
      if (typeof feedback !== "string") continue;
      const content = feedback.replace(/^-\s*/, "").trim();
      if (content.length > 10 && content.length < 1000) {
        const { data: created, error } = await admin
          .from("article_feedback")
          .insert({
            article_id: articleId,
            author_id: auth.user.id,
            feedback_content: content,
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

        if (!error && created) {
          results.push(created as unknown as ArticleFeedback);
        }
      }
    }

    revalidatePath(`/edit/${articleId}`);
    return results;
  } catch (error) {
    console.error("Error generating AI feedback:", error);
    throw error;
  }
}
