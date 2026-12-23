import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAdminOnly,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { validateAssetInput } from "@/lib/article-validation";
import { createAssetAdmin, listAssetsAdmin } from "@/supabase/modules/assetsAdmin";
import type { AssetType } from "@/types/asset";

const VALID_TYPES = new Set<AssetType>(["image", "video", "doc"]);

export async function GET(request: NextRequest) {
  try {
    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult) || !authResult.user?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = request.nextUrl;
    const rawType = searchParams.get("type");
    const type =
      rawType && VALID_TYPES.has(rawType as AssetType)
        ? (rawType as AssetType)
        : undefined;

    const canManageAll =
      isAdminOnly(authResult) ||
      hasServerPermission(authResult, "assets.manage_all");

    const page = Number(searchParams.get("page") || "0");
    const limit = Number(searchParams.get("limit") || "20");

    const result = await listAssetsAdmin({
      type,
      search: searchParams.get("search") || undefined,
      page: Number.isFinite(page) ? page : 0,
      limit: Number.isFinite(limit) ? limit : 20,
      userId: authResult.user.id,
      canManageAll,
      missingAlt: searchParams.get("missingAlt") === "1",
      unusedOnly: searchParams.get("unused") === "1",
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/assets error:", error);
    return NextResponse.json({ error: "Failed to load assets" }, { status: 500 });
  }
}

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
    const parsed = validateAssetInput(body, { partial: false });
    if (!parsed.valid || !parsed.value.name || !parsed.value.url || !parsed.value.type) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Invalid asset details" },
        { status: 400 },
      );
    }

    const asset = await createAssetAdmin({
      name: parsed.value.name,
      url: parsed.value.url,
      type: parsed.value.type,
      alt_text: parsed.value.alt_text ?? null,
      author_id: authResult.user.id,
    });

    if (!asset) {
      return NextResponse.json({ error: "Failed to create asset" }, { status: 500 });
    }

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error) {
    console.error("POST /api/assets error:", error);
    return NextResponse.json({ error: "Failed to create asset" }, { status: 500 });
  }
}
