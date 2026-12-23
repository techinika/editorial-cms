import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { UUID_RE } from "@/lib/article-validation";
import { cleanupUnusedAssetsAdmin } from "@/supabase/modules/assetsAdmin";

export async function POST(request: NextRequest) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const rawIds = Array.isArray(body?.ids) ? body.ids : undefined;
    const assetIds = rawIds
      ? rawIds.filter((id: unknown): id is string => typeof id === "string" && UUID_RE.test(id))
      : undefined;

    const canManageAll =
      isAdminOnly(authResult) ||
      hasServerPermission(authResult, "assets.manage_all");

    const result = await cleanupUnusedAssetsAdmin({
      userId: authResult.user.id,
      canManageAll,
      assetIds,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/assets/cleanup error:", error);
    return NextResponse.json(
      { error: "Failed to clean up unused assets" },
      { status: 500 },
    );
  }
}
