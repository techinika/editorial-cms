import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { publishDueScheduledArticlesAdmin } from "@/supabase/modules/articlesAdmin";

export async function POST(request: NextRequest) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const authResult = await checkAuthStatusServer();
    if (
      !isAuthorizedEditor(authResult) ||
      !authResult.user?.id ||
      !hasServerPermission(authResult, "articles.publish")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const actor = {
      id: authResult.user.id,
      name:
        authResult.user.name ||
        authResult.user.user_metadata?.full_name ||
        authResult.user.email ||
        "Scheduler",
    };

    const result = await publishDueScheduledArticlesAdmin(actor);
    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/articles/publish-due error:", error);
    return NextResponse.json(
      { error: "Failed to publish due scheduled articles" },
      { status: 500 },
    );
  }
}
