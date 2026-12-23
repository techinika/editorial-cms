import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkAuthStatusServer,
  hasServerPermission,
  isAuthorizedEditor,
} from "@/lib/auth-server";
import { validateCategoryInput } from "@/lib/article-validation";
import { getSupabaseAdminClient } from "@/supabase/supabase";

export async function GET() {
  try {
    const authResult = await checkAuthStatusServer();
    if (!isAuthorizedEditor(authResult)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("categories")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      console.error("GET /api/categories error:", error);
      const msg = (error.message || "").toLowerCase();
      const hint =
        error.code === "42501"
          ? "Database permission denied — verify your server Supabase secret/service key"
          : msg.includes("invalid api key") || msg.includes("jwt")
            ? "Invalid Supabase API key — verify NEXT_PUBLIC_PROJECT_URL and SUPABASE_SECRET_KEY/SERVICE_KEY"
            : "Failed to load categories";
      return NextResponse.json({ error: hint }, { status: 500 });
    }

    return NextResponse.json({ categories: data || [] });
  } catch (error) {
    console.error("GET /api/categories unexpected error:", error);
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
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
      !hasServerPermission(authResult, "categories.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = validateCategoryInput(body, false);
    if (!parsed.valid || !parsed.value.name) {
      return NextResponse.json(
        { error: Object.values(parsed.errors)[0] || "Invalid category" },
        { status: 400 },
      );
    }

    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("categories")
      .insert({
        name: parsed.value.name,
        description: parsed.value.description ?? null,
        lang: parsed.value.lang || "english",
      })
      .select("*")
      .single();

    if (error) {
      console.error("POST /api/categories error:", error);
      return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
    }

    return NextResponse.json({ category: data }, { status: 201 });
  } catch (error) {
    console.error("POST /api/categories unexpected error:", error);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
