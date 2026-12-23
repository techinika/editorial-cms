import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { UUID_RE, validateBannerAdInput } from "@/lib/article-validation";
import { getSupabaseAdminClient } from "@/supabase/supabase";

const BANNER_AD_SELECT = `
  *,
  image_ref_asset:assets!image_ref (id, name, url, type, views, created_at, updated_at),
  related_company_featured:featured_startups!related_company (id, name, description, website, created_at, image_ref, image:assets!image_ref(id, url))
`;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid ad ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (
      !isAuthorizedEditor(authResult) ||
      !hasServerPermission(authResult, "ads.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = validateBannerAdInput(body, true);
    if (!parsed.valid) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Invalid banner ad data" },
        { status: 400 },
      );
    }

    const updatePayload: Record<string, unknown> = { ...parsed.value };
    if (body && Object.prototype.hasOwnProperty.call(body, "image_ref") && !body.image_ref) {
      updatePayload.image_ref = null;
    }
    if (body && Object.prototype.hasOwnProperty.call(body, "related_company") && !body.related_company) {
      updatePayload.related_company = null;
    }

    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("banner_ads")
      .update(updatePayload)
      .eq("id", id)
      .select(BANNER_AD_SELECT)
      .single();

    if (error) {
      console.error("PATCH /api/ads/[id] error:", error);
      return NextResponse.json({ error: "Failed to update banner ad" }, { status: 500 });
    }

    return NextResponse.json({ ad: data });
  } catch (error) {
    console.error("PATCH /api/ads/[id] unexpected error:", error);
    return NextResponse.json({ error: "Failed to update banner ad" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid ad ID" }, { status: 400 });
    }

    const authResult = await checkAuthStatusServer();
    if (
      !isAuthorizedEditor(authResult) ||
      !hasServerPermission(authResult, "ads.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const admin = getSupabaseAdminClient();
    const { error } = await admin.from("banner_ads").delete().eq("id", id);
    if (error) {
      console.error("DELETE /api/ads/[id] error:", error);
      return NextResponse.json({ error: "Failed to delete banner ad" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/ads/[id] unexpected error:", error);
    return NextResponse.json({ error: "Failed to delete banner ad" }, { status: 500 });
  }
}
