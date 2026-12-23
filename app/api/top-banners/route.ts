import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { validateTopBannerInput } from "@/lib/article-validation";
import { getSupabaseAdminClient } from "@/supabase/supabase";

export async function GET() {
  try {
    const authResult = await checkAuthStatusServer();
    if (
      !isAuthorizedEditor(authResult) ||
      !hasServerPermission(authResult, "ads.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("top_banner")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("GET /api/top-banners error:", error);
      return NextResponse.json({ error: "Failed to load top banners" }, { status: 500 });
    }

    return NextResponse.json({ banners: data || [] });
  } catch (error) {
    console.error("GET /api/top-banners unexpected error:", error);
    return NextResponse.json({ error: "Failed to load top banners" }, { status: 500 });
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
      !hasServerPermission(authResult, "ads.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = validateTopBannerInput(body, false);
    if (!parsed.valid || !parsed.value.title || !parsed.value.content) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Invalid top banner data" },
        { status: 400 },
      );
    }

    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("top_banner")
      .insert(parsed.value)
      .select("*")
      .single();

    if (error) {
      console.error("POST /api/top-banners error:", error);
      return NextResponse.json({ error: "Failed to create top banner" }, { status: 500 });
    }

    return NextResponse.json({ banner: data }, { status: 201 });
  } catch (error) {
    console.error("POST /api/top-banners unexpected error:", error);
    return NextResponse.json({ error: "Failed to create top banner" }, { status: 500 });
  }
}
