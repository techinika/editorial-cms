import { NextResponse } from "next/server";
import { getArticleById } from "@/supabase/CRUD/queries";
import { blocksToHtml } from "@/lib/content-parser";
import { ArticleFeedback, Block } from "@/types/article";
import {
  assertSameOrigin,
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

export async function POST(request: Request) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const auth = await checkAuthStatusServer();
    if (!isAuthorizedEditor(auth) || !auth.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const articleId = body?.articleId;

    if (!articleId || typeof articleId !== "string" || !UUID_RE.test(articleId)) {
      return NextResponse.json({ error: "Invalid articleId" }, { status: 400 });
    }

    const article = await getArticleById(articleId);

    if (!article) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const isOwner = article.author?.id === auth.user.id;
    const canReview =
      isChiefEditorOrAdmin(auth) || hasServerPermission(auth, "feedback.review");
    if (!isOwner && !canReview) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const articleContent =
      article.blocks && Array.isArray(article.blocks) && article.blocks.length > 0
        ? blocksToHtml(
            article.blocks as Block[],
            (article as { assetUrlMap?: Record<string, string> }).assetUrlMap,
          )
        : article.content || "No content";

    const aiRes = await fetch(`${AI_WORKER_URL}/api/ai/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.WORKER_API_KEY || "",
      },
      body: JSON.stringify({
        title: article.title,
        content: articleContent.slice(0, 12000),
      }),
      signal: AbortSignal.timeout(25000),
    });

    const aiData = await aiRes.json().catch(() => ({}));

    if (!aiRes.ok || !Array.isArray(aiData.feedback)) {
      return NextResponse.json(
        { error: aiData.error || "Failed to generate feedback" },
        { status: aiRes.ok ? 500 : aiRes.status }
      );
    }

    const admin = getSupabaseAdminClient();
    const results: ArticleFeedback[] = [];
    for (const feedback of (aiData.feedback as unknown[]).slice(0, 5)) {
      if (typeof feedback !== "string") continue;
      const content = feedback.replace(/^[-.\d.]+\s*/, "").trim();
      if (content.length > 10 && content.length < 500) {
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

    return NextResponse.json(results);
  } catch (error) {
    console.error("Failed to generate feedback:", error);
    return NextResponse.json(
      { error: "Failed to generate feedback" },
      { status: 500 }
    );
  }
}
