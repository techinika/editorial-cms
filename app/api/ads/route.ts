import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { validateBannerAdInput } from "@/lib/article-validation";
import { getSupabaseAdminClient } from "@/supabase/supabase";

const BANNER_AD_SELECT = `
  *,
  image_ref_asset:assets!image_ref (id, name, url, type, views, created_at, updated_at),
  related_company_featured:featured_startups!related_company (id, name, description, website, created_at, image_ref, image:assets!image_ref(id, url))
`;

export async function GET(request: NextRequest) {
  try {
    const authResult = await checkAuthStatusServer();
    if (
      !isAuthorizedEditor(authResult) ||
      !hasServerPermission(authResult, "ads.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = request.nextUrl;
    const location = searchParams.get("location")?.trim();
    const bannerType = searchParams.get("banner_type")?.trim();
    const page = Math.max(0, Number(searchParams.get("page") || "0") || 0);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || "12") || 12));
    const from = page * limit;
    const to = from + limit - 1;

    const admin = getSupabaseAdminClient();
    let query = admin
      .from("banner_ads")
      .select(BANNER_AD_SELECT, { count: "exact" })
      .order("created_at", { ascending: false });

    if (location) query = query.eq("location", location);
    if (bannerType) query = query.eq("banner_type", bannerType);

    const { data, count, error } = await query.range(from, to);
    if (error) {
      console.error("GET /api/ads error:", error);
      return NextResponse.json({ error: "Failed to load banner ads" }, { status: 500 });
    }

    const ads = data || [];
    const total = count ?? ads.length;
    return NextResponse.json({ ads, total, hasMore: from + ads.length < total });
  } catch (error) {
    console.error("GET /api/ads unexpected error:", error);
    return NextResponse.json({ error: "Failed to load banner ads" }, { status: 500 });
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
    const parsed = validateBannerAdInput(body, false);
    if (!parsed.valid || !parsed.value.title || !parsed.value.link_url) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Invalid banner ad data" },
        { status: 400 },
      );
    }

    const v = parsed.value;
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("banner_ads")
      .insert({
        title: v.title,
        link_url: v.link_url,
        image_url: v.image_url || null,
        image_ref: v.image_ref || null,
        related_company: v.related_company || null,
        description: v.description || null,
        location: v.location || "sidebar",
        banner_type: v.banner_type || "square",
        target_pages: v.target_pages || null,
        target_categories: v.target_categories || null,
        is_active: v.is_active ?? true,
        display_order: v.display_order ?? 0,
        start_date: v.start_date || null,
        end_date: v.end_date || null,
        max_views: v.max_views ?? 0,
        current_views: 0,
        current_clicks: 0,
      })
      .select(BANNER_AD_SELECT)
      .single();

    if (error) {
      console.error("POST /api/ads error:", error);
      return NextResponse.json({ error: "Failed to create banner ad" }, { status: 500 });
    }

    return NextResponse.json({ ad: data }, { status: 201 });
  } catch (error) {
    console.error("POST /api/ads unexpected error:", error);
    return NextResponse.json({ error: "Failed to create banner ad" }, { status: 500 });
  }
}
